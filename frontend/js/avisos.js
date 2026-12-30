/* ==========================================================
   INCLUSÃO ESCOLAR
   avisos.js
   Gerenciamento, exibição e auditoria de avisos

   Integração:
   - Storage.avisos
   - Logs
   - Auditoria
   - Página inicial: #quadroAvisos

   Observação:
   A autorização definitiva dos administradores deve ser
   validada pelo backend. Este módulo não substitui essa
   validação de segurança.
   ========================================================== */

(function() {
    "use strict";

    const CONFIG = {
        pagina: "index.html",
        chaveStorage: "IE_AVISOS",
        tituloPadrao: "Aviso importante",
        textoPadrao: "Não há avisos novos no momento."
    };

    /* ======================================================
       UTILITÁRIOS
       ====================================================== */

    function agora() {
        return new Date().toISOString();
    }

    function gerarId() {
        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {
            return window.crypto.randomUUID();
        }

        return "aviso-" +
            Date.now() + "-" +
            Math.random().toString(36).slice(2, 10);
    }

    function escapar(valor) {
        return String(valor == null ? "" : valor)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function normalizarStatus(status) {
        const valor = String(status || "ativo")
            .trim()
            .toLowerCase();

        return (
            valor === "inativo" ||
            valor === "inativa" ||
            valor === "false" ||
            valor === "0"
        ) ? "inativo" : "ativo";
    }

    function formatarDataHora(data) {
        if (!data) {
            return "Não informado";
        }

        const valor = new Date(data);

        if (Number.isNaN(valor.getTime())) {
            return String(data);
        }

        return valor.toLocaleString("pt-BR", {
            dateStyle: "short",
            timeStyle: "short"
        });
    }

    function obterSessao() {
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
    }

    function obterIdentificacaoResponsavel() {
        const sessao = obterSessao();

        if (!sessao) {
            return {
                responsavelId: null,
                responsavelNome: "Administrador não identificado",
                responsavelCodigo: null
            };
        }

        return {
            responsavelId: sessao.id ||
                sessao.usuarioId ||
                sessao.professorId ||
                null,

            responsavelNome: sessao.nome ||
                sessao.nomeCompleto ||
                sessao.usuario ||
                "Administrador",

            responsavelCodigo: sessao.codigo ||
                sessao.codigoAcesso ||
                null
        };
    }

    function obterStorageAvisos() {
        if (
            window.Storage &&
            Storage.avisos &&
            typeof Storage.avisos.get === "function"
        ) {
            return Storage.avisos;
        }

        return null;
    }

    function obterTodos() {
        const armazenamento = obterStorageAvisos();

        if (armazenamento) {
            const lista = armazenamento.get();
            return Array.isArray(lista) ? lista : [];
        }

        try {
            const dados = localStorage.getItem(
                CONFIG.chaveStorage
            );

            const lista = dados ? JSON.parse(dados) : [];

            return Array.isArray(lista) ? lista : [];
        } catch (erro) {
            console.error(
                "Erro ao carregar avisos:",
                erro
            );

            return [];
        }
    }

    function obterPorId(id) {
        if (!id) {
            return null;
        }

        return obterTodos().find(function(aviso) {
            return String(aviso.id) === String(id);
        }) || null;
    }

    function obterAtivo() {
        return obterTodos().find(function(aviso) {
            return (
                normalizarStatus(aviso.status) === "ativo" &&
                aviso.ativo !== false
            );
        }) || null;
    }

    /* ======================================================
       PERSISTÊNCIA

       Prefere a API Storage.avisos para preservar a
       normalização e as regras de armazenamento existentes.
       ====================================================== */

    function salvarListaCompleta(lista) {
        try {
            localStorage.setItem(
                CONFIG.chaveStorage,
                JSON.stringify(lista)
            );

            return true;
        } catch (erro) {
            console.error(
                "Erro ao salvar lista de avisos:",
                erro
            );

            throw erro;
        }
    }

    function adicionarAviso(dados) {
        const armazenamento = obterStorageAvisos();

        if (
            armazenamento &&
            typeof armazenamento.add === "function"
        ) {
            return armazenamento.add(dados);
        }

        const lista = obterTodos();
        lista.push(dados);
        salvarListaCompleta(lista);

        return dados;
    }

    function atualizarAvisoPersistido(id, dados) {
        const armazenamento = obterStorageAvisos();

        if (
            armazenamento &&
            typeof armazenamento.update === "function"
        ) {
            const resultado = armazenamento.update(id, dados);

            if (resultado === false) {
                throw new Error(
                    "Não foi possível atualizar o aviso."
                );
            }

            return resultado;
        }

        const lista = obterTodos();
        const indice = lista.findIndex(function(aviso) {
            return String(aviso.id) === String(id);
        });

        if (indice === -1) {
            throw new Error("Aviso não encontrado.");
        }

        lista[indice] = {
            ...lista[indice],
            ...dados,
            id: lista[indice].id
        };

        salvarListaCompleta(lista);

        return lista[indice];
    }

    function desativarOutros(idAtual) {
        const lista = obterTodos();

        lista.forEach(function(aviso) {
            if (String(aviso.id) === String(idAtual)) {
                return;
            }

            if (normalizarStatus(aviso.status) === "ativo") {
                atualizarAvisoPersistido(aviso.id, {
                    status: "inativo",
                    ativo: false,
                    atualizadoEm: agora()
                });
            }
        });
    }

    /* ======================================================
       AUDITORIA E LOGS
       ====================================================== */

    function registrarAuditoria(tipo, dados) {
        const registro = {
            entidade: "AVISO",
            tipo: tipo,
            acao: dados.acao || tipo,
            registroId: dados.id || null,
            detalhes: dados,
            dataHora: agora(),
            ...obterIdentificacaoResponsavel()
        };

        try {
            if (
                window.Auditoria &&
                typeof Auditoria[tipo] === "function"
            ) {
                Auditoria[tipo](registro);
                return;
            }

            if (
                window.Auditoria &&
                typeof Auditoria.registrar === "function"
            ) {
                Auditoria.registrar(registro);
                return;
            }

            if (
                window.Logs &&
                typeof Logs.registrar === "function"
            ) {
                Logs.registrar(registro);
                return;
            }

            if (
                window.Logs &&
                typeof Logs.registrarEvento === "function"
            ) {
                Logs.registrarEvento(registro);
                return;
            }

            /*
             * Fallback de desenvolvimento.
             * Não substitui auditoria no backend.
             */
            const chave = "IE_LOGS";
            let logs = [];

            try {
                logs = JSON.parse(
                    localStorage.getItem(chave) || "[]"
                );

                if (!Array.isArray(logs)) {
                    logs = [];
                }
            } catch (erro) {
                logs = [];
            }

            logs.push({
                id: gerarId(),
                ...registro
            });

            localStorage.setItem(
                chave,
                JSON.stringify(logs)
            );
        } catch (erro) {
            console.error(
                "Erro ao registrar auditoria do aviso:",
                erro
            );
        }
    }

    /* ======================================================
       CRIAR AVISO PADRÃO
       ====================================================== */

    function criarPadrao() {
        const existentes = obterTodos();

        if (existentes.length > 0) {
            return existentes[0];
        }

        const data = agora();

        const aviso = {
            id: gerarId(),
            titulo: CONFIG.tituloPadrao,
            texto: CONFIG.textoPadrao,
            status: "ativo",
            ativo: true,
            criadoEm: data,
            atualizadoEm: data,
            criadoPor: "Sistema",
            atualizadoPor: "Sistema",
            responsavelId: null,
            responsavelNome: "Sistema",
            responsavelCodigo: null
        };

        try {
            adicionarAviso(aviso);
            return aviso;
        } catch (erro) {
            console.error(
                "Erro ao criar aviso padrão:",
                erro
            );

            return null;
        }
    }

    /* ======================================================
       CRIAR OU EDITAR AVISO

       dados:
       {
           id, titulo, texto, status
       }

       Se houver ID, edita o aviso correspondente.
       Sem ID, cria um novo aviso.
       ====================================================== */

    function salvar(dados) {
        dados = dados || {};

        const titulo = String(dados.titulo || "").trim();
        const texto = String(dados.texto || "").trim();
        const status = normalizarStatus(dados.status);
        const id = dados.id || dados.avisoId || null;

        if (!titulo) {
            throw new Error(
                "Informe o título do aviso."
            );
        }

        if (!texto) {
            throw new Error(
                "Informe o texto do aviso."
            );
        }

        const data = agora();
        const responsavel = obterIdentificacaoResponsavel();

        if (id) {
            const existente = obterPorId(id);

            if (!existente) {
                throw new Error(
                    "O aviso que você tentou editar não foi encontrado."
                );
            }

            const atualizado = {
                ...existente,
                titulo: titulo,
                texto: texto,
                status: status,
                ativo: status === "ativo",
                atualizadoEm: data,
                atualizadoPor: responsavel.responsavelNome,
                responsavelId: responsavel.responsavelId,
                responsavelNome: responsavel.responsavelNome,
                responsavelCodigo: responsavel.responsavelCodigo
            };

            atualizarAvisoPersistido(id, atualizado);

            if (status === "ativo") {
                desativarOutros(id);
            }

            registrarAuditoria("alterar", {
                id: id,
                acao: "Editou aviso",
                titulo: titulo,
                status: status,
                atualizadoEm: data,
                ...responsavel
            });

            renderizarAvisoAtual();

            return obterPorId(id) || atualizado;
        }

        const novo = {
            id: gerarId(),
            titulo: titulo,
            texto: texto,
            status: status,
            ativo: status === "ativo",
            criadoEm: data,
            atualizadoEm: data,
            criadoPor: responsavel.responsavelNome,
            atualizadoPor: responsavel.responsavelNome,
            ...responsavel
        };

        adicionarAviso(novo);

        if (status === "ativo") {
            desativarOutros(novo.id);
        }

        registrarAuditoria("criar", {
            id: novo.id,
            acao: "Criou aviso",
            titulo: titulo,
            status: status,
            criadoEm: data,
            ...responsavel
        });

        renderizarAvisoAtual();

        return obterPorId(novo.id) || novo;
    }

    /* ======================================================
       ATIVAR / DESATIVAR
       ====================================================== */

    function ativar(id) {
        const aviso = obterPorId(id);

        if (!aviso) {
            throw new Error("Aviso não encontrado.");
        }

        const data = agora();
        const responsavel = obterIdentificacaoResponsavel();

        atualizarAvisoPersistido(id, {
            status: "ativo",
            ativo: true,
            atualizadoEm: data,
            atualizadoPor: responsavel.responsavelNome,
            ...responsavel
        });

        desativarOutros(id);

        registrarAuditoria("alterar", {
            id: id,
            acao: "Ativou aviso",
            atualizadoEm: data,
            ...responsavel
        });

        renderizarAvisoAtual();

        return obterPorId(id);
    }

    function desativar(id) {
        const aviso = obterPorId(id);

        if (!aviso) {
            throw new Error("Aviso não encontrado.");
        }

        const data = agora();
        const responsavel = obterIdentificacaoResponsavel();

        atualizarAvisoPersistido(id, {
            status: "inativo",
            ativo: false,
            atualizadoEm: data,
            atualizadoPor: responsavel.responsavelNome,
            ...responsavel
        });

        registrarAuditoria("alterar", {
            id: id,
            acao: "Desativou aviso",
            atualizadoEm: data,
            ...responsavel
        });

        renderizarAvisoAtual();

        return obterPorId(id);
    }

    /* ======================================================
       EXCLUIR
       ====================================================== */

    async function excluir(id) {
        const aviso = obterPorId(id);

        if (!aviso) {
            throw new Error("Aviso não encontrado.");
        }

        let confirmou = true;

        if (typeof window.confirmar === "function") {
            confirmou = await window.confirmar(
                "Deseja realmente excluir este aviso?"
            );
        } else {
            confirmou = window.confirm(
                "Deseja realmente excluir este aviso?"
            );
        }

        if (!confirmou) {
            return false;
        }

        const armazenamento = obterStorageAvisos();

        if (
            armazenamento &&
            typeof armazenamento.remove === "function"
        ) {
            armazenamento.remove(id);
        } else {
            const lista = obterTodos().filter(function(item) {
                return String(item.id) !== String(id);
            });

            salvarListaCompleta(lista);
        }

        registrarAuditoria("excluir", {
            id: id,
            acao: "Excluiu aviso",
            titulo: aviso.titulo,
            dataHora: agora(),
            ...obterIdentificacaoResponsavel()
        });

        renderizarAvisoAtual();

        return true;
    }

    /* ======================================================
       EXIBIÇÃO NA PÁGINA INICIAL
       ====================================================== */

    function renderizar(aviso) {
        const quadro = document.getElementById("quadroAvisos");

        if (!quadro) {
            return;
        }

        if (!aviso ||
            normalizarStatus(aviso.status) !== "ativo" ||
            aviso.ativo === false
        ) {
            renderizarSemAviso();
            return;
        }

        const dataAtualizacao =
            aviso.atualizadoEm || aviso.criadoEm;

        quadro.innerHTML = `
            <article class="aviso-card">
                <h3>${escapar(aviso.titulo || "Aviso")}</h3>

                <p class="aviso-texto">${escapar(aviso.texto || "")}</p>

                <div class="aviso-metadados">
                    <small>
                        <strong>Publicado em:</strong>
                        ${escapar(formatarDataHora(aviso.criadoEm))}
                    </small>

                    <small>
                        <strong>Última atualização:</strong>
                        ${escapar(formatarDataHora(dataAtualizacao))}
                    </small>

                    <small>
                        <strong>Responsável:</strong>
                        ${escapar(
                            aviso.atualizadoPor ||
                            aviso.responsavelNome ||
                            aviso.criadoPor ||
                            "Não identificado"
                        )}
                    </small>
                </div>
            </article>
        `;
    }

    function renderizarSemAviso() {
        const quadro = document.getElementById("quadroAvisos");

        if (!quadro) {
            return;
        }

        quadro.innerHTML = `
            <div class="aviso-vazio">
                <p>Nenhum aviso ativo no momento.</p>
            </div>
        `;
    }

    function renderizarAvisoAtual() {
        renderizar(obterAtivo());
    }

    /* ======================================================
       INICIALIZAÇÃO
       ====================================================== */

    function inicializar() {
        let avisos = obterTodos();

        if (avisos.length === 0) {
            criarPadrao();
            avisos = obterTodos();
        }

        renderizarAvisoAtual();

        if (
            window.Logs &&
            typeof Logs.acessoPagina === "function" &&
            document.getElementById("quadroAvisos")
        ) {
            Logs.acessoPagina(
                CONFIG.pagina,
                "Visualizou os avisos"
            );
        }
    }

    /* ======================================================
       API PÚBLICA
       Mantém os nomes de métodos já utilizados no projeto.
       ====================================================== */

    const Avisos = {
        CONFIG: CONFIG,
        inicializar: inicializar,
        obterTodos: obterTodos,
        obterAtivo: obterAtivo,
        obterPorId: obterPorId,
        criarPadrao: criarPadrao,
        renderizar: renderizar,
        renderizarSemAviso: renderizarSemAviso,
        salvar: salvar,
        ativar: ativar,
        desativar: desativar,
        excluir: excluir,
        formatarDataHora: formatarDataHora,
        normalizarStatus: normalizarStatus
    };

    window.Avisos = Avisos;

    /* ======================================================
       INICIALIZAÇÃO AUTOMÁTICA
       ====================================================== */

    function iniciarModulo() {
        if (document.getElementById("quadroAvisos")) {
            inicializar();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            iniciarModulo
        );
    } else {
        iniciarModulo();
    }
})();