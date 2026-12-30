// Acessos individuais, sessões e logs
const crypto = require("crypto");
const db = require("./db");

const sessoes = new Map();
const falhas = new Map();
setInterval(() => falhas.clear(), 15 * 60 * 1000).unref();

const sha = t => crypto.createHash("sha256").update(String(t)).digest();
const derivar = (senha, sal) => crypto.scryptSync(senha, sal, 32);

async function preparar() {
    await db.query(`CREATE TABLE IF NOT EXISTS ie_usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(100) NOT NULL UNIQUE,
        sal CHAR(32) NOT NULL, hash CHAR(64) NOT NULL, ativo BOOLEAN NOT NULL DEFAULT TRUE,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
    await db.query(`CREATE TABLE IF NOT EXISTS ie_logs (
        id INT AUTO_INCREMENT PRIMARY KEY, usuario VARCHAR(100), acao VARCHAR(60) NOT NULL,
        ip VARCHAR(45), criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
}

const log = (req, usuario, acao) => db.query(
    "INSERT INTO ie_logs (usuario, acao, ip) VALUES (?, ?, ?)",
    [String(usuario).slice(0, 100), acao, req.ip]);

function criarSessao(nome, perfil, id) {
    const token = crypto.randomBytes(32).toString("hex");
    sessoes.set(token, { nome, perfil, id, exp: Date.now() + 2 * 60 * 60 * 1000 });
    return { token, nome, perfil };
}

function autenticar(req, res, next) {
    const token = (req.get("authorization") || "").replace("Bearer ", "");
    const s = sessoes.get(token);
    if (!s || s.exp < Date.now()) return res.status(401).json({ erro: "Entre novamente." });
    req.sessao = s;
    req.token = token;
    next();
}
const soAdmin = (req, res, next) =>
    req.sessao.perfil === "admin" ? next() : res.status(403).json({ erro: "Somente o administrador." });

module.exports = function (app) {
    async function entrar(req, res, nome, conferir) {
        const n = falhas.get(req.ip) || 0;
        if (n >= 5) return res.status(429).json({ erro: "Muitas tentativas. Aguarde 15 minutos." });
        const sessao = await conferir();
        if (!sessao) {
            falhas.set(req.ip, n + 1);
            await log(req, nome, "LOGIN_FALHOU");
            return res.status(401).json({ erro: "Nome ou senha incorretos." });
        }
        falhas.delete(req.ip);
        await log(req, sessao.nome, "LOGIN");
        res.json(sessao);
    }

    app.post("/api/admin/login", (req, res) => entrar(req, res, "Administrador", async () => {
        const senha = process.env.ADMIN_PASSWORD;
        if (senha && crypto.timingSafeEqual(sha(req.body?.senha ?? ""), sha(senha))) {
            return criarSessao("Administrador", "admin");
        }
    }));

    app.post("/api/login", (req, res) => {
        const nome = String(req.body?.nome ?? "").trim();
        return entrar(req, res, nome, async () => {
            const [[u]] = await db.query("SELECT * FROM ie_usuarios WHERE nome = ? AND ativo", [nome]);
            if (u && crypto.timingSafeEqual(derivar(String(req.body.senha ?? ""), u.sal), Buffer.from(u.hash, "hex"))) {
                return criarSessao(u.nome, "professor", u.id);
            }
        });
    });

    app.get("/api/me", autenticar, (req, res) => res.json(req.sessao));
    app.post("/api/logout", autenticar, async (req, res) => {
        sessoes.delete(req.token);
        await log(req, req.sessao.nome, "SAIU");
        res.json({ ok: true });
    });

    app.get("/api/admin/usuarios", autenticar, soAdmin, async (req, res) => {
        const [linhas] = await db.query("SELECT id, nome, ativo FROM ie_usuarios ORDER BY nome");
        res.json(linhas);
    });
    app.post("/api/admin/usuarios", autenticar, soAdmin, async (req, res) => {
        const nome = String(req.body?.nome ?? "").trim().slice(0, 100);
        if (!nome) return res.status(400).json({ erro: "Informe o nome." });
        const senha = crypto.randomBytes(6).toString("base64url");
        const sal = crypto.randomBytes(16).toString("hex");
        try {
            await db.query("INSERT INTO ie_usuarios (nome, sal, hash) VALUES (?, ?, ?)",
                [nome, sal, derivar(senha, sal).toString("hex")]);
        } catch (e) {
            if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ erro: "Esse nome já tem acesso." });
            throw e;
        }
        await log(req, nome, "ACESSO_CRIADO");
        res.json({ nome, senha });
    });
    app.delete("/api/admin/usuarios/:id", autenticar, soAdmin, async (req, res) => {
        const [[u]] = await db.query("SELECT nome FROM ie_usuarios WHERE id = ?", [req.params.id]);
        if (!u) return res.status(404).json({ erro: "Acesso não encontrado." });
        await db.query("UPDATE ie_usuarios SET ativo = FALSE WHERE id = ?", [req.params.id]);
        for (const [t, s] of sessoes) if (s.id === Number(req.params.id)) sessoes.delete(t);
        await log(req, u.nome, "ACESSO_REVOGADO");
        res.json({ ok: true });
    });
    app.get("/api/admin/logs", autenticar, soAdmin, async (req, res) => {
        const [linhas] = await db.query("SELECT usuario, acao, ip, criado_em FROM ie_logs ORDER BY id DESC LIMIT 200");
        res.json(linhas);
    });

    preparar().catch(e => console.error("Erro ao criar tabelas:", e.message));
};
