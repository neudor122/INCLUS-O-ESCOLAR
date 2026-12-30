/*==================================================
    ALUNO.JS - INCLUSÃO ESCOLAR
    Cadastro e edição de alunos
==================================================*/

var fotoBase64 = "";
var alunoIdEditando = null;

document.addEventListener("DOMContentLoaded", function() {
    carregarTurmas();
    configurarFormulario();
    configurarFoto();
    configurarNecessidadeOutra();
    verificarEdicao();
});

/*==================================================
    UTILITÁRIOS
==================================================*/

function obterCampo(id) {
    return document.getElementById(id);
}

function obterValor(id) {
    var campo = obterCampo(id);
    return campo ? campo.value.trim() : "";
}

function mostrarMensagem(texto) {
    if (window.Utils && typeof window.Utils.mensagem === "function") {
        window.Utils.mensagem(texto);
    } else {
        console.warn("Mensagem do sistema:", texto);
    }
}

function escaparTexto(texto) {
    var div = document.createElement("div");
    div.textContent = texto == null ? "" : String(texto);
    return div.innerHTML;
}

function obterIdEdicao() {
    var parametros = new URLSearchParams(window.location.search);
    var idURL = parametros.get("id");

    if (idURL) {
        return idURL;
    }

    return localStorage.getItem("alunoEditando");
}

function idsIguais(a, b) {
    return String(a) === String(b);
}

/*==================================================
    CONFIGURAR FORMULÁRIO
==================================================*/

function configurarFormulario() {
    var formulario = obterCampo("formAluno");

    if (formulario) {
        formulario.addEventListener("submit", salvarAluno);
    }
}

/*==================================================
    CARREGAR TURMAS
==================================================*/

function carregarTurmas() {
    var select = obterCampo("turma");

    if (!select) {
        return;
    }

    if (!window.Storage ||
        !window.Storage.turmas ||
        typeof window.Storage.turmas.get !== "function"
    ) {
        select.innerHTML =
            '<option value="">Erro ao carregar turmas</option>';

        console.error("Storage.turmas.get não foi encontrado.");
        return;
    }

    try {
        var turmas = window.Storage.turmas.get();

        if (turmas && typeof turmas.then === "function") {
            turmas
                .then(function(lista) {
                    preencherTurmas(select, lista);
                })
                .catch(function(erro) {
                    console.error("Erro ao carregar turmas:", erro);
                    select.innerHTML =
                        '<option value="">Erro ao carregar turmas</option>';
                });

            return;
        }

        preencherTurmas(select, turmas);
    } catch (erro) {
        console.error("Erro ao carregar turmas:", erro);
        select.innerHTML =
            '<option value="">Erro ao carregar turmas</option>';
    }
}

function preencherTurmas(select, turmas) {
    if (!Array.isArray(turmas)) {
        turmas = [];
    }

    if (turmas.length === 0) {
        select.innerHTML =
            '<option value="">Nenhuma turma cadastrada</option>';
        select.disabled = true;
        return;
    }

    select.disabled = false;
    select.innerHTML =
        '<option value="">Selecione a turma</option>';

    turmas.sort(function(a, b) {
        return String(a.nome || a.nomeTurma || "").localeCompare(
            String(b.nome || b.nomeTurma || ""),
            "pt-BR"
        );
    });

    turmas.forEach(function(turma) {
        var opcao = document.createElement("option");

        opcao.value = turma.id;
        opcao.textContent =
            turma.nome || turma.nomeTurma || "Turma sem nome";

        select.appendChild(opcao);
    });
}

/*==================================================
    NECESSIDADE ESPECÍFICA: OUTRO
==================================================*/

function configurarNecessidadeOutra() {
    var select = obterCampo("necessidade");
    var campo = obterCampo("campoNecessidadeOutra");
    var input = obterCampo("necessidadeOutra");

    if (!select || !campo) {
        return;
    }

    function atualizarCampo() {
        var mostrar = select.value === "Outro";

        campo.style.display = mostrar ? "" : "none";

        if (input) {
            input.required = mostrar;

            if (!mostrar) {
                input.value = "";
            }
        }
    }

    select.addEventListener("change", atualizarCampo);
    atualizarCampo();
}

/*==================================================
    BUSCAR ALUNO
==================================================*/

function obterAlunoPorId(id, callback) {
    if (!window.Storage || !window.Storage.alunos) {
        callback(null);
        return;
    }

    if (typeof window.Storage.alunos.getOne === "function") {
        try {
            var resultado = window.Storage.alunos.getOne(id);

            if (resultado && typeof resultado.then === "function") {
                resultado
                    .then(function(aluno) {
                        callback(aluno || null);
                    })
                    .catch(function(erro) {
                        console.error("Erro ao buscar aluno:", erro);
                        callback(null);
                    });

                return;
            }

            callback(resultado || null);
            return;
        } catch (erro) {
            console.error("Erro ao buscar aluno:", erro);
        }
    }

    if (typeof window.Storage.alunos.get === "function") {
        try {
            var alunos = window.Storage.alunos.get();

            if (alunos && typeof alunos.then === "function") {
                alunos
                    .then(function(lista) {
                        callback(buscarNaLista(lista, id));
                    })
                    .catch(function(erro) {
                        console.error("Erro ao listar alunos:", erro);
                        callback(null);
                    });

                return;
            }

            callback(buscarNaLista(alunos, id));
            return;
        } catch (erro) {
            console.error("Erro ao listar alunos:", erro);
        }
    }

    callback(null);
}

function buscarNaLista(lista, id) {
    if (!Array.isArray(lista)) {
        return null;
    }

    for (var i = 0; i < lista.length; i++) {
        if (idsIguais(lista[i].id, id)) {
            return lista[i];
        }
    }

    return null;
}

/*==================================================
    CADASTRO E EDIÇÃO
==================================================*/

function verificarEdicao() {
    alunoIdEditando = obterIdEdicao();

    // Sem ID, o formulário permanece em modo de cadastro.
    if (!alunoIdEditando) {
        localStorage.removeItem("alunoEditando");
        restaurarModoCadastro();
        return;
    }

    obterAlunoPorId(alunoIdEditando, function(aluno) {
        if (!aluno) {
            console.warn(
                "Aluno não encontrado para edição. ID:",
                alunoIdEditando
            );

            // Limpa a referência antiga e permite novo cadastro.
            localStorage.removeItem("alunoEditando");
            alunoIdEditando = null;

            restaurarModoCadastro();
            return;
        }

        definirCampo("tituloFormulario", "Editar Aluno", true);
        definirCampo(
            "descricaoFormulario",
            "Atualize os dados do aluno.",
            true
        );

        definirCampo("nome", aluno.nome);
        definirCampo("dataNascimento", aluno.dataNascimento);
        definirCampo("cpf", aluno.cpf);
        definirCampo("responsavel", aluno.responsavel);
        definirCampo("residencia", aluno.residencia);
        definirCampo("cep", aluno.cep);
        definirCampo("endereco", aluno.endereco);

        // Aguarda as turmas serem carregadas antes de selecionar.
        selecionarTurmaDoAluno(aluno.turmaId || aluno.turma);

        definirCampo("necessidade", aluno.necessidade);
        definirCampo("necessidadeOutra", aluno.necessidadeOutra);
        definirCampo(
            "observacao",
            aluno.observacao || aluno.observacoes
        );

        fotoBase64 = aluno.foto || aluno.fotoBase64 || "";

        var preview = obterCampo("previewFoto");

        if (preview && fotoBase64) {
            preview.src = fotoBase64;
        }

        var botao = obterCampo("botaoSalvar");

        if (botao) {
            botao.textContent = "💾 Atualizar aluno";
        }

        var selectNecessidade = obterCampo("necessidade");

        if (selectNecessidade) {
            selectNecessidade.dispatchEvent(new Event("change"));
        }
    });
}

function restaurarModoCadastro() {
    definirCampo("tituloFormulario", "Cadastro de Aluno", true);
    definirCampo(
        "descricaoFormulario",
        "Adicione um novo aluno ao sistema.",
        true
    );

    var botao = obterCampo("botaoSalvar");

    if (botao) {
        botao.textContent = "💾 Salvar aluno";
    }
}

function selecionarTurmaDoAluno(turmaId) {
    var select = obterCampo("turma");

    if (!select || turmaId == null || turmaId === "") {
        return;
    }

    function selecionar() {
        var existe = Array.from(select.options).some(function(opcao) {
            return idsIguais(opcao.value, turmaId);
        });

        if (existe) {
            select.value = String(turmaId);
        } else {
            console.warn(
                "A turma associada ao aluno não está disponível:",
                turmaId
            );
        }
    }

    // Funciona com armazenamento síncrono ou assíncrono.
    if (select.options.length > 1) {
        selecionar();
        return;
    }

    var tentativas = 0;

    var intervalo = window.setInterval(function() {
        tentativas++;

        if (select.options.length > 1 || tentativas >= 30) {
            window.clearInterval(intervalo);
            selecionar();
        }
    }, 100);
}

function definirCampo(id, valor, texto) {
    var campo = obterCampo(id);

    if (!campo) {
        return;
    }

    if (texto) {
        campo.textContent = valor || "";
    } else {
        campo.value = valor == null ? "" : valor;
    }
}

/*==================================================
    FOTO DO ALUNO
==================================================*/

function configurarFoto() {
    var input = obterCampo("fotoAluno");
    var preview = obterCampo("previewFoto");

    if (!input) {
        return;
    }

    input.addEventListener("change", function() {
        var arquivo = input.files && input.files[0];

        if (!arquivo) {
            return;
        }

        var tipos = ["image/jpeg", "image/png", "image/webp"];

        if (tipos.indexOf(arquivo.type) === -1) {
            mostrarMensagem("Selecione uma imagem JPG, PNG ou WEBP.");
            input.value = "";
            return;
        }

        if (arquivo.size > 5 * 1024 * 1024) {
            mostrarMensagem("A foto deve ter no máximo 5 MB.");
            input.value = "";
            return;
        }

        if (!window.Utils ||
            typeof window.Utils.imagemBase64 !== "function"
        ) {
            mostrarMensagem(
                "A função de carregar imagens não está disponível."
            );
            input.value = "";
            return;
        }

        window.Utils.imagemBase64(arquivo, function(imagem) {
            if (!imagem) {
                mostrarMensagem("Não foi possível carregar a foto.");
                input.value = "";
                return;
            }

            fotoBase64 = imagem;

            if (preview) {
                preview.src = imagem;
            }
        });
    });
}

/*==================================================
    SALVAR ALUNO
==================================================*/

function salvarAluno(event) {
    event.preventDefault();

    var formulario = obterCampo("formAluno");

    if (formulario && !formulario.checkValidity()) {
        formulario.reportValidity();
        return;
    }

    var nome = obterValor("nome");
    var turmaId = obterValor("turma");
    var necessidade = obterValor("necessidade");
    var necessidadeOutra = obterValor("necessidadeOutra");

    if (!nome) {
        mostrarMensagem("Informe o nome do aluno.");
        return;
    }

    if (!turmaId) {
        mostrarMensagem("Selecione uma turma.");
        return;
    }

    if (necessidade === "Outro" && !necessidadeOutra) {
        mostrarMensagem("Informe a necessidade específica.");
        return;
    }

    if (!window.Storage || !window.Storage.alunos) {
        mostrarMensagem("O armazenamento não está disponível.");
        return;
    }

    var id = alunoIdEditando || obterIdEdicao();
    var botao = obterCampo("botaoSalvar");

    if (botao) {
        botao.disabled = true;
    }

    obterAlunoExistenteEGravar(id, function(erro, alunoExistente) {
        if (erro) {
            finalizarSalvamento(botao);
            console.error("Erro ao consultar aluno:", erro);
            mostrarMensagem(
                "Não foi possível localizar o aluno para edição."
            );
            return;
        }

        var agora = new Date().toISOString();

        var aluno = {
            id: id || undefined,
            nome: nome,
            dataNascimento: obterValor("dataNascimento"),
            cpf: obterValor("cpf"),
            responsavel: obterValor("responsavel"),
            residencia: obterValor("residencia"),
            cep: obterValor("cep"),
            endereco: obterValor("endereco"),
            turmaId: turmaId,
            turma: turmaId,
            necessidade: necessidade,
            necessidadeOutra: necessidade === "Outro" ? necessidadeOutra : "",
            observacao: obterValor("observacao"),
            foto: fotoBase64,
            dataCadastro: alunoExistente && alunoExistente.dataCadastro ?
                alunoExistente.dataCadastro :
                agora,
            atualizadoEm: agora
        };

        if (alunoExistente) {
            aluno.id = alunoExistente.id;
        }

        try {
            var resultado;

            if (id) {
                if (typeof window.Storage.alunos.update !== "function") {
                    throw new Error("Storage.alunos.update não existe.");
                }

                resultado = window.Storage.alunos.update(id, aluno);
            } else {
                if (typeof window.Storage.alunos.add !== "function") {
                    throw new Error("Storage.alunos.add não existe.");
                }

                delete aluno.id;
                resultado = window.Storage.alunos.add(aluno);
            }

            concluirGravacao(resultado, function(sucesso) {
                finalizarSalvamento(botao);

                if (!sucesso) {
                    mostrarMensagem(
                        "Não foi possível confirmar o salvamento do aluno."
                    );
                    return;
                }

                localStorage.removeItem("alunoEditando");

                mostrarMensagem(
                    id ?
                    "Aluno atualizado com sucesso!" :
                    "Aluno cadastrado com sucesso!"
                );

                window.location.href = "alunos.html";
            });
        } catch (erro) {
            finalizarSalvamento(botao);
            console.error("Erro ao salvar aluno:", erro);
            mostrarMensagem(
                "Erro ao salvar aluno. Consulte o Console do navegador."
            );
        }
    });
}

function obterAlunoExistenteEGravar(id, callback) {
    if (!id) {
        callback(null, null);
        return;
    }

    obterAlunoPorId(id, function(aluno) {
        if (!aluno) {
            callback(new Error("Aluno não encontrado."), null);
            return;
        }

        callback(null, aluno);
    });
}

function concluirGravacao(resultado, callback) {
    if (resultado && typeof resultado.then === "function") {
        resultado
            .then(function(valor) {
                callback(valor !== false && valor != null);
            })
            .catch(function(erro) {
                console.error("Erro de gravação:", erro);
                callback(false);
            });

        return;
    }

    callback(resultado !== false && resultado != null);
}

function finalizarSalvamento(botao) {
    if (botao) {
        botao.disabled = false;
        botao.textContent = alunoIdEditando ?
            "💾 Atualizar aluno" :
            "💾 Salvar aluno";
    }
}