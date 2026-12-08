/* Danni's Tur · Frota e documentos (Área Danni's).
   Cada van pela placa, com o motorista e os documentos com vencimento. Avisa no WhatsApp do dono 30, 15, 7 e 1 dia antes. */
(function(){
  "use strict";
  const $ = s => document.querySelector(s);
  const {api, esc, fmtData} = DT;
  const TIOS = ["Tio Daniel", "Tia Joyce", "Tio Luiz", "Tia Cintia", "Tio Thiago"];
  const DOCS_PADRAO = ["Licenciamento (CRLV)", "Vistoria escolar", "Licença da Prefeitura (escolar)", "Seguro (APP)", "Aferição do tacógrafo", "CNH do motorista", "Curso de condutor escolar"];
  let frota = [], editando = null, apagaArm = false;

  const card = document.createElement("details");
  card.className = "card cine-adm frota-c"; card.id = "frota";
  card.innerHTML = `
    <summary><h3>🚐 Frota e documentos</h3><span id="frResumo">carregando…</span></summary>
    <p class="dica" style="margin:0">Cada van pela placa, com os documentos e quando vencem. O app avisa no seu WhatsApp <b>30, 15, 7 e 1 dia antes</b> de vencer.</p>
    <div class="fr-lista" id="frLista"></div>
    <div class="fr-ed" id="frEd" hidden></div>
    <button type="button" class="btn btn-sec" id="frNova" style="justify-self:start">+ Adicionar van (placa)</button>
    <p class="ok-msg" id="frMsg" role="status"></p>`;
  ($("#mensal") || $("#placar")).after(card);

  const css = document.createElement("style");
  css.textContent = `
    .frota-c{border:2px solid #f0c98a}
    .fr-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:10px}
    .fr-van{display:grid;gap:8px;border:2px solid var(--linha);border-radius:18px;padding:12px 14px;background:#fff}
    .fr-van.ruim{border-color:#f2b8b5}.fr-van.atencao{border-color:#f3d27a}
    .fr-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
    .fr-placa{font:800 18px var(--f-titulo,Kanit),monospace;letter-spacing:1px;background:#f4f6fa;border:2px solid #22324a;border-radius:8px;padding:2px 10px;color:#22324a}
    .fr-van small{color:var(--tinta-2);font-size:13px}
    .fr-docs{display:grid;gap:4px}
    .fr-doc{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;border-top:1px dashed var(--linha);padding-top:4px}
    .fr-doc span:first-child{min-width:0}
    .fr-st{font:800 12px var(--f-corpo);border-radius:999px;padding:3px 9px;white-space:nowrap}
    .fr-st.ok{background:#dff5e7;color:#137a3c}.fr-st.at{background:#fff3cd;color:#7a5a00}.fr-st.vc{background:#fde2e0;color:#b3261e}.fr-st.sd{background:#eee;color:#666}
    .fr-ed{display:grid;gap:10px;border:2px solid #f0c98a;border-radius:18px;padding:12px 14px;background:#fffaf1}
    .fr-ed[hidden],.fr-lista:empty{display:none}
    .fr-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
    .fr-g label,.fr-dl label{display:grid;gap:3px;font:700 13px var(--f-corpo)}
    .fr-ed input,.fr-ed select,.fr-ed textarea{font:16px var(--f-corpo);padding:8px 10px;border:1.5px solid var(--linha);border-radius:10px;min-width:0;width:100%;background:#fff}
    .fr-dl{display:grid;gap:6px}
    .fr-dr{display:grid;grid-template-columns:minmax(0,1fr) 160px 48px 38px;gap:6px;align-items:center;padding:8px 0;border-top:1px dashed var(--linha)}
    @media (max-width:560px){.fr-dr{grid-template-columns:minmax(0,1fr) 48px 38px}.fr-dr [data-dn]{grid-column:1/-1}}
    .fr-dr button{border:0;background:#fde2e0;color:#b3261e;border-radius:10px;height:38px;font-weight:900;cursor:pointer}
    .fr-cam{display:grid;place-items:center;height:38px;border-radius:10px;background:#22324a;color:#fff;font-size:19px;cursor:pointer}
    .fr-cam input{display:none}
    .fr-dst{grid-column:1/-1;font:700 13.5px/1.6 var(--f-corpo);color:var(--tinta-2)}
    .fr-dst button{margin:2px 4px 2px 0}
    .fr-dst:empty{display:none}
    .fr-dst.ok{color:#137a3c}.fr-dst.av{color:#b3261e}
    .fr-dst button{display:inline-block;font:800 12.5px var(--f-corpo);border:1.5px solid var(--linha);background:#fff;color:var(--tinta);border-radius:999px;padding:3px 9px;cursor:pointer;height:auto}
    .fr-dst a,.fr-doc a{color:#2f6fd6;font-weight:800}
    .fr-dica{font-size:13px;color:var(--tinta-2);margin:0}
    .fr-bts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .fr-apaga.armado{background:#d93025;color:#fff;border-radius:999px;padding:8px 12px;text-decoration:none}`;
  document.head.appendChild(css);

  const hoje0 = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d.getTime(); };
  const dias = v => v ? Math.round((new Date(v + "T12:00:00").getTime() - hoje0()) / 864e5) : null;
  const est = d => { const n = dias(d.venc); return n == null ? "sd" : n < 0 ? "vc" : n <= 30 ? "at" : "ok"; };
  const txtEst = d => { const n = dias(d.venc);
    return n == null ? "sem data" : n < 0 ? `🔴 vencido há ${-n} ${n === -1 ? "dia" : "dias"}` : n === 0 ? "🔴 vence hoje" : n <= 30 ? `⚠️ vence em ${n} ${n === 1 ? "dia" : "dias"}` : `✅ até ${fmtData(d.venc)}`; };

  function desenha(){
    const docs = frota.flatMap(v => v.docs || []), vc = docs.filter(d => est(d) === "vc").length, at = docs.filter(d => est(d) === "at").length;
    $("#frResumo").textContent = !frota.length ? "nenhuma van ainda" : vc || at ? [vc && `${vc} vencido${vc > 1 ? "s" : ""}`, at && `${at} vencendo`].filter(Boolean).join(" · ") : `${frota.length} ${frota.length === 1 ? "van" : "vans"} · tudo em dia`;
    $("#frLista").innerHTML = frota.map((v, i) => {
      const ds = (v.docs || []).slice().sort((a, b) => (a.venc || "9999") < (b.venc || "9999") ? -1 : 1);
      const pior = ds.some(d => est(d) === "vc") ? " ruim" : ds.some(d => est(d) === "at") ? " atencao" : "";
      return `<div class="fr-van${pior}">
        <div class="fr-top"><span class="fr-placa">${esc(v.placa)}</span><button type="button" class="btn btn-link" data-fe="${i}">✏️ Editar</button></div>
        <small>${[v.modelo, v.ano].filter(Boolean).map(esc).join(" · ") || "modelo não informado"}${v.tio ? ` · 🚐 <b>${esc(v.tio)}</b>` : ""}</small>
        <div class="fr-docs">${ds.length ? ds.map(d => `<div class="fr-doc"><span>${esc(d.nome)}${d.obs ? ` <small>· ${esc(d.obs)}</small>` : ""}${d.foto ? ` <a href="${esc(d.foto)}" target="_blank" rel="noopener" title="Ver a foto">📎</a>` : ""}</span><span class="fr-st ${est(d)}">${txtEst(d)}</span></div>`).join("") : `<small>Nenhum documento ainda.</small>`}</div>
        ${v.obs ? `<small>📝 ${esc(v.obs)}</small>` : ""}
      </div>`; }).join("");
    $("#frNova").hidden = !!editando;
  }

  function abreEd(i){
    const novo = i == null, v = novo ? {placa: "", modelo: "", ano: "", tio: "", obs: "", docs: DOCS_PADRAO.map(nome => ({nome, venc: ""}))} : JSON.parse(JSON.stringify(frota[i]));
    editando = {i, v}; apagaArm = false;
    $("#frEd").hidden = false;
    $("#frEd").innerHTML = `<b>${novo ? "Nova van" : "Editar " + esc(v.placa)}</b>
      <div class="fr-g">
        <label>Placa <input id="frPlaca" value="${esc(v.placa)}" maxlength="8" placeholder="ABC1D23" autocapitalize="characters" autocomplete="off"></label>
        <label>Modelo <input id="frModelo" value="${esc(v.modelo)}" maxlength="60" placeholder="Ducato, Sprinter…"></label>
        <label>Ano <input id="frAno" value="${esc(v.ano)}" maxlength="9" inputmode="numeric" placeholder="2019"></label>
        <label>Motorista <select id="frTio"><option value="">—</option>${TIOS.map(t => `<option${t === v.tio ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      </div>
      <div class="fr-dl"><b style="font-size:14px">Documentos e vencimento</b>
        <p class="fr-dica">📷 Tire foto do documento: o app guarda a foto e tenta ler a data de vencimento sozinho. Depois é só conferir.</p><div id="frDocs"></div>
        <button type="button" class="btn btn-link" id="frMaisDoc" style="justify-self:start">+ documento</button></div>
      <label style="display:grid;gap:3px;font:700 13px var(--f-corpo)">Observação <textarea id="frObs" rows="2" maxlength="300">${esc(v.obs || "")}</textarea></label>
      <div class="fr-bts"><button type="button" class="btn btn-pri" id="frSalvar">Salvar</button><button type="button" class="btn btn-link" id="frCancela">Cancelar</button>
        ${novo ? "" : `<button type="button" class="btn btn-link fr-apaga" id="frApaga" style="margin-left:auto">🗑️ Tirar esta van</button>`}</div>
      <p class="msg-err" id="frErr" role="alert"></p>`;
    desenhaDocs();
    $("#frEd").scrollIntoView({behavior: "smooth", block: "start"});
    $("#frPlaca").focus();
  }
  function desenhaDocs(){
    $("#frDocs").innerHTML = editando.v.docs.map((d, k) => `<div class="fr-dr"><input data-dn="${k}" value="${esc(d.nome)}" maxlength="60" aria-label="Documento"><input type="date" data-dv="${k}" value="${esc(d.venc || "")}" aria-label="Vence em"><label class="fr-cam" title="Tirar foto do documento" aria-label="Tirar foto de ${esc(d.nome)}">📷<input type="file" accept="image/*" data-df="${k}"></label><button type="button" data-dx="${k}" aria-label="Tirar ${esc(d.nome)}">✕</button>
      <div class="fr-dst" data-ds="${k}">${d.foto ? `📎 <a href="${esc(d.foto)}" target="_blank" rel="noopener">ver foto</a>` : ""}</div></div>`).join("");
  }
  const leEd = () => { const v = editando.v;
    v.placa = $("#frPlaca").value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, ""); v.modelo = $("#frModelo").value.trim(); v.ano = $("#frAno").value.trim(); v.tio = $("#frTio").value; v.obs = $("#frObs").value.trim();
    document.querySelectorAll("#frDocs [data-dn]").forEach(x => { v.docs[+x.dataset.dn].nome = x.value.trim(); });
    document.querySelectorAll("#frDocs [data-dv]").forEach(x => { v.docs[+x.dataset.dv].venc = x.value; }); return v; };
  /* 📷 foto → servidor guarda no Drive e lê a data (leitor de texto do Google Drive) */
  const reduz = file => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file);
    i.onload = () => { const k = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", .85)); };
    i.onerror = () => no(new Error("Não consegui abrir essa foto.")); i.src = u; });
  const dataBR = iso => iso.split("-").reverse().join("/");
  card.addEventListener("change", async e => {
    const inp = e.target.closest("[data-df]"); if (!inp || !inp.files || !inp.files[0] || !editando) return;
    leEd(); const k = +inp.dataset.df, d = editando.v.docs[k], st = () => document.querySelector(`[data-ds="${k}"]`);
    st().className = "fr-dst"; st().textContent = "⏳ Lendo o documento… (uns 10 segundos)";
    try {
      const img = await reduz(inp.files[0]);
      const r = await api("admin_frota_foto", {senha: window.__dtSenha, img, placa: editando.v.placa, doc: d.nome});
      if (!editando || editando.v.docs[k] !== d) return;
      d.foto = r.foto || d.foto;
      if (r.sugestao) d.venc = r.sugestao;
      if (r.placa && !editando.v.placa){ editando.v.placa = r.placa; $("#frPlaca").value = r.placa; }
      desenhaDocs();
      const el = st(), outras = (r.datas || []).filter(x => x !== r.sugestao);
      const pl = r.placa && editando.v.placa && r.placa !== editando.v.placa.replace(/-/g, "") ? ` ⚠️ A placa da foto é ${esc(r.placa)}, diferente desta van.` : "";
      el.className = "fr-dst " + (r.sugestao ? "ok" : "av");
      el.innerHTML = (r.sugestao ? `✅ Li: vence <b>${dataBR(r.sugestao)}</b>. Confira!` : r.exercicio ? `📄 Li "exercício ${esc(r.exercicio)}", mas não a data. Coloque à mão.` : r.leu ? "Não achei a data de vencimento. Coloque à mão." : "Não consegui ler a foto (tente com mais luz). Coloque a data à mão.")
        + pl + (outras.length ? ` Outras datas na foto: ${outras.map(x => `<button type="button" data-dd="${k}" data-v="${x}">${dataBR(x)}</button>`).join("")}` : "")
        + (d.foto ? ` 📎 <a href="${esc(d.foto)}" target="_blank" rel="noopener">ver foto</a>` : "");
    } catch(err){ const el = st(); if (el){ el.className = "fr-dst av"; el.textContent = "❌ " + (err.message || "Não consegui mandar a foto. Confira a internet."); } }
  });
  const fecha = () => { editando = null; $("#frEd").hidden = true; $("#frEd").innerHTML = ""; desenha(); };

  async function salva(nova, msg){
    const r = await api("admin_frota_salvar", {senha: window.__dtSenha, frota: nova});
    frota = r.frota || []; fecha(); $("#frMsg").textContent = msg;
  }
  card.addEventListener("click", async e => {
    const t = e.target;
    if (t.id === "frNova"){ abreEd(null); desenha(); return; }
    const ed = t.closest("[data-fe]"); if (ed){ abreEd(+ed.dataset.fe); desenha(); return; }
    if (!editando) return;
    if (t.id === "frCancela"){ fecha(); return; }
    if (t.id === "frMaisDoc"){ leEd(); editando.v.docs.push({nome: "", venc: ""}); desenhaDocs(); const l = document.querySelectorAll("#frDocs [data-dn]"); l[l.length - 1].focus(); return; }
    const dx = t.closest("[data-dx]"); if (dx){ leEd(); editando.v.docs.splice(+dx.dataset.dx, 1); desenhaDocs(); return; }
    const dd = t.closest("[data-dd]"); if (dd){ const k = +dd.dataset.dd, inp = document.querySelector(`[data-dv="${k}"]`); if (inp){ inp.value = dd.dataset.v; editando.v.docs[k].venc = dd.dataset.v; } return; }
    if (t.id === "frApaga"){
      if (!apagaArm){ apagaArm = true; t.classList.add("armado"); t.textContent = `⚠️ Tirar ${editando.v.placa} da frota? Toque de novo`; setTimeout(() => { if (apagaArm && t.isConnected){ apagaArm = false; t.classList.remove("armado"); t.textContent = "🗑️ Tirar esta van"; } }, 6000); return; }
      const placa = editando.v.placa, nova = frota.filter((_, k) => k !== editando.i);
      try { await salva(nova, `✅ ${placa} saiu da frota.`); } catch(err){ $("#frErr").textContent = err.message || "Não consegui agora."; } return;
    }
    if (t.id === "frSalvar"){
      const v = leEd(); v.docs = v.docs.filter(d => d.nome);
      if (v.placa.replace(/-/g, "").length < 7){ $("#frErr").textContent = "Coloque a placa (7 letras e números)."; $("#frPlaca").focus(); return; }
      if (frota.some((x, k) => k !== editando.i && x.placa.replace(/-/g, "") === v.placa.replace(/-/g, ""))){ $("#frErr").textContent = "Essa placa já está na frota."; return; }
      const nova = frota.slice(); if (editando.i == null) nova.push(v); else nova[editando.i] = v;
      t.disabled = true; t.textContent = "Salvando…";
      try { await salva(nova, `✅ ${v.placa} salva.`); } catch(err){ t.disabled = false; t.textContent = "Salvar"; $("#frErr").textContent = err.message || "Não consegui salvar. Confira a internet."; }
    }
  });

  let carregou = false;
  window.addEventListener("dt-lista", async () => {
    if (carregou) return; carregou = true;
    try { const r = await api("admin_frota", {senha: window.__dtSenha}); frota = r.frota || []; desenha(); }
    catch(e){ $("#frResumo").textContent = "não consegui carregar"; carregou = false; }
    if (location.hash === "#frota"){ history.replaceState(null, "", location.pathname); card.open = true; setTimeout(() => card.scrollIntoView({behavior: "smooth", block: "start"}), 200); }
  });
})();
