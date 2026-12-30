const express = require("express");
const path = require("path");
require("dotenv").config();

const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

// O Render fica na frente do servidor: usa o IP real do visitante nos logs
app.set("trust proxy", 1);
app.use(express.json());

// O próprio servidor entrega o site (anotações internas ficam de fora)
app.use((req, res, next) => /\.(txt|md)$/i.test(req.path) ? res.sendStatus(404) : next());
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.get("/api/health/db", async(req, res) => {
    try {
        const [rows] = await db.query(
            "SELECT DATABASE() AS banco, NOW() AS horario"
        );

        res.json({
            status: "conectado",
            mensagem: "Conexão com o MySQL realizada!",
            banco: rows[0].banco
        });
    } catch (error) {
        console.error("Erro ao conectar ao MySQL:", error.message);

        res.status(500).json({
            status: "erro",
            mensagem: "Não foi possível conectar ao banco de dados."
        });
    }
});

require("./acessos")(app);

app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});