/* Painel admin: acessos e logs do servidor */
document.addEventListener("DOMContentLoaded", async () => {
    const antigo = document.getElementById("listaCodigos")?.closest("section");
    if (antigo) antigo.hidden = true;
    const area = document.createElement("section");
    area.innerHTML = `<h2>Acessos ao portal</h2>
        <form><input name="nome" placeholder="Nome da pessoa" maxlength="100" required> <button class="admin-button">Gerar senha</button></form>
        <p role="status"></p><ul></ul><h2>Logs de acesso</h2><div style="overflow:auto;max-height:320px"><ol></ol></div>`;
    const [form, aviso, lista, logs] = ["form", "p", "ul", "ol"].map(s => area.querySelector(s));
    const item = texto => Object.assign(document.createElement("li"), { textContent: texto });
    async function atualizar() {
        const usuarios = await Portal.chamar("/admin/usuarios");
        lista.replaceChildren(...usuarios.map(u => {
            const li = item(u.nome + (u.ativo ? " " : " (revogado)"));
            if (u.ativo) {
                const b = Object.assign(document.createElement("button"), { textContent: "Revogar", className: "admin-button" });
                b.onclick = async () => { await Portal.chamar("/admin/usuarios/" + u.id, "DELETE"); atualizar(); };
                li.append(b);
            }
            return li;
        }));
        logs.replaceChildren(...(await Portal.chamar("/admin/logs")).map(l =>
            item(`${new Date(l.criado_em).toLocaleString("pt-BR")} · ${l.usuario} · ${l.acao} · ${l.ip}`)));
    }
    form.onsubmit = async e => {
        e.preventDefault();
        try {
            const novo = await Portal.chamar("/admin/usuarios", "POST", { nome: form.nome.value });
            aviso.textContent = `Senha de ${novo.nome}: ${novo.senha} (anote agora, ela não aparece de novo)`;
            form.reset();
            atualizar();
        } catch (x) { aviso.textContent = x.message; }
    };
    try {
        await Portal.chamar("/me");
        await atualizar();
        document.querySelector("main").prepend(area);
    } catch (e) {
        document.getElementById("modalAcessoAdmin").classList.add("aberto");
    }
});
