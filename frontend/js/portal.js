/* Exige login no portal e cuida da sessão */
(function () {
    const API = "/api";
    const pagina = location.pathname.split("/").pop();
    const token = () => localStorage.getItem("IE_TOKEN") || "";
    const chamar = async (rota, metodo = "GET", corpo) => {
        const r = await fetch(API + rota, {
            method: metodo,
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() },
            body: corpo && JSON.stringify(corpo)
        });
        const dados = await r.json();
        if (!r.ok) throw Object.assign(new Error(dados.erro), { status: r.status });
        return dados;
    };
    const guardar = s => {
        localStorage.setItem("IE_TOKEN", s.token);
        localStorage.setItem("IE_SESSAO", JSON.stringify({ perfil: s.perfil, nome: s.nome,
            expiraEm: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() }));
    };
    const sair = async destino => {
        try { await chamar("/logout", "POST"); } catch (e) { /* sessão já encerrada */ }
        localStorage.removeItem("IE_TOKEN");
        localStorage.removeItem("IE_SESSAO");
        location.href = destino;
    };
    window.Portal = { chamar, guardar, sair };

    if (pagina === "entrar.html" || pagina === "admin.html") return;
    document.documentElement.style.visibility = "hidden";
    chamar("/me").then(() => {
        document.documentElement.style.visibility = "";
        const botao = Object.assign(document.createElement("button"), { textContent: "Sair", className: "btn" });
        botao.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99";
        botao.onclick = () => sair("entrar.html");
        document.body.append(botao);
    }).catch(() => location.replace("entrar.html"));
})();
