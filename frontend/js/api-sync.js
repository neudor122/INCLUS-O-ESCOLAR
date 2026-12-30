/* Integração progressiva do Storage existente com a API Node/Express.
   O cache local mantém a interface atual compatível enquanto os módulos são adaptados. */
(function () {
  "use strict";
  var API = (window.API_BASE_URL || "http://localhost:3000/api").replace(/\/$/, "");
  var MAPA = {
    turmas: "IE_TURMAS",
    alunos: "IE_ALUNOS",
    atendimentos: "IE_ATENDIMENTOS",
    avisos: "IE_AVISOS",
    atividades: "IE_ATIVIDADES",
    acessos: "IE_ACESSOS",
    logs: "IE_LOGS"
  };
  var colecoesConectadas = false;
  var fila = Promise.resolve();

  function request(url, options) {
    return fetch(API + url, Object.assign({ headers: { "Content-Type": "application/json" } }, options || {}))
      .then(function (res) {
        if (!res.ok) return res.json().catch(function () { return {}; }).then(function (body) { throw new Error(body.erro || "Falha HTTP " + res.status); });
        return res.status === 204 ? null : res.json();
      });
  }
  function localLer(key) {
    try { var value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; }
    catch (_) { return []; }
  }
  function localSalvar(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error("Não foi possível atualizar o cache local:", e); } }
  function idOf(item) { return item && item.id != null ? String(item.id) : ""; }
  function enviar(colecao, item) {
    if (!item || !idOf(item)) return Promise.resolve();
    return request("/data/" + encodeURIComponent(colecao) + "/" + encodeURIComponent(idOf(item)), { method: "PUT", body: JSON.stringify(item) });
  }
  function remover(colecao, id) {
    return request("/data/" + encodeURIComponent(colecao) + "/" + encodeURIComponent(String(id)), { method: "DELETE" });
  }

  function sincronizarInicial() {
    if (!window.Storage) return Promise.resolve(false);
    var tarefas = Object.keys(MAPA).map(function (colecao) {
      var chave = MAPA[colecao];
      return request("/data/" + colecao).then(function (remotos) {
        var locais = localLer(chave);
        var idsRemotos = new Set(remotos.map(idOf));
        // Migra registros locais que ainda não existem no servidor, sem sobrescrever os remotos.
        var faltantes = locais.filter(function (item) { return idOf(item) && !idsRemotos.has(idOf(item)); });
        return faltantes.reduce(function (p, item) { return p.then(function () { return enviar(colecao, item); }); }, Promise.resolve())
          .then(function () { return faltantes.length ? request("/data/" + colecao) : remotos; })
          .then(function (todos) { localSalvar(chave, todos); });
      });
    });
    return Promise.all(tarefas).then(function () {
      colecoesConectadas = true;
      window.dispatchEvent(new CustomEvent("ie:api-sincronizada"));
      console.info("Inclusão Escolar: dados sincronizados com a API/MySQL.");
      return true;
    }).catch(function (erro) {
      console.warn("API indisponível; o sistema continuará usando o cache local até reconectar:", erro.message);
      return false;
    });
  }

  function instalarInterceptores() {
    if (!window.Storage) return;
    Object.keys(MAPA).forEach(function (colecao) {
      var modulo = window.Storage[colecao];
      if (!modulo || modulo.__apiInterceptado) return;
      ["add", "update"].forEach(function (metodo) {
        if (typeof modulo[metodo] !== "function") return;
        var original = modulo[metodo];
        modulo[metodo] = function () {
          var args = arguments;
          var resultado = original.apply(this, args);
          if (resultado) {
            var registro = resultado;
            fila = fila.then(function () { return enviar(colecao, registro); }).catch(function (erro) {
              console.error("Falha ao salvar " + colecao + " na API. Os dados continuam no cache local:", erro.message);
            });
          }
          return resultado;
        };
      });
      if (typeof modulo.remove === "function") {
        var originalRemove = modulo.remove;
        modulo.remove = function (id) {
          var resultado = originalRemove.apply(this, arguments);
          if (resultado) fila = fila.then(function () { return remover(colecao, id); }).catch(function (erro) {
            console.error("Falha ao excluir " + colecao + " na API:", erro.message);
          });
          return resultado;
        };
      }
      Object.defineProperty(modulo, "__apiInterceptado", { value: true });
    });
  }

  window.InclusaoAPI = {
    baseURL: API,
    request: request,
    sincronizar: sincronizarInicial,
    aguardarGravacoes: function () { return fila; },
    estaConectada: function () { return colecoesConectadas; }
  };

  instalarInterceptores();
  window.StorageReady = sincronizarInicial();
})();
