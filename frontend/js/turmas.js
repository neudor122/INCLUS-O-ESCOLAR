(function() {
    "use strict";

    function iniciarTurmas() {
        const botaoNova = document.getElementById("btnNovaTurma");
        const modal = document.getElementById("modalTurma");
        const formulario = document.getElementById("formTurma");
        const botaoFechar = document.getElementById("fecharModalTurma");
        const botaoCancelar = document.getElementById("cancelarTurma");
        const titulo = document.getElementById("tituloModalTurma");
        const lista = document.getElementById("listaTurmas");

        const campoNome = document.getElementById("nomeTurma");
        const campoSala = document.getElementById("salaTurma");
        const campoProfessor = document.getElementById("professorTurma");
        const campoTurno = document.getElementById("turnoTurma");

        if (!modal || !formulario || !lista ||
            !campoNome || !campoSala ||
            !campoProfessor || !campoTurno
        ) {
            console.error(
                "Turmas: faltam elementos necessários no turmas.html."
            );
            return;
        }

        if (!window.Storage ||
            !window.Storage.turmas ||
            typeof window.Storage.turmas.get !== "function" ||
            typeof window.Storage.turmas.add !== "function" ||
            typeof window.Storage.turmas.update !== "function" ||
            typeof window.Storage.turmas.remove !== "function"
        ) {
            console.error(
                "Turmas: Storage.turmas não está disponível. " +
                "Confira se storage.js foi carregado antes de turmas.js."
            );

            lista.textContent =
                "Não foi possível carregar as turmas. Verifique o sistema.";
            return;
        }

        let idEmEdicao = null;

        function lerTurmas() {
            try {
                const dados = window.Storage.turmas.get();

                if (!Array.isArray(dados)) {
                    throw new Error(
                        "Storage.turmas.get() não retornou uma lista."
                    );
                }

                return dados;
            } catch (erro) {
                console.error("Erro ao ler turmas:", erro);
                return null;
            }
        }

        function abrirModal(turma = null) {
            formulario.reset();

            idEmEdicao = turma ? turma.id : null;

            if (titulo) {
                titulo.textContent = turma ?
                    "Editar Turma" :
                    "Nova Turma";
            }

            campoNome.value = turma ?
                (turma.nome || turma.nomeTurma || "") :
                "";

            campoSala.value = turma ? (turma.sala || "") : "";
            campoProfessor.value = turma ?
                (turma.professor || "") :
                "";
            campoTurno.value = turma ? (turma.turno || "") : "";

            modal.style.display = "flex";
            modal.setAttribute("aria-hidden", "false");

            campoNome.focus();
        }

        function fecharModal() {
            modal.style.display = "none";
            modal.setAttribute("aria-hidden", "true");

            formulario.reset();
            idEmEdicao = null;
        }

        function criarBotao(texto, classe, acao) {
            const botao = document.createElement("button");

            botao.type = "button";
            botao.textContent = texto;
            botao.className = classe;
            botao.addEventListener("click", acao);

            return botao;
        }

        function renderizar() {
            const turmas = lerTurmas();

            lista.replaceChildren();

            if (turmas === null) {
                lista.textContent =
                    "Erro ao carregar as turmas. Consulte o console.";
                return;
            }

            if (turmas.length === 0) {
                const mensagem = document.createElement("p");
                mensagem.textContent = "Nenhuma turma cadastrada.";
                lista.appendChild(mensagem);
                return;
            }

            turmas.forEach(function(turma) {
                const card = document.createElement("div");
                card.className = "card-turma";

                const nome = document.createElement("h3");
                nome.textContent =
                    turma.nome || turma.nomeTurma || "Turma sem nome";

                const sala = document.createElement("p");
                sala.textContent =
                    "Sala: " + (turma.sala || "Não informada");

                const professor = document.createElement("p");
                professor.textContent =
                    "Professor(a): " +
                    (turma.professor || "Não informado");

                const turno = document.createElement("p");
                turno.textContent =
                    "Turno: " + (turma.turno || "Não informado");

                const editar = criarBotao(
                    "Editar",
                    "btn btn-secondary",
                    function() {
                        abrirModal(turma);
                    }
                );

                const excluir = criarBotao(
                    "Excluir",
                    "btn btn-danger",
                    function() {
                        excluirTurma(turma.id);
                    }
                );

                card.append(
                    nome,
                    sala,
                    professor,
                    turno,
                    editar,
                    excluir
                );

                lista.appendChild(card);
            });
        }

        function excluirTurma(id) {
            if (!window.confirm("Deseja excluir esta turma?")) {
                return;
            }

            try {
                const resultado = window.Storage.turmas.remove(id);

                if (resultado !== true) {
                    window.alert(
                        "Não foi possível excluir a turma. " +
                        "Ela pode já ter sido removida."
                    );
                    return;
                }

                renderizar();
            } catch (erro) {
                console.error("Erro ao excluir turma:", erro);
                window.alert("Erro ao excluir a turma.");
            }
        }

        formulario.addEventListener("submit", function(evento) {
            evento.preventDefault();

            const nome = campoNome.value.trim();

            if (!nome) {
                window.alert("Informe o nome da turma.");
                campoNome.focus();
                return;
            }

            const turmas = lerTurmas();

            if (turmas === null) {
                window.alert(
                    "Não foi possível ler as turmas. Tente novamente."
                );
                return;
            }

            const nomeNormalizado = nome.toLocaleLowerCase("pt-BR");

            const duplicada = turmas.some(function(turma) {
                const mesmaTurma =
                    idEmEdicao !== null &&
                    idEmEdicao !== undefined &&
                    String(turma.id) === String(idEmEdicao);

                const nomeExistente = String(
                    turma.nome || turma.nomeTurma || ""
                ).trim().toLocaleLowerCase("pt-BR");

                return !mesmaTurma && nomeExistente === nomeNormalizado;
            });

            if (duplicada) {
                window.alert("Já existe uma turma com esse nome.");
                campoNome.focus();
                return;
            }

            const dados = {
                nome: nome,
                sala: campoSala.value.trim(),
                professor: campoProfessor.value.trim(),
                turno: campoTurno.value
            };

            try {
                let turmaSalva;

                if (idEmEdicao !== null && idEmEdicao !== undefined) {
                    turmaSalva = window.Storage.turmas.update(
                        idEmEdicao,
                        dados
                    );

                    if (!turmaSalva) {
                        window.alert(
                            "A turma não foi encontrada para edição."
                        );
                        renderizar();
                        return;
                    }
                } else {
                    turmaSalva = window.Storage.turmas.add(dados);

                    if (!turmaSalva || !turmaSalva.id) {
                        window.alert("Não foi possível cadastrar a turma.");
                        return;
                    }
                }

                // Confirma que a turma está presente no armazenamento.
                const confirmacao = window.Storage.turmas.getOne(
                    turmaSalva.id
                );

                if (!confirmacao) {
                    throw new Error(
                        "A turma não foi encontrada após o salvamento."
                    );
                }

                fecharModal();
                renderizar();
            } catch (erro) {
                console.error("Erro ao salvar turma:", erro);

                window.alert(
                    "Não foi possível salvar a turma. " +
                    "Verifique o console para identificar o erro."
                );
            }
        });

        if (botaoNova) {
            botaoNova.addEventListener("click", function() {
                abrirModal();
            });
        }

        if (botaoFechar) {
            botaoFechar.addEventListener("click", fecharModal);
        }

        if (botaoCancelar) {
            botaoCancelar.addEventListener("click", fecharModal);
        }

        modal.addEventListener("click", function(evento) {
            if (evento.target === modal) {
                fecharModal();
            }
        });

        document.addEventListener("keydown", function(evento) {
            if (
                evento.key === "Escape" &&
                modal.style.display !== "none"
            ) {
                fecharModal();
            }
        });

        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");

        renderizar();
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            iniciarTurmas, { once: true }
        );
    } else {
        iniciarTurmas();
    }
})();