/* ==========================================================
   ADMINISTRADOR.JS
   Sistema Inclusão Escolar

   Funções:
   - Controle de acesso ao painel administrativo
   - Listagem dos códigos de acesso
   - Geração de códigos para professores
   - Edição e gerenciamento de avisos
   - Registro de data, hora e administrador responsável
   - Exibição das atividades e auditoria
   ========================================================== */

(function() {
    "use strict";

    const Administrador = {

        inicializado: false,

        /* ==================================================
           UTILITÁRIOS
           ================================================== */

        elemento(id) {
            return document.getElementById(id);
        },

        valor(id) {
            const el = this.elemento(id);
            return el ? String(el.value || "").trim() : "";
        },

        definirValor(id, valor) {
            const el = this.elemento(id);
            if (el) el.value = valor == null ? "" : valor;
        },

        texto(id, conteudo) {
            const el = this.elemento(id);
            if (el) el.textContent = conteudo == null ? "" : conteudo;
        },

        escapar(valor) {
            return String(valor == null ? "" : valor)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        },

        gerarId() {
            return "IE-" +
                Date.now().toString(36) +
                "-" +
                Math.random().toString(36).slice(2, 9);
        },

        agora() {
            return new Date().toISOString();
        },

        formatarDataHora(data) {
            if (!data) return "Não informado";

            const d = new Date(data);

            if (Number.isNaN(d.getTime())) {
                return String(data);
            }

            return d.toLocaleString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });
        },

        mostrarSucesso(mensagem) {
            if (window.UI && typeof UI.mostrarSucesso === "function") {
                UI.mostrarSucesso(mensagem);
                return;
            }

            alert(mensagem);
        },

        mostrarErro(mensagem) {
            if (window.UI && typeof UI.mostrarErro === "function") {
                UI.mostrarErro(mensagem);
                return;
            }

            alert(mensagem);
        },

        /* ==================================================
           SESSÃO E PERMISSÕES
           ================================================== */

        obterSessao() {
            if (
                window.Acesso &&
                typeof Acesso.obterSessao === "function"
            ) {
                return Acesso.obterSessao();
            }

            if (
                window.Storage &&
                typeof Storage.getSessao === "function"
            ) {
                return Storage.getSessao();
            }

            return null;
        },

        ehAdministrador() {
            const sessao = this.obterSessao();

            if (!sessao) return false;

            const perfil = String(
                sessao.perfil ||
                sessao.tipo ||
                sessao.funcao ||
                ""
            ).toLowerCase();

            return (
                perfil === "admin" ||
                perfil === "administrador"
            );
        },

        exigirAdministrador() {
            if (this.ehAdministrador()) {
                return true;
            }

            const mensagem =
                "Acesso negado. Entre com uma conta de administrador.";

            const area = this.elemento("conteudoAdmin") ||
                this.elemento("painelAdmin") ||
                this.elemento("visualizacaoAviso");

            if (area) {
                area.textContent = mensagem;
            } else {
                this.mostrarErro(mensagem);
            }

            return false;
        },

        obterIdentificacaoAdministrador() {
            const sessao = this.obterSessao();

            if (!sessao) {
                return {
                    id: null,
                    nome: "Não identificado",
                    codigo: null
                };
            }

            return {
                id: sessao.professorId ||
                    sessao.usuarioId ||
                    sessao.id ||
                    null,

                nome: sessao.nome ||
                    sessao.nomeAdministrador ||
                    sessao.usuario ||
                    "Administrador",

                codigo: sessao.codigo ||
                    sessao.codigoAcesso ||
                    null
            };
        },

        /* ==================================================
           STORAGE
           ================================================== */

        obterLista(modulo) {
            try {
                if (
                    window.Storage &&
                    Storage[modulo] &&
                    typeof Storage[modulo].get === "function"
                ) {
                    const dados = Storage[modulo].get();

                    return Array.isArray(dados) ? dados : [];
                }
            } catch (erro) {
                console.error(
                    "Erro ao consultar Storage." + modulo,
                    erro
                );
            }

            return [];
        },

        adicionarRegistro(modulo, registro) {
            if (!window.Storage ||
                !Storage[modulo] ||
                typeof Storage[modulo].add !== "function"
            ) {
                throw new Error(
                    "O armazenamento de " + modulo +
                    " não está disponível."
                );
            }

            return Storage[modulo].add(registro);
        },

        atualizarRegistro(modulo, id, dados) {
            if (!window.Storage ||
                !Storage[modulo] ||
                typeof Storage[modulo].update !== "function"
            ) {
                throw new Error(
                    "A atualização de " + modulo +
                    " não está disponível."
                );
            }

            const resultado = Storage[modulo].update(id, dados);

            if (resultado === false || resultado == null) {
                const atualizado = this.obterLista(modulo)
                    .some(item => String(item.id) === String(id));

                if (!atualizado) {
                    throw new Error(
                        "Não foi possível atualizar o registro."
                    );
                }
            }

            return resultado;
        },

        obterId(registro) {
            return registro ?
                registro.id || registro.codigo || "" :
                "";
        },

        registrarAuditoria(metodo, dados) {
            try {
                if (
                    window.Auditoria &&
                    typeof Auditoria[metodo] === "function"
                ) {
                    Auditoria[metodo](dados);
                    return;
                }

                if (
                    window.Logs &&
                    typeof Logs.registrar === "function"
                ) {
                    Logs.registrar({
                        tipo: "ADMINISTRACAO",
                        acao: metodo,
                        detalhes: dados,
                        dataHora: this.agora(),
                        administrador: this.obterIdentificacaoAdministrador().nome
                    });
                }
            } catch (erro) {
                console.error("Erro ao registrar auditoria:", erro);
            }
        },

        /* ==================================================
           AVISOS
           ================================================== */

        obterAvisos() {
            return this.obterLista("avisos");
        },

        obterAvisoPrincipal() {
            const avisos = this.obterAvisos();

            return avisos.find(aviso =>
                aviso.status === "ativo" ||
                aviso.ativo === true
            ) || avisos[0] || null;
        },

        carregarAviso() {
            const aviso = this.obterAvisoPrincipal();
            const visualizacao = this.elemento("visualizacaoAviso");

            if (visualizacao) {
                if (!aviso) {
                    visualizacao.innerHTML =
                        "<p>Nenhum aviso cadastrado.</p>";
                } else {
                    const administradorNome =
                        aviso.atualizadoPorNome ||
                        aviso.criadoPorNome ||
                        "Não informado";

                    const dataCriacao =
                        this.formatarDataHora(aviso.criadoEm);

                    const dataAtualizacao =
                        this.formatarDataHora(
                            aviso.atualizadoEm || aviso.criadoEm
                        );

                    visualizacao.innerHTML = `
                        <h3>${this.escapar(aviso.titulo || "Aviso")}</h3>

                        <p>${this.escapar(aviso.texto || "")}</p>

                        <p>
                            <strong>Status:</strong>
                            ${this.escapar(
                                String(aviso.status || "ativo").toUpperCase()
                            )}
                        </p>

                        <p>
                            <strong>Criado em:</strong>
                            ${this.escapar(dataCriacao)}
                        </p>

                        <p>
                            <strong>Última alteração:</strong>
                            ${this.escapar(dataAtualizacao)}
                        </p>

                        <p>
                            <strong>Responsável pela última alteração:</strong>
                            ${this.escapar(administradorNome)}
                        </p>
                    `;
                }
            }

            this.definirValor(
                "tituloAvisoAdmin",
                aviso ? aviso.titulo : ""
            );

            this.definirValor(
                "textoAvisoAdmin",
                aviso ? aviso.texto : ""
            );

            this.renderizarListaAvisos();
        },

        renderizarListaAvisos() {
            const lista = this.elemento("listaAvisosAdmin");

            if (!lista) return;

            const avisos = this.obterAvisos();

            if (!avisos.length) {
                lista.innerHTML =
                    "<p>Nenhum aviso cadastrado.</p>";
                return;
            }

            lista.innerHTML = avisos.map(aviso => `
                <div class="aviso-item">
                    <h4>${this.escapar(aviso.titulo || "Aviso")}</h4>

                    <p>${this.escapar(aviso.texto || "")}</p>

                    <p>
                        <strong>Status:</strong>
                        ${this.escapar(
                            String(aviso.status || "ativo").toUpperCase()
                        )}
                    </p>

                    <p>
                        <strong>Data:</strong>
                        ${this.escapar(
                            this.formatarDataHora(
                                aviso.atualizadoEm || aviso.criadoEm
                            )
                        )}
                    </p>

                    <button
                        type="button"
                        data-editar-aviso="${this.escapar(aviso.id)}"
                    >
                        Editar aviso
                    </button>
                </div>
            `).join("");
        },

        abrirModal(id) {
            const modal = this.elemento(id);

            if (!modal) {
                this.mostrarErro(
                    "Não foi encontrado o modal: " + id
                );
                return;
            }

            modal.classList.add("ativo");
            modal.classList.add("aberto");
            modal.style.display = "flex";
            modal.setAttribute("aria-hidden", "false");
        },

        fecharModal(id) {
            const modal = this.elemento(id);

            if (!modal) return;

            modal.classList.remove("ativo");
            modal.classList.remove("aberto");
            modal.style.display = "none";
            modal.setAttribute("aria-hidden", "true");
        },

        abrirEdicaoAviso(idAviso) {
            if (!this.exigirAdministrador()) return;

            const avisos = this.obterAvisos();

            const aviso = idAviso ?
                avisos.find(item =>
                    String(item.id) === String(idAviso)
                ) :
                this.obterAvisoPrincipal();

            this.definirValor(
                "tituloAviso",
                aviso ? aviso.titulo : ""
            );

            this.definirValor(
                "textoAviso",
                aviso ? aviso.texto : ""
            );

            this.definirValor(
                "statusAviso",
                aviso && aviso.status === "inativo" ?
                "INATIVO" :
                "ATIVO"
            );

            const form = this.elemento("formAviso");

            if (form) {
                form.dataset.avisoId = aviso ? aviso.id : "";
            }

            this.abrirModal("modalAviso");
        },

        salvarAviso(evento) {
            if (evento) evento.preventDefault();

            if (!this.exigirAdministrador()) return;

            const titulo = this.valor("tituloAviso");
            const texto = this.valor("textoAviso");

            const statusInformado =
                this.valor("statusAviso").toLowerCase();

            const status = statusInformado === "inativo" ?
                "inativo" :
                "ativo";

            if (!titulo || !texto) {
                this.mostrarErro(
                    "Preencha o título e o texto do aviso."
                );
                return;
            }

            const form = this.elemento("formAviso");

            const idDoFormulario =
                form && form.dataset.avisoId ?
                form.dataset.avisoId :
                "";

            const avisos = this.obterAvisos();

            const avisoExistente = idDoFormulario ?
                avisos.find(item =>
                    String(item.id) === String(idDoFormulario)
                ) :
                this.obterAvisoPrincipal();

            const administrador =
                this.obterIdentificacaoAdministrador();

            const dataHora = this.agora();

            const dados = {
                titulo: titulo,
                texto: texto,
                status: status,
                ativo: status === "ativo",
                atualizadoEm: dataHora,
                atualizadoPorId: administrador.id,
                atualizadoPorNome: administrador.nome,
                atualizadoPorCodigo: administrador.codigo
            };

            try {
                if (avisoExistente) {
                    this.atualizarRegistro(
                        "avisos",
                        this.obterId(avisoExistente),
                        dados
                    );

                    this.registrarAuditoria("alterar", {
                        tipo: "aviso",
                        id: avisoExistente.id,
                        titulo: titulo,
                        administrador: administrador.nome,
                        administradorId: administrador.id,
                        dataHora: dataHora
                    });
                } else {
                    dados.id = this.gerarId();
                    dados.criadoEm = dataHora;
                    dados.criadoPorId = administrador.id;
                    dados.criadoPorNome = administrador.nome;
                    dados.criadoPorCodigo = administrador.codigo;

                    this.adicionarRegistro("avisos", dados);

                    this.registrarAuditoria("alterar", {
                        tipo: "aviso",
                        acao: "criação",
                        id: dados.id,
                        titulo: titulo,
                        administrador: administrador.nome,
                        administradorId: administrador.id,
                        dataHora: dataHora
                    });
                }

                if (form) {
                    delete form.dataset.avisoId;
                }

                this.fecharModal("modalAviso");
                this.carregarAviso();

                this.mostrarSucesso(
                    "Aviso salvo com sucesso."
                );
            } catch (erro) {
                console.error("Erro ao salvar aviso:", erro);

                this.mostrarErro(
                    "Não foi possível salvar o aviso. " +
                    "Verifique o storage.js e tente novamente."
                );
            }
        },

        configurarEventosAvisos() {
            const botaoEditar = this.elemento("btnEditarAviso");
            const formulario = this.elemento("formAviso");
            const cancelar = this.elemento("cancelarAviso");
            const fechar = this.elemento("fecharModalAviso");
            const lista = this.elemento("listaAvisosAdmin");

            if (botaoEditar && !botaoEditar.dataset.eventoConfigurado) {
                botaoEditar.addEventListener("click", () => {
                    this.abrirEdicaoAviso();
                });

                botaoEditar.dataset.eventoConfigurado = "true";
            }

            if (formulario && !formulario.dataset.eventoConfigurado) {
                formulario.addEventListener("submit", evento => {
                    this.salvarAviso(evento);
                });

                formulario.dataset.eventoConfigurado = "true";
            }

            if (cancelar && !cancelar.dataset.eventoConfigurado) {
                cancelar.addEventListener("click", () => {
                    this.fecharModal("modalAviso");
                });

                cancelar.dataset.eventoConfigurado = "true";
            }

            if (fechar && !fechar.dataset.eventoConfigurado) {
                fechar.addEventListener("click", () => {
                    this.fecharModal("modalAviso");
                });

                fechar.dataset.eventoConfigurado = "true";
            }

            if (lista && !lista.dataset.eventoConfigurado) {
                lista.addEventListener("click", evento => {
                    const botao = evento.target.closest(
                        "[data-editar-aviso]"
                    );

                    if (botao) {
                        this.abrirEdicaoAviso(
                            botao.dataset.editarAviso
                        );
                    }
                });

                lista.dataset.eventoConfigurado = "true";
            }
        },

        /* ==================================================
           CÓDIGOS DE ACESSO
           ================================================== */

        carregarCodigos() {
            const tabela = this.elemento("listaCodigos");

            if (!tabela) return;

            const acessos = this.obterLista("acessos");

            if (!acessos.length) {
                tabela.innerHTML = `
                    <tr>
                        <td colspan="6">
                            Nenhum código de acesso cadastrado.
                        </td>
                    </tr>
                `;
                return;
            }

            tabela.innerHTML = acessos.map(acesso => {
                const nome =
                    acesso.nome ||
                    acesso.professor ||
                    acesso.usuario ||
                    "Não informado";

                const codigo =
                    acesso.codigo ||
                    acesso.codigoAcesso ||
                    "Não informado";

                const status = acesso.revogado ?
                    "Revogado" :
                    acesso.ativo === false ?
                    "Inativo" :
                    "Ativo";

                return `
                    <tr>
                        <td>${this.escapar(nome)}</td>
                        <td>${this.escapar(codigo)}</td>
                        <td>${this.escapar(status)}</td>
                        <td>${this.escapar(
                            this.formatarDataHora(
                                acesso.ultimoAcesso ||
                                acesso.ultimoLogin
                            )
                        )}</td>
                        <td>${this.escapar(
                            this.formatarDataHora(acesso.criadoEm)
                        )}</td>
                        <td>
                            ${
                                acesso.revogado
                                    ? "Sem ações disponíveis"
                                    : "Gerenciado pelo sistema de acessos"
                            }
                        </td>
                    </tr>
                `;
            }).join("");
        },

        /* ==================================================
           ATIVIDADES
           ================================================== */

        carregarAtividades() {
            const tabela = this.elemento("listaAtividadesAdmin");

            if (!tabela) return;

            let atividades = this.obterLista("logs");

            if (!atividades.length) {
                atividades = this.obterLista("atividades");
            }

            if (!atividades.length) {
                tabela.innerHTML = `
                    <tr>
                        <td colspan="4">
                            Nenhuma atividade registrada.
                        </td>
                    </tr>
                `;
                return;
            }

            atividades = atividades.slice().reverse().slice(0, 100);

            tabela.innerHTML = atividades.map(item => `
                <tr>
                    <td>${this.escapar(
                        this.formatarDataHora(
                            item.dataHora ||
                            item.criadoEm ||
                            item.timestamp
                        )
                    )}</td>

                    <td>${this.escapar(
                        item.usuario ||
                        item.nome ||
                        item.administrador ||
                        item.criadoPorNome ||
                        "Não informado"
                    )}</td>

                    <td>${this.escapar(
                        item.acao ||
                        item.tipo ||
                        item.evento ||
                        "Atividade"
                    )}</td>

                    <td>${this.escapar(
                        item.detalhes
                            ? (
                                typeof item.detalhes === "string"
                                    ? item.detalhes
                                    : JSON.stringify(item.detalhes)
                            )
                            : item.descricao || ""
                    )}</td>
                </tr>
            `).join("");
        },

        /* ==================================================
           MODAL DE VALIDAÇÃO ADMINISTRATIVA
           ================================================== */

        /* A senha é conferida pelo servidor (backend/server.js). */
        async validarAcessoAdministrador(evento) {
            if (evento) evento.preventDefault();

            const campo = this.elemento("chaveAdministrador");
            const aviso = this.elemento("feedbackAcessoAdmin");
            const avisar = texto => {
                aviso.textContent = texto;
                aviso.hidden = false;
            };

            try {
                const resposta = await fetch("/api/admin/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ senha: campo.value })
                });
                const dados = await resposta.json();

                if (!resposta.ok) {
                    avisar(dados.erro || "Não foi possível entrar.");
                    return;
                }

                localStorage.setItem("IE_TOKEN", dados.token);
                Storage.saveSessao({ perfil: "admin", nome: "Administrador",
                    expiraEm: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() });
                window.location.reload();
            } catch (erro) {
                avisar("Servidor desligado. Inicie o backend e tente de novo.");
            }
        },

        /* ==================================================
           PAINEL
           ================================================== */

        carregarPainel() {
            this.carregarCodigos();
            this.carregarAviso();
            this.carregarAtividades();
        },

        configurarEventos() {
            const formularioAdmin =
                this.elemento("formAcessoAdmin");

            if (
                formularioAdmin &&
                !formularioAdmin.dataset.eventoConfigurado
            ) {
                formularioAdmin.addEventListener("submit", evento => {
                    this.validarAcessoAdministrador(evento);
                });

                formularioAdmin.dataset.eventoConfigurado = "true";
            }

            this.configurarEventosAvisos();
        },

        inicializar() {
            if (this.inicializado) return;

            const paginaAdmin =
                this.elemento("listaCodigos") ||
                this.elemento("visualizacaoAviso") ||
                this.elemento("formAviso");

            if (!paginaAdmin) return;

            this.inicializado = true;

            this.configurarEventos();

            if (!this.exigirAdministrador()) {
                this.elemento("modalAcessoAdmin").classList.add("aberto", "ativo", "show");
                return;
            }

            this.carregarPainel();
        }
    };

    window.Administrador = Administrador;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function() {
            Administrador.inicializar();
        });
    } else {
        Administrador.inicializar();
    }

})();