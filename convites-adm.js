/* Danni's Tur · links do contrato (Área Danni's).
   O formulário de renovação / contrato novo só abre com o link pessoal que a Danni's manda no WhatsApp.
   Aqui: gerar o link de cada cliente, mandar, reenviar (código novo, o antigo para de valer) e cancelar. */
(function(){
  "use strict";
  const $ = s => document.querySelector(s);
  const {api, esc, zapLink, maskTel, fmtData} = DT;
  let lista = [], ultimo = null;

  const card = document.createElement("details");
  card.className = "card conv-adm"; card.id = "convites"; card.open = true;
  card.innerHTML = `
    <summary><h3>🔗 Links do contrato</h3><span id="convResumo">carregando…</span></summary>
    <p class="dica" style="margin:0">O contrato 2027 só abre com o <b>link pessoal</b> do cliente. Coloque o nome e o WhatsApp do responsável, gere o link e mande. Cada link vale pra <b>um</b> contrato.</p>
    <form class="conv-form" id="convForm" novalidate>
      <input type="text" id="convNome" placeholder="Nome do responsável" autocomplete="off" maxlength="100">
      <input type="tel" id="convFone" placeholder="WhatsApp com DDD" inputmode="tel" autocomplete="off">
      <div class="conv-tipo" role="radiogroup" aria-label="Tipo">
        <label><input type="radio" name="convTipo" value="renovacao" checked> Renovação</label>
        <label><input type="radio" name="convTipo" value="novo"> Contrato novo</label>
      </div>
      <button class="btn btn-pri" type="submit" id="convGerar">Gerar link</button>
    </form>
    <p class="msg-err" id="convErr" role="alert"></p>
    <div class="conv-pronto" id="convPronto" hidden></div>
    <input type="search" id="convBusca" placeholder="Procurar pelo nome ou telefone" autocomplete="off" hidden>
    <div class="conv-lista" id="convLista"></div>`;
  ($("#aniv") || $("#placar")).after(card);

  const css = document.createElement("style");
  css.textContent = `
    .conv-adm{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;border:2px solid #d9b8e0;min-width:0}
    .conv-adm summary{display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;list-style:none}
    .conv-adm summary::-webkit-details-marker{display:none}
    .conv-adm summary h3{font-size:19px;margin:0}
    .conv-adm summary span{font-size:13.5px;color:var(--tinta-2);font-weight:700;text-align:right}
    .conv-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
    @media (max-width:520px){.conv-form{grid-template-columns:minmax(0,1fr)}}
    .conv-form input[type=text],.conv-form input[type=tel],#convBusca{font:16px var(--f-corpo);padding:10px 12px;border:1.5px solid var(--linha);border-radius:12px;min-width:0;width:100%}
    .conv-tipo{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-weight:700}
    .conv-tipo label{display:flex;gap:6px;align-items:center;cursor:pointer}
    .conv-pronto{display:grid;gap:8px;background:#e9f8ef;border:2px solid #1fa855;border-radius:16px;padding:12px 14px}
    .conv-pronto[hidden],#convBusca[hidden]{display:none}
    .conv-pronto code{font-size:13px;word-break:break-all;background:#fff;border-radius:8px;padding:6px 8px}
    .conv-bts{display:flex;gap:8px;flex-wrap:wrap}
    .conv-lista{display:grid;gap:6px}
    .conv-it{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--linha);border-radius:12px;padding:8px 10px;background:#fff}
    .conv-it.usado{background:#f3faf5}.conv-it.cancelado{opacity:.55}
    .conv-it b{font-size:15px}
    .conv-it small{display:block;color:var(--tinta-2);font-size:12.5px}
    .conv-it .acs{display:flex;gap:4px;flex-wrap:wrap}
    .conv-it .acs a,.conv-it .acs button{font:700 12.5px var(--f-corpo);border-radius:999px;padding:6px 10px;border:1.5px solid var(--linha);background:#fff;color:var(--tinta);text-decoration:none;cursor:pointer;white-space:nowrap}
    .conv-it .acs a.zap{background:#1fa855;border-color:#1fa855;color:#fff}
    .conv-mais{justify-self:center}`;
  document.head.appendChild(css);

  const link = c => new URL(`renovacao.html?${c.t === "novo" ? "novo&" : ""}c=${c.c}`, location.href).href;
  const msg = c => { const p = String(c.n || "").trim().split(/\s+/)[0];
    return `Oi${p ? ", " + p : ""}! Aqui é a Danni's Tur 🚐💜\nEste é o seu link pessoal pra ${c.t === "novo" ? "fazer o contrato da van" : "renovar a vaga da van"} em 2027:\n\n${link(c)}\n\nÉ só abrir, preencher os dados, ver a mensalidade e aceitar o contrato. O link é só seu e vale pra um contrato.`; };
  const quando = t => { const [d, h] = String(t || "").split("T"); return d ? `${fmtData(d)} ${String(h || "").slice(0, 5)}` : ""; };
  const EST = {ok: "⏳ Aguardando", usado: "✅ Contrato feito", cancelado: "✖ Cancelado"};

  let mostrar = 15;
  function desenha(){
    const ag = lista.filter(c => c.estado === "ok").length, us = lista.filter(c => c.estado === "usado").length;
    $("#convResumo").textContent = lista.length ? `${ag} aguardando · ${us} ${us === 1 ? "contrato feito" : "contratos feitos"}` : "nenhum link ainda";
    $("#convBusca").hidden = lista.length < 6;
    const q = $("#convBusca").value.trim().toLowerCase(), qd = q.replace(/\D/g, "");
    const ordem = {ok: 0, usado: 1, cancelado: 2};
    lista.sort((x, y) => (ordem[x.estado] - ordem[y.estado]) || String(y.em).localeCompare(String(x.em)));
    const fil = lista.filter(c => !q || String(c.n).toLowerCase().includes(q) || (qd && String(c.f).includes(qd)));
    $("#convLista").innerHTML = fil.slice(0, q ? 60 : mostrar).map(c => `
      <div class="conv-it ${c.estado}">
        <div><b>${esc(c.n)}</b><small>${c.t === "novo" ? "Contrato novo" : "Renovação"} · ${esc(maskTel(String(c.f).replace(/^55(?=\d{10,11}$)/, "")))} · ${EST[c.estado] || ""}${c.estado === "usado" ? ` em ${quando(c.u)}` : ` · ${quando(c.em)}`}</small></div>
        <div class="acs">${c.estado === "ok" ? `<a class="zap" href="${zapLink(c.f, msg(c))}" target="_blank" rel="noopener">📲 Mandar</a><button type="button" data-cp="${esc(c.c)}">Copiar link</button><button type="button" data-novo="${esc(c.c)}" title="Gera outro link; o antigo para de funcionar">🔁 Link novo</button><button type="button" data-x="${esc(c.c)}">✖ Cancelar</button>`
          : c.estado === "usado" && c.id ? `<button type="button" data-ver="${esc(c.id)}">Ver contrato nº ${esc(c.id)}</button>`
          : c.estado === "cancelado" ? `<button type="button" data-novo="${esc(c.c)}">🔁 Mandar de novo</button>` : ""}</div>
      </div>`).join("") + (!q && fil.length > mostrar ? `<button type="button" class="btn btn-link conv-mais" id="convMais">Ver mais (${fil.length - mostrar})</button>` : "");
  }
  function pronto(c){
    ultimo = c;
    $("#convPronto").hidden = false;
    $("#convPronto").innerHTML = `<b>✅ Link de ${esc(c.n)} pronto</b><code>${esc(link(c))}</code>
      <div class="conv-bts"><a class="btn btn-zap" href="${zapLink(c.f, msg(c))}" target="_blank" rel="noopener">📲 Mandar no WhatsApp</a><button class="btn btn-sec" type="button" data-cp="${esc(c.c)}">Copiar link</button></div>`;
  }
  async function cria(dados){
    $("#convErr").textContent = "";
    const r = await api("admin_convite_criar", {senha: window.__dtSenha, ...dados});
    lista = r.lista || []; desenha();
    const c = lista.find(x => x.c === r.codigo); if (c) pronto(c);
    $("#convPronto").scrollIntoView({behavior: "smooth", block: "center"});
  }
  $("#convFone").addEventListener("input", e => { e.target.value = maskTel(e.target.value); });
  $("#convForm").addEventListener("submit", async e => {
    e.preventDefault();
    const nome = $("#convNome").value.trim(), fone = $("#convFone").value.replace(/\D/g, ""), tipo = document.querySelector("input[name=convTipo]:checked").value;
    if (!nome){ $("#convErr").textContent = "Coloque o nome do responsável."; $("#convNome").focus(); return; }
    if (fone.length < 10){ $("#convErr").textContent = "Coloque o WhatsApp com DDD."; $("#convFone").focus(); return; }
    const b = $("#convGerar"); b.disabled = true; b.textContent = "Gerando…";
    try { await cria({nome, fone, tipo}); $("#convNome").value = ""; $("#convFone").value = ""; }
    catch(err){ $("#convErr").textContent = err.message || "Não consegui gerar agora."; }
    b.disabled = false; b.textContent = "Gerar link";
  });
  card.addEventListener("click", async e => {
    const cp = e.target.closest("[data-cp]"), nv = e.target.closest("[data-novo]"), x = e.target.closest("[data-x]");
    const ver = e.target.closest("[data-ver]");
    if (ver){ location.hash = "#f=" + ver.dataset.ver; const a = $("#atualizar"); if (a) a.click(); return; }
    if (e.target.id === "convMais"){ mostrar += 30; desenha(); return; }
    if (cp){ const c = lista.find(i => i.c === cp.dataset.cp); if (!c) return;
      try { await navigator.clipboard.writeText(link(c)); cp.textContent = "Copiado ✔"; } catch(err){ prompt("Copie o link:", link(c)); } return; }
    if (nv){ const c = lista.find(i => i.c === nv.dataset.novo); if (!c) return;
      if (c.estado === "ok" && !confirm(`Gerar um link novo pra ${c.n}? O link antigo para de funcionar.`)) return;
      try { await cria({nome: c.n, fone: c.f, tipo: c.t, substitui: c.c}); } catch(err){ $("#convErr").textContent = err.message || "Não consegui agora."; } return; }
    if (x){ const c = lista.find(i => i.c === x.dataset.x); if (!c || !confirm(`Cancelar o link de ${c.n}? Ele para de funcionar.`)) return;
      try { const r = await api("admin_convite_cancelar", {senha: window.__dtSenha, c: c.c}); lista = r.lista || []; if (ultimo && ultimo.c === c.c) $("#convPronto").hidden = true; desenha(); }
      catch(err){ $("#convErr").textContent = err.message || "Não consegui agora."; } }
  });
  $("#convBusca").addEventListener("input", desenha);

  let carregou = false;
  window.addEventListener("dt-lista", async () => {
    if (carregou) return; carregou = true;
    try { const r = await api("admin_convites", {senha: window.__dtSenha}); lista = r.lista || []; desenha(); }
    catch(e){ $("#convResumo").textContent = "não consegui carregar"; carregou = false; }
  });
})();
