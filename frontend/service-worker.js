/*==================================================
        SERVICE WORKER
        Inclusão Escolar PWA
==================================================*/


const CACHE_NAME = "inclusao-escolar-v10";



const arquivosCache = [
    "./",
    "./manifest.json",
    "./entrar.html",
    "./js/portal.js",
    "./js/gestao.js",
    "./admin.html",
    "./aluno.html",
    "./alunos.html",
    "./assets/avatar.png",
    "./assets/icons/favicon.jpg",
    "./assets/icons/icon-192.png",
    "./assets/icons/icon-512.png",
    "./atendimento.html",
    "./css/responsive.css",
    "./css/style.css",
    "./ficha-aluno.html",
    "./index.html",
    "./js/acesso.js",
    "./js/administrador.js",
    "./js/aluno.js",
    "./js/alunos.js",
    "./js/aniversariantes.js",
    "./js/app.js",
    "./js/atendimento.js",
    "./js/auditoria.js",
    "./js/avisos.js",
    "./js/ficha-aluno.js",
    "./js/logs.js",
    "./js/relatorios.js",
    "./js/storage.js",
    "./js/turmas.js",
    "./js/ui.js",
    "./js/utils.js",
    "./relatorios.html",
    "./turmas.html"
];







/*==================================================
                INSTALAÇÃO
==================================================*/


self.addEventListener(
    "install",
    event => {


        event.waitUntil(


            caches.open(CACHE_NAME)

            .then(cache => {


                return cache.addAll(
                    arquivosCache
                );


            })


        );


        self.skipWaiting();


    }

);









/*==================================================
                ATIVAÇÃO
==================================================*/


self.addEventListener(
    "activate",
    event => {


        event.waitUntil(


            caches.keys()

            .then(chaves => {


                return Promise.all(


                    chaves.map(chave => {


                        if (
                            chave !== CACHE_NAME
                        ) {


                            return caches.delete(
                                chave
                            );


                        }


                    })


                );


            })


        );


        self.clients.claim();


    }

);









/*==================================================
                FETCH
==================================================*/


self.addEventListener(
    "fetch",
    event => {



        event.respondWith(


            caches.match(
                event.request
            )

            .then(resposta => {


                return resposta ||

                    fetch(
                        event.request
                    );


            })


        );



    }

);