/* 🔧 Manutenção das vans — área dos motoristas.
   Cada van (pela placa) tem um checklist de peças/serviços. Toca no item, marca o KM e a data da troca,
   e o app mostra quanto já rodou, quando trocar de novo e de quanto em quanto tempo vocês costumam trocar. */
(function(){
  const $ = s => document.querySelector(s), e = s => DT.esc(String(s == null ? "" : s));
  const KM_PAINEL = "KM do painel";
  /* referência de mercado pra van diesel (Master, Sprinter, Ducato…). Vale o que estiver no manual da van */
  const ITENS = [
    {g:"Motor", k:"Troca de óleo completa", i:"🛢️", km:10000, m:6},
    {g:"Motor", k:"Kit correia dentada", i:"➰", km:60000, m:48},
    {g:"Motor", k:"Correias", i:"🔗", km:60000, m:48},
    {g:"Motor", k:"Líquido de arrefecimento", i:"🌡️", km:40000, m:24},
    {g:"Freios", k:"Discos de freio", i:"💿", km:60000},
    {g:"Freios", k:"Fluido de freio", i:"💧", m:24},
    /* por eixo: troca sempre o par (os dois da frente ou os dois de trás) */
    {g:"Pneus e suspensão", d:"F", l:"Pneus (par)", k:"Pneus dianteiros", i:"🛞", km:50000, m:60},
    {g:"Pneus e suspensão", d:"F", l:"Pastilhas dianteiras", k:"Pastilhas dianteiras", i:"🛑", km:30000},
    ...["esquerdo superior", "esquerdo inferior", "direito superior", "direito inferior"].map(l => ({g:"Pneus e suspensão", d:"F", l:"Pivô " + l.replace("esquerdo", "esq.").replace("direito", "dir."), k:"Pivô " + l, i:"🔧", km:60000})),
    ...["esquerdo", "direito"].map(l => ({g:"Pneus e suspensão", d:"F", l:"Rolamento " + l, k:"Rolamento dianteiro " + l, i:"⚙️", km:80000})),
    {g:"Pneus e suspensão", d:"T", l:"Pneus (par)", k:"Pneus traseiros", i:"🛞", km:50000, m:60},
    {g:"Pneus e suspensão", d:"T", l:"Pastilhas traseiras", k:"Pastilhas traseiras", i:"🛑", km:30000},
    ...["esquerdo", "direito"].map(l => ({g:"Pneus e suspensão", d:"T", l:"Rolamento " + l, k:"Rolamento traseiro " + l, i:"⚙️", km:80000})),
    {g:"Pneus e suspensão", k:"Rodízio dos pneus", i:"🔄", km:10000},
    {g:"Pneus e suspensão", k:"Alinhamento e balanceamento", i:"📐", km:10000, m:6},
    {g:"Pneus e suspensão", k:"Amortecedores", i:"🔩", km:60000},
    {g:"Câmbio e embreagem", k:"Embreagem", i:"⚙️", km:100000},
    {g:"Câmbio e embreagem", k:"Óleo do câmbio", i:"🛢️", km:60000},
    {g:"Elétrica e cabine", k:"Bateria", i:"🔋", m:36},
    {g:"Elétrica e cabine", k:"Filtro do ar-condicionado", i:"❄️", km:15000, m:12},
    {g:"Elétrica e cabine", k:"Palhetas do limpador", i:"🌧️", m:7},
    {g:"Geral", k:"Revisão geral", i:"🧰", km:20000, m:12},
    {g:"Geral", k:"Tacógrafo (aferição)", i:"⏱️", m:24},
  ];
  /* licenciamento em SP vence pelo final da placa (calendário Detran-SP): 1-2 jul, 3-4 ago, 5-6 set, 7-8 out, 9 nov, 0 dez — até o último dia do mês */
  const LIC_MES = {1: 7, 2: 7, 3: 8, 4: 8, 5: 9, 6: 9, 7: 10, 8: 10, 9: 11, 0: 12}, MES_NOME = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const ehCRLV = n => /crlv|licenciamento/i.test(n || "");
  const finalPlaca = p => +((String(p).match(/(\d)\D*$/) || [])[1]);
  const fimLic = (p, ano) => { const m = LIC_MES[finalPlaca(p)]; return m ? `${ano}-${String(m).padStart(2, "0")}-${new Date(Date.UTC(ano, m, 0)).getUTCDate()}` : ""; };
  const DOCS_PADRAO = ["Licenciamento (CRLV)", "Vistoria escolar", "Licença da Prefeitura (escolar)", "Seguro (APP)", "Aferição do tacógrafo", "CNH do motorista", "Curso de condutor escolar"];
  const TIOS = ["Tio Daniel","Tia Joyce","Tio Luiz","Tia Cintia","Tio Thiago"];
  const COR = {"Tio Daniel":"#2f6fd6","Tia Joyce":"#d6457a","Tio Luiz":"#1f9a6a","Tia Cintia":"#c77a12","Tio Thiago":"#6a4bc4"};
  const ls = {get: k => { try { return localStorage.getItem(k); } catch(x){ return null; } },
              set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch(x){} }};
  const senha = () => ls.get("dt-mot-senha") || window.__dtMotSenha || "";
  let D = null, vanAberta = "", itemAberto = "";

  /* ---------- contas ---------- */
  const kmF = n => Math.round(n).toLocaleString("pt-BR");
  const dataBR = iso => iso ? iso.split("-").reverse().join("/") : "";
  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const mesesTxt = d => d < 61 ? `${d} dia${d === 1 ? "" : "s"}` : d < 365 * 2 ? `${Math.round(d / 30.4)} meses` : `${(d / 365).toFixed(1).replace(".", ",")} anos`;
  const placaFmt = p => /^[A-Z]{3}\d{4}$/.test(p) ? p.slice(0, 3) + "-" + p.slice(3) : p;
  const ordem = (a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.km - b.km || a.ms - b.ms;
  const NOVO = {"Óleo do motor": "Troca de óleo completa", "Pastilhas / lonas traseiras": "Pastilhas traseiras"}; /* registros com o nome antigo */
  const daVan = p => (D ? D.log : []).filter(l => l.placa === p).map(l => NOVO[l.item] ? Object.assign({}, l, {item: NOVO[l.item]}) : l).sort(ordem);
  function kmAtual(p){ let k = 0, d = ""; daVan(p).forEach(l => { if (l.km >= k){ k = l.km; d = l.data; } }); return {km: k, data: d}; }
  const ref = nome => ITENS.find(i => i.k === nome) || {k: nome, i: "🔧", g: "Outros"};
  function situacao(p, nome){
    const hist = daVan(p).filter(l => l.item === nome), r = ref(nome);
    if (!hist.length) return {cls: "sem", txt: "Sem registro", hist};
    const ult = hist[hist.length - 1], atual = kmAtual(p), rod = Math.max(0, atual.km - ult.km), dd = Math.max(0, dias(ult.data, D.hoje));
    const fr = Math.max(r.km ? rod / r.km : 0, r.m ? dd / (r.m * 30.4) : 0);
    let falta = [];
    if (r.km) falta.push(r.km - rod > 0 ? `faltam ${kmF(r.km - rod)} km` : `passou ${kmF(rod - r.km)} km`);
    if (r.m){ const fd = Math.round(r.m * 30.4 - dd); falta.push(fd > 0 ? `${mesesTxt(fd)}` : `venceu há ${mesesTxt(-fd)}`); }
    let media = null;
    if (hist.length > 1){
      const ks = [], ds = [];
      for (let i = 1; i < hist.length; i++){ ks.push(hist[i].km - hist[i - 1].km); ds.push(dias(hist[i - 1].data, hist[i].data)); }
      media = {km: ks.reduce((a, b) => a + b, 0) / ks.length, d: ds.reduce((a, b) => a + b, 0) / ds.length};
    }
    const temRef = !!(r.km || r.m);
    return {cls: !temRef ? "ok" : fr >= 1 ? "venc" : fr >= .85 ? "breve" : "ok",
      txt: !temRef ? "Registrado" : fr >= 1 ? "Passou do prazo" : fr >= .85 ? "Trocar em breve" : "Em dia",
      fr: Math.min(fr, 1), temRef, ult, rod, dd, falta: falta.join(" ou "), media, hist};
  }
  function docSit(d){
    if (!d.venc) return {cls: "sem", txt: "Sem data"};
    const dd = dias(D.hoje, d.venc);
    return dd < 0 ? {cls: "venc", txt: "Vencido"} : dd <= 30 ? {cls: "breve", txt: dd === 0 ? "Vence hoje" : `Vence em ${dd} dia${dd === 1 ? "" : "s"}`} : {cls: "ok", txt: "Em dia"};
  }
  function resumoVan(p){
    const usados = new Set(daVan(p).map(l => l.item)), r = {venc: 0, breve: 0, sem: 0};
    ITENS.forEach(i => { const s = situacao(p, i.k); if (s.cls === "venc") r.venc++; else if (s.cls === "breve") r.breve++; else if (s.cls === "sem") r.sem++; });
    usados.forEach(n => { if (n !== KM_PAINEL && !ITENS.some(i => i.k === n)){ const s = situacao(p, n); if (s.cls === "venc") r.venc++; else if (s.cls === "breve") r.breve++; } });
    ((D.vans.find(v => v.placa === p) || {}).docs || []).forEach(d => { const s = docSit(d); if (s.cls === "venc") r.venc++; else if (s.cls === "breve") r.breve++; });
    return r;
  }

  /* ---------- desenho da van de frente, com a placa ---------- */
  function vanSVG(placa, cor, tipo){
    const id = "v" + placa, fret = tipo === "fretamento";
    return `<svg class="mn-van" viewBox="0 0 200 172" role="img" aria-label="Van placa ${e(placaFmt(placa))}">
      <defs>
        <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fret ? "#e4e7ec" : "#ffffff"}"/><stop offset="1" stop-color="${fret ? "#a9b0ba" : "#e9ebf0"}"/></linearGradient>
        <linearGradient id="${id}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d7690"/><stop offset=".55" stop-color="#26384b"/><stop offset="1" stop-color="#1b2836"/></linearGradient>
      </defs>
      <ellipse cx="100" cy="163" rx="78" ry="6" fill="rgba(0,0,0,.18)"/>
      <rect x="34" y="146" width="24" height="16" rx="4" fill="#1d1f24"/><rect x="142" y="146" width="24" height="16" rx="4" fill="#1d1f24"/>
      <path d="M28 150 L28 66 Q30 22 62 17 L138 17 Q170 22 172 66 L172 150 Q172 154 168 154 L32 154 Q28 154 28 150 Z" fill="url(#${id}c)" stroke="${fret ? "#8d949e" : "#c9cdd6"}" stroke-width="1.5"/>
      <rect x="44" y="19" width="112" height="9" rx="3" fill="${fret ? "#2a3550" : "#ffd21e"}"/>
      <text x="100" y="26.6" text-anchor="middle" font-family="Kanit,Arial,sans-serif" font-weight="800" font-size="7.6" fill="${fret ? "#fff" : "#1d1f24"}" letter-spacing="${fret ? "1" : "1.4"}">${fret ? "FRETAMENTO" : "ESCOLAR"}</text>
      <path d="M40 66 Q42 36 64 31 L136 31 Q158 36 160 66 Z" fill="url(#${id}p)"/>
      <path d="M62 34 L78 34 L58 64 L45 64 Q46 44 62 34 Z" fill="rgba(255,255,255,.16)"/>
      <rect x="15" y="58" width="14" height="24" rx="5" fill="#2a2e35"/><rect x="171" y="58" width="14" height="24" rx="5" fill="#2a2e35"/>
      <rect x="28" y="70" width="144" height="5" fill="${cor || (fret ? "#4b5563" : "#712473")}"/>
      <path d="M36 92 Q36 86 44 86 L68 88 Q72 89 72 94 L72 104 Q72 108 67 108 L42 108 Q36 108 36 102 Z" fill="#eaf2ff" stroke="#9aa3b0" stroke-width="1.2"/>
      <path d="M164 92 Q164 86 156 86 L132 88 Q128 89 128 94 L128 104 Q128 108 133 108 L158 108 Q164 108 164 102 Z" fill="#eaf2ff" stroke="#9aa3b0" stroke-width="1.2"/>
      <circle cx="49" cy="97" r="6" fill="#fff" stroke="#c8d3e3"/><circle cx="151" cy="97" r="6" fill="#fff" stroke="#c8d3e3"/>
      <rect x="62" y="100" width="8" height="5" rx="1.5" fill="#f5a524"/><rect x="130" y="100" width="8" height="5" rx="1.5" fill="#f5a524"/>
      <rect x="78" y="90" width="44" height="22" rx="6" fill="#33373f"/>
      <path d="M82 96 H118 M82 101 H118 M82 106 H118" stroke="#4d525c" stroke-width="2"/>
      <circle cx="100" cy="101" r="6.5" fill="#d9dde3" stroke="#9aa0a9"/><text x="100" y="104" text-anchor="middle" font-family="Kanit,Arial" font-weight="800" font-size="7" fill="#712473">D</text>
      <rect x="28" y="118" width="144" height="30" rx="7" fill="#454a53"/>
      <rect x="61" y="122" width="78" height="23" rx="3" fill="#fff" stroke="#1d1f24" stroke-width="1.2"/>
      <rect x="61.6" y="122.6" width="76.8" height="5.4" rx="2.4" fill="#1a3ea8"/>
      <text x="100" y="126.9" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="3.8" fill="#fff" letter-spacing=".8">BRASIL</text>
      <text x="100" y="141.6" text-anchor="middle" font-family="'Arial Black',Arial,sans-serif" font-weight="900" font-size="13" fill="#111" letter-spacing=".6">${e(placaFmt(placa))}</text>
    </svg>`;
  }

  /* ---------- alerta no topo da tela: o que venceu ou está pra vencer em todas as vans ---------- */
  function alertas(){
    const box = $("#mnAlerta"); if (!box) return;
    const L = [];
    if (D) D.vans.forEach(v => {
      const nomes = new Set(ITENS.map(i => i.k)); daVan(v.placa).forEach(l => { if (l.item !== KM_PAINEL) nomes.add(l.item); });
      nomes.forEach(n => { const s = situacao(v.placa, n); if (s.cls === "venc" || s.cls === "breve") L.push({p: v.placa, ir: "item", k: n, cls: s.cls, txt: `${n}: ${s.cls === "venc" ? "passou do prazo" : "trocar em breve"} (${s.falta})`}); });
      (v.docs || []).forEach((d, i) => { const s = docSit(d); if (s.cls === "venc" || s.cls === "breve") L.push({p: v.placa, ir: "doc", k: String(i), cls: s.cls, txt: `${d.nome}: ${s.cls === "venc" ? "vencido desde" : "vence"} ${dataBR(d.venc)}`}); });
    });
    L.sort((a, b) => (a.cls === "venc" ? 0 : 1) - (b.cls === "venc" ? 0 : 1));
    box.hidden = !L.length; if (!L.length){ box.innerHTML = ""; return; }
    const nv = L.filter(x => x.cls === "venc").length;
    box.className = "mn-alerta" + (nv ? " venc" : "");
    box.innerHTML = `<b>${nv ? "🔴" : "⚠️"} Atenção nas vans: ${nv ? `${nv} vencido${nv > 1 ? "s" : ""}` : ""}${nv && L.length > nv ? " e " : ""}${L.length > nv ? `${L.length - nv} vencendo` : ""}</b>
      ${L.slice(0, 6).map(x => `<button type="button" class="${x.cls}" data-al="${e(x.p)}" data-ir="${x.ir}" data-k="${e(x.k)}"><span class="pl">${e(placaFmt(x.p))}</span>${e(x.txt)}</button>`).join("")}
      ${L.length > 6 ? `<small>+ ${L.length - 6} item${L.length - 6 > 1 ? "s" : ""}: veja em Manutenção das vans</small>` : ""}`;
  }

  /* ---------- tela: grade de vans ---------- */
  function grade(){
    alertas();
    const box = $("#mnVans"); if (!box) return;
    if (!D){ box.innerHTML = `<p class="dica" style="margin:0">Carregando as vans…</p>`; return; }
    const tile = v => {
      const r = resumoVan(v.placa), k = kmAtual(v.placa);
      const pill = r.venc ? `<span class="mn-pill venc">🔴 ${r.venc} vencido${r.venc > 1 ? "s" : ""}</span>` : r.breve ? `<span class="mn-pill breve">⚠️ ${r.breve} pra trocar</span>`
        : r.sem === ITENS.length ? `<span class="mn-pill sem">Sem registros ainda</span>` : `<span class="mn-pill ok">✅ Em dia</span>`;
      return `<div class="mn-tw"><button type="button" class="mn-tile" data-p="${e(v.placa)}" style="--c:${v.tipo === "fretamento" ? "#8d949e" : COR[v.tio] || "#712473"}">
        ${vanSVG(v.placa, COR[v.tio], v.tipo)}
        <b class="mn-pl">${e(placaFmt(v.placa))}</b>
        <small>${[v.modelo, v.tio].filter(Boolean).map(e).join(" · ") || "&nbsp;"}</small>
        <small class="mn-km">${k.km ? `${kmF(k.km)} km` : "KM não informado"}</small>
        ${pill}</button><button type="button" class="mn-tx" data-tira="${e(v.placa)}" aria-label="Tirar a van ${e(placaFmt(v.placa))}">✕</button></div>`;
    };
    const esc = D.vans.filter(v => v.tipo !== "fretamento"), fr = D.vans.filter(v => v.tipo === "fretamento");
    box.innerHTML = (esc.length ? `<h4 class="mn-sec">🏫 Escolar</h4><div class="mn-grade">${esc.map(tile).join("")}</div>` : "")
      + (fr.length ? `<h4 class="mn-sec">🏢 Fretamento</h4><div class="mn-grade">${fr.map(tile).join("")}</div>` : "")
      + `<button type="button" class="mn-bt sec" data-addvan>+ Adicionar van</button>`;
  }

  /* ---------- tela: checklist de uma van ---------- */
  function abreVan(p, empilha){
    vanAberta = p; itemAberto = "";
    const v = D.vans.find(x => x.placa === p); if (!v) return;
    const k = kmAtual(p), grupos = {};
    ITENS.forEach(i => { if (!i.d) (grupos[i.g] = grupos[i.g] || []).push(i.k); });
    [...new Set(daVan(p).map(l => l.item))].filter(n => n !== KM_PAINEL && !ITENS.some(i => i.k === n)).forEach(n => (grupos.Outros = grupos.Outros || []).push(n));
    const docs = (v.docs || []).map((d, i) => { const s = docSit(d);
      return `<button type="button" class="mn-it ${s.cls}" data-doc="${i}"><span class="ic">📄</span>
        <span class="tx"><b>${e(d.nome)}</b><small>${d.venc ? `vence ${dataBR(d.venc)}` : "sem data de vencimento"}${d.foto ? " · 📎 com arquivo" : ""}${ehCRLV(d.nome) && d.venc && d.venc !== fimLic(p, +d.venc.slice(0, 4)) ? ` · ⚠️ placa final ${finalPlaca(p)} vence no fim de ${MES_NOME[LIC_MES[finalPlaca(p)]]}, confira` : ""}</small></span><span class="st">${s.txt}</span></button>`; }).join("");
    tela(`<div class="mn-cab" style="--c:${COR[v.tio] || "#712473"}">
        <button type="button" class="mn-x" data-fecha aria-label="Fechar">✕</button>
        <div class="mn-cab-van">${vanSVG(p, COR[v.tio], v.tipo)}</div>
        <div class="mn-cab-t"><h2>${e(placaFmt(p))}</h2><small>${[v.modelo, v.ano, v.tio].filter(Boolean).map(e).join(" · ") || "Van Danni's Tur"}</small>
          <div class="mn-kmbox"><span>KM atual</span><b>${k.km ? kmF(k.km) : "—"}</b>${k.data ? `<small>informado em ${dataBR(k.data)}</small>` : ""}</div>
          <button type="button" class="mn-bt" data-item="${KM_PAINEL}">📟 Atualizar o KM do painel</button></div>
      </div>
      <div class="mn-leg"><span class="ok">Em dia</span><span class="breve">Trocar em breve</span><span class="venc">Passou do prazo</span><span class="sem">Sem registro</span></div>
      <section class="mn-grupo"><h3>Documentos</h3>${docs || `<p class="dica" style="margin:0">Nenhum documento cadastrado.</p>`}<button type="button" class="mn-bt sec" data-doc="">+ Documento</button></section>
      ${Object.keys(grupos).map(g => `<section class="mn-grupo"><h3>${e(g)}</h3>${g === "Pneus e suspensão" ? eixos(p) : ""}${grupos[g].map(n => linhaItem(p, n)).join("")}</section>`).join("")}
      <button type="button" class="mn-bt sec" data-novo>+ Outro serviço</button>
      ${historico(p)}`, empilha);
    foco();
  }
  /* mostra no desenho onde fica a peça do item em foco: dedo/mouse em cima, ou o item que está no meio da tela ao rolar */
  function marca(k){
    const w = $("#mnTela"); if (!w.querySelector(".mn-eixos")) return;
    w.querySelectorAll(".pt.on, .mn-e.sel").forEach(x => x.classList.remove("on", "sel"));
    if (!k) return;
    w.querySelectorAll(`.pt[data-item="${CSS.escape(k)}"], .mn-e[data-item="${CSS.escape(k)}"]`).forEach(x => x.classList.add(x.classList.contains("pt") ? "on" : "sel"));
    const it = ITENS.find(i => i.k === k), cap = w.querySelector(".mn-tcap"); if (cap) cap.textContent = it ? (/dianteir|traseir/.test(it.l) ? "" : it.d === "T" ? "Traseiro: " : "Dianteiro: ") + it.l : "";
  }
  let rolaPend = 0;
  function foco(){
    const w = $("#mnTela"), cards = [...w.querySelectorAll(".mn-e")]; if (!cards.length) return;
    const ref = w.getBoundingClientRect().top + w.clientHeight * .4;
    let melhor = null, dist = 1e9;
    cards.forEach(c => { const r = c.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - ref); if (d < dist){ dist = d; melhor = c; } });
    marca(dist < w.clientHeight * .3 ? melhor.dataset.item : "");
  }
  document.addEventListener("scroll", ev => { if (ev.target.id === "mnTela" && !rolaPend) rolaPend = requestAnimationFrame(() => { rolaPend = 0; foco(); }); }, true);
  document.addEventListener("pointerover", ev => { const c = ev.target.closest?.("#mnTela .mn-e, #mnTela .pt"); if (c) marca(c.dataset.item); });
  document.addEventListener("focusin", ev => { const c = ev.target.closest?.("#mnTela .mn-e"); if (c) marca(c.dataset.item); });
  /* van vista de cima com os dois eixos: cada eixo junta pneus (par), pastilhas, pivôs e rolamentos, com quanto falta pra trocar */
  function eixos(p){
    const COR = {ok: "#1f9a55", breve: "#e0a000", venc: "#d93a2f", sem: "#9aa1ab"}, peso = {venc: 3, breve: 2, ok: 1, sem: 0};
    const pior = d => ITENS.filter(i => i.d === d).map(i => situacao(p, i.k).cls).sort((a, b) => peso[b] - peso[a])[0];
    const falta = (it, s) => {
      if (s.cls === "sem") return "sem registro";
      const kmR = it.km ? it.km - s.rod : null, dR = it.m ? Math.round(it.m * 30.4 - s.dd) : null;
      if ((kmR != null && kmR <= 0) || (dR != null && dR <= 0)) return kmR != null && kmR <= 0 ? `passou ${kmF(-kmR)} km` : `venceu há ${mesesTxt(-dR)}`;
      return [kmR != null && `faltam ${kmF(kmR)} km`, dR != null && mesesTxt(dR)].filter(Boolean).join(" · ");
    };
    const bt = it => { const s = situacao(p, it.k), rest = s.cls === "sem" ? 0 : Math.max(0, 1 - s.fr);
      return `<button type="button" class="mn-e ${s.cls}" data-item="${e(it.k)}"><span class="nm">${it.i} ${e(it.l)}</span><b>${falta(it, s)}</b>
        <i class="bar"><i style="width:${Math.round(rest * 100)}%"></i></i><small>${s.cls === "sem" ? "toque pra registrar" : `última: ${dataBR(s.ult.data)} · ${kmF(s.ult.km)} km`}</small></button>`; };
    /* desenho de cima: cada peça na cor da própria situação; o item em foco (dedo em cima ou rolando a tela) acende em roxo */
    const cor = k => COR[situacao(p, k).cls], pt = (k, svg) => `<g class="pt" data-item="${e(k)}" style="--c:${cor(k)}">${svg}</g>`;
    const roda = (x, y) => `<rect x="${x}" y="${y}" width="13" height="34" rx="4"/>`;
    const lados = [["esquerdo", 4, 19, 31], ["direito", 83, 76, 69]];           // lado, x da roda, x da pastilha, x do pivô
    const eixo = (F, y) => pt(F ? "Pneus dianteiros" : "Pneus traseiros", lados.map(([, x]) => roda(x, y)).join(""))
      + pt(F ? "Pastilhas dianteiras" : "Pastilhas traseiras", lados.map(([, , xp]) => `<rect x="${xp}" y="${y + 8}" width="5" height="18" rx="2"/>`).join(""))
      + lados.map(([l, x]) => pt(`Rolamento ${F ? "dianteiro" : "traseiro"} ${l}`, `<circle cx="${x + 6.5}" cy="${y + 17}" r="4"/>`)).join("")
      + (F ? lados.map(([l, , , xv]) => pt(`Pivô ${l} superior`, `<circle cx="${xv}" cy="${y + 9}" r="5"/><text x="${xv}" y="${y + 11.4}">S</text>`)
          + pt(`Pivô ${l} inferior`, `<circle cx="${xv}" cy="${y + 25}" r="5"/><text x="${xv}" y="${y + 27.4}">I</text>`)).join("") : "");
    return `<div class="mn-eixos">
      <div class="mn-topw"><svg class="mn-top" viewBox="0 0 100 250" aria-hidden="true"><text class="tt" x="50" y="10">FRENTE ▲</text>
        <rect x="17" y="16" width="66" height="228" rx="18" fill="#f4f1f6" stroke="#b9aec2" stroke-width="2.5"/><path d="M23 82 Q50 72 77 82 L74 98 Q50 92 26 98 Z" fill="#5d7690"/>
        <line x1="30" y1="57" x2="70" y2="57" stroke="#cfc6d6" stroke-width="2"/><line x1="23" y1="203" x2="77" y2="203" stroke="#cfc6d6" stroke-width="2"/>
        ${eixo(true, 40)}${eixo(false, 186)}</svg><small class="mn-tcap">passe o dedo nos itens</small></div>
      <div class="mn-ex"><h4>Eixo dianteiro (frente)</h4><div class="mn-eg">${ITENS.filter(i => i.d === "F").map(bt).join("")}</div></div>
      <div class="mn-ex"><h4>Eixo traseiro</h4><div class="mn-eg">${ITENS.filter(i => i.d === "T").map(bt).join("")}</div></div>
    </div>`;
  }
  function linhaItem(p, n){
    const r = ref(n), s = situacao(p, n);
    const det = s.cls === "sem" ? (r.km || r.m ? `troca a cada ${[r.km && kmF(r.km) + " km", r.m && r.m + " meses"].filter(Boolean).join(" ou ")}` : "toque pra registrar")
      : `${dataBR(s.ult.data)} · ${kmF(s.ult.km)} km${s.temRef ? ` · ${s.falta}` : ""}`;
    return `<button type="button" class="mn-it ${s.cls}" data-item="${e(n)}">
      <span class="ic">${r.i}</span>
      <span class="tx"><b>${e(n)}</b><small>${e(det)}</small>${s.temRef ? `<i class="bar"><i style="width:${Math.round(s.fr * 100)}%"></i></i>` : ""}</span>
      <span class="st">${s.txt}</span></button>`;
  }
  function historico(p){
    const h = daVan(p).slice().reverse().slice(0, 40);
    if (!h.length) return `<section class="mn-grupo"><h3>Histórico</h3><p class="dica" style="margin:0">Nada lançado ainda. Comece atualizando o KM do painel.</p></section>`;
    return `<section class="mn-grupo"><h3>Histórico (últimos lançamentos)</h3><ul class="mn-hist">${h.map(l => `<li><b>${e(l.item)}</b><span>${dataBR(l.data)} · ${kmF(l.km)} km${l.quem ? " · " + e(l.quem) : ""}</span>${l.obs ? `<small>${e(l.obs)}</small>` : ""}</li>`).join("")}</ul></section>`;
  }

  /* ---------- tela: um item (registrar troca + histórico com intervalos) ---------- */
  function abreItem(nome, empilha){
    itemAberto = nome;
    const p = vanAberta, r = ref(nome), k = kmAtual(p), s = nome === KM_PAINEL ? null : situacao(p, nome), novo = nome === "";
    const hist = daVan(p).filter(l => l.item === nome).reverse();
    const quem0 = ls.get("dt-mot-quem") || "";
    tela(`<div class="mn-topo"><button type="button" class="mn-voltar" data-volta>‹ ${e(placaFmt(p))}</button><button type="button" class="mn-x" data-fecha aria-label="Fechar">✕</button></div>
      <div class="mn-ithead"><span class="ic">${nome === KM_PAINEL ? "📟" : r.i}</span><div><h2>${novo ? "Outro serviço" : e(nome)}</h2>
        <small>${/^Pneus (dianteiros|traseiros)$/.test(nome) ? "Os dois pneus do eixo, trocados juntos. " : nome === "Troca de óleo completa" ? "Óleo + filtro de óleo, de ar e de combustível, tudo junto. " : ""}${nome === KM_PAINEL ? "O KM que aparece no painel da van hoje." : r.km || r.m ? `Referência: trocar a cada ${[r.km && kmF(r.km) + " km", r.m && r.m + " meses"].filter(Boolean).join(" ou ")} (o que vier primeiro). Vale o manual da van.` : "Registre cada troca pra ter o histórico."}</small></div></div>
      ${s && s.cls !== "sem" ? `<div class="mn-sit ${s.cls}"><b>${s.txt}</b><span>Última: ${dataBR(s.ult.data)} com ${kmF(s.ult.km)} km. Rodou ${kmF(s.rod)} km em ${mesesTxt(s.dd)} desde então.</span>${s.temRef ? `<span>${e(s.falta)}</span>` : ""}
        ${s.media ? `<span class="med">📊 Vocês trocam em média a cada <b>${kmF(s.media.km)} km</b> e <b>${mesesTxt(Math.round(s.media.d))}</b>.</span>` : ""}</div>` : ""}
      <form class="mn-form" id="mnForm">
        ${novo ? `<div class="campo"><label for="mnNome">Qual serviço?</label><input id="mnNome" maxlength="40" placeholder="Ex.: Bomba d'água, homocinética…" required></div>` : ""}
        <div class="mn-2"><div class="campo"><label for="mnKm">${nome === KM_PAINEL ? "KM no painel" : "KM na troca"}</label><input id="mnKm" inputmode="numeric" autocomplete="off" placeholder="${k.km ? kmF(k.km) : "Ex.: 85.000"}" value="${k.km && nome !== KM_PAINEL ? kmF(k.km) : ""}" required></div>
          <div class="campo"><label for="mnData">Data</label><input id="mnData" type="date" max="${D.hoje}" value="${D.hoje}" required></div></div>
        ${nome === KM_PAINEL ? "" : `<div class="campo"><label for="mnObs">Observação <span class="opc">(marca, oficina, valor…)</span></label><input id="mnObs" maxlength="200" autocomplete="off"></div>`}
        <div class="campo"><label for="mnQuem">Quem lançou</label><select id="mnQuem"><option value="">—</option>${TIOS.concat(["Danni's"]).map(t => `<option ${t === quem0 ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        <p class="msg-err" id="mnErr" role="alert"></p>
        <button class="btn" type="submit">${nome === KM_PAINEL ? "Salvar o KM" : "✔ Registrar a troca"}</button>
      </form>
      ${hist.length ? `<section class="mn-grupo"><h3>Trocas anteriores</h3><ul class="mn-hist">${hist.map((l, i) => {
        const ant = hist[i + 1], dif = ant ? `<em>+${kmF(l.km - ant.km)} km · ${mesesTxt(dias(ant.data, l.data))} depois da anterior</em>` : "";
        const apaga = Date.now() - (l.ms || 0) < 3 * 864e5 ? `<button type="button" class="mn-del" data-del="${e(l.id)}" aria-label="Apagar este lançamento">Apagar</button>` : "";
        return `<li><b>${dataBR(l.data)} · ${kmF(l.km)} km</b>${apaga}<span>${l.quem ? e(l.quem) : ""}</span>${l.obs ? `<small>${e(l.obs)}</small>` : ""}${dif}</li>`; }).join("")}</ul></section>` : ""}`, empilha);
    const km = $("#mnKm"); km.addEventListener("input", () => { const d = km.value.replace(/\D/g, "").slice(0, 7); km.value = d ? Number(d).toLocaleString("pt-BR") : ""; });
    $("#mnForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const item = novo ? $("#mnNome").value.trim() : nome, kmv = Number(km.value.replace(/\D/g, "")), data = $("#mnData").value, err = $("#mnErr");
      if (!item){ err.textContent = "Escreva qual foi o serviço."; return; }
      if (!kmv){ err.textContent = "Coloque o KM."; return; }
      if (!data || data > D.hoje){ err.textContent = "Confira a data."; return; }
      const ultimo = kmAtual(p);
      if (kmv + 50 < ultimo.km && data >= ultimo.data && !confirm(`O KM ${kmF(kmv)} é menor que o último informado (${kmF(ultimo.km)}). Salvar mesmo assim?`)) return;
      const b = ev.target.querySelector("button[type=submit]"), t = b.textContent; b.disabled = true; b.textContent = "Salvando…"; err.textContent = "";
      ls.set("dt-mot-quem", $("#mnQuem").value || null);
      try {
        D = await DT.api("mot_manut_add", {senha: senha(), dados: {placa: p, item, km: kmv, data, obs: $("#mnObs") ? $("#mnObs").value.trim() : "", quem: $("#mnQuem").value}});
        guarda(); grade(); history.back();
      } catch(x){ err.textContent = x.message || "Não salvou. Confira a internet."; b.disabled = false; b.textContent = t; }
    });
  }

  /* ---------- tela: um documento (vencimento + foto que lê a data sozinha) ---------- */
  const reduz = file => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file);
    i.onload = () => { const k = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", .85)); };
    i.onerror = () => no(new Error("Não consegui abrir essa foto.")); i.src = u; });
  function abreDoc(idx, empilha){
    const p = vanAberta, v = D.vans.find(x => x.placa === p) || {}, d = idx === "" ? {nome: "", venc: "", obs: "", foto: ""} : Object.assign({}, (v.docs || [])[+idx]);
    const antigo = idx === "" ? "" : d.nome, falta = DOCS_PADRAO.filter(n => !(v.docs || []).some(x => x.nome === n));
    tela(`<div class="mn-topo"><button type="button" class="mn-voltar" data-volta>‹ ${e(placaFmt(p))}</button><button type="button" class="mn-x" data-fecha aria-label="Fechar">✕</button></div>
      <div class="mn-ithead"><span class="ic">📄</span><div><h2>${antigo ? e(antigo) : "Novo documento"}</h2><small>Mande foto, PDF ou cole o documento: o app tenta ler a data de vencimento sozinho. Confira antes de salvar.</small></div></div>
      <form class="mn-form" id="mnDoc">
        <div class="campo"><label for="mdNome">Documento</label><input id="mdNome" maxlength="60" value="${e(d.nome)}" placeholder="Ex.: Licenciamento (CRLV)" required>
          ${!antigo && falta.length ? `<div class="mn-sug">${falta.map(n => `<button type="button" data-sug="${e(n)}">${e(n)}</button>`).join("")}</div>` : ""}</div>
        <label class="mn-foto"><input type="file" accept="image/*,application/pdf" id="mdFoto">📷 ${d.foto ? "Mandar outra foto ou PDF" : "Foto ou PDF do documento"}</label>
        <textarea class="mn-cola" id="mdCola" rows="2" placeholder="📋 Ou cole aqui: segure o dedo e toque em Colar (texto, print ou PDF copiado)"></textarea>
        <div class="mn-fst" id="mdSt">${d.foto ? `📎 <a href="${e(d.foto)}" target="_blank" rel="noopener">ver a foto guardada</a>` : ""}</div>
        <div class="campo"><label for="mdVenc">Vence em</label><input id="mdVenc" type="date" value="${e(d.venc || "")}"><div class="mn-fst" id="mdLic"></div></div>
        <div class="campo"><label for="mdObs">Observação <span class="opc">(opcional)</span></label><input id="mdObs" maxlength="120" value="${e(d.obs || "")}" autocomplete="off"></div>
        <p class="msg-err" id="mdErr" role="alert"></p>
        <button class="btn" type="submit">✔ Salvar documento</button>
        ${antigo ? `<button type="button" class="mn-del" id="mdApaga" style="justify-self:start;padding:8px 14px">🗑️ Tirar este documento</button>` : ""}
      </form>`, empilha);
    let foto = d.foto || "";
    /* CRLV: a data não sai do documento, sai do final da placa; o documento só diz o exercício */
    const lic = () => { const box = $("#mdLic"), m = LIC_MES[finalPlaca(p)];
      if (!ehCRLV($("#mdNome").value) || !m){ box.innerHTML = ""; return; }
      const a = new Date().getFullYear();
      box.innerHTML = `🗓️ Placa final <b>${finalPlaca(p)}</b>: o licenciamento vence até o fim de <b>${MES_NOME[m]}</b> (calendário Detran-SP).<br>`
        + `<button type="button" data-dd="${fimLic(p, a)}">Ainda não licenciou ${a}: ${dataBR(fimLic(p, a))}</button> <button type="button" data-dd="${fimLic(p, a + 1)}">Já licenciou ${a}: ${dataBR(fimLic(p, a + 1))}</button>`; };
    lic(); $("#mdNome").addEventListener("input", lic);
    $("#mnDoc").addEventListener("click", ev => {
      const s = ev.target.closest("[data-sug]"); if (s){ $("#mdNome").value = s.dataset.sug; lic(); return; }
      const dd = ev.target.closest("[data-dd]"); if (dd){ $("#mdVenc").value = dd.dataset.dd; }
    });
    /* lê o documento: foto (reduzida), PDF (vai inteiro) ou texto colado; o servidor acha a data de vencimento */
    const le = async (f, texto) => {
      const st = $("#mdSt"); st.className = "mn-fst"; st.textContent = "⏳ Lendo o documento… (uns 10 segundos)";
      try {
        let img = "";
        if (f && f.type === "application/pdf"){ if (f.size > 5e6) throw new Error("PDF muito grande (máx. 5 MB).");
          img = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); }
        else if (f) img = await reduz(f);
        const r = await DT.api("mot_frota_foto", {senha: senha(), img, texto: img ? "" : texto, placa: p, doc: $("#mdNome").value.trim() || "documento"});
        foto = r.foto || foto;
        if (ehCRLV($("#mdNome").value) && LIC_MES[finalPlaca(p)] !== undefined){       // CRLV: vale o exercício + final da placa, não as datas do papel
          const v = r.exercicio ? fimLic(p, +r.exercicio + 1) : ""; if (v) $("#mdVenc").value = v;
          st.className = "mn-fst " + (v ? "ok" : "av");
          st.innerHTML = (v ? `✅ Li exercício <b>${e(r.exercicio)}</b>: o próximo licenciamento (placa final ${finalPlaca(p)}) vence até <b>${dataBR(v)}</b>. Confira!` : "Não achei o exercício no documento. Escolha a data nos botões abaixo da data.")
            + (r.placa && r.placa !== p ? ` ⚠️ A placa do documento é ${e(r.placa)}, diferente desta van.` : "") + (foto ? `<br>📎 <a href="${e(foto)}" target="_blank" rel="noopener">ver o arquivo</a>` : "");
          return;
        }
        if (r.sugestao) $("#mdVenc").value = r.sugestao;
        const outras = (r.datas || []).filter(x => x !== r.sugestao);
        const pl = r.placa && r.placa !== p ? ` ⚠️ A placa do documento é ${e(r.placa)}, diferente desta van.` : "";
        st.className = "mn-fst " + (r.sugestao ? "ok" : "av");
        st.innerHTML = (r.sugestao ? `✅ Li: vence <b>${dataBR(r.sugestao)}</b>. Confira!` : r.exercicio ? `📄 Li "exercício ${e(r.exercicio)}", mas não a data. Coloque à mão.` : r.leu ? "Não achei a data de vencimento. Coloque à mão." : "Não consegui ler (se for foto, tente com mais luz). Coloque a data à mão.")
          + pl + (outras.length ? `<br>Outras datas no documento: ${outras.map(x => `<button type="button" data-dd="${x}">${dataBR(x)}</button>`).join("")}` : "")
          + (foto ? `<br>📎 <a href="${e(foto)}" target="_blank" rel="noopener">ver o arquivo</a>` : "");
      } catch(x){ st.className = "mn-fst av"; st.textContent = "❌ " + (x.message || "Não consegui mandar. Confira a internet."); }
    };
    $("#mdFoto").addEventListener("change", ev => { const f = ev.target.files && ev.target.files[0]; if (f) le(f); });
    $("#mdCola").addEventListener("paste", ev => {
      const cd = ev.clipboardData, f = cd && [...cd.files].find(x => /^image\/|application\/pdf/.test(x.type));
      if (f){ ev.preventDefault(); le(f); return; }
      setTimeout(() => { const t = $("#mdCola").value.trim(); if (t) le(null, t); }, 0);
    });
    const manda = async (extra, bt) => {
      const t = bt.textContent; bt.disabled = true; bt.textContent = "Salvando…"; $("#mdErr").textContent = "";
      try { D = await DT.api("mot_frota_doc", Object.assign({senha: senha(), placa: p, antigo}, extra)); guarda(); grade(); history.back(); }
      catch(x){ $("#mdErr").textContent = x.message || "Não salvou. Confira a internet."; bt.disabled = false; bt.textContent = t; }
    };
    $("#mnDoc").addEventListener("submit", ev => { ev.preventDefault();
      const nome = $("#mdNome").value.trim(); if (!nome){ $("#mdErr").textContent = "Coloque o nome do documento."; return; }
      manda({doc: {nome, venc: $("#mdVenc").value, obs: $("#mdObs").value.trim(), foto}}, ev.target.querySelector("button[type=submit]")); });
    if ($("#mdApaga")) $("#mdApaga").onclick = ev => { if (confirm(`Tirar "${antigo}" desta van?`)) manda({apagar: true}, ev.currentTarget); };
  }

  /* ---------- tela: adicionar van (comprou outra) ---------- */
  function abreNovaVan(){
    vanAberta = "";
    tela(`<div class="mn-topo"><span></span><button type="button" class="mn-x" data-fecha aria-label="Fechar">✕</button></div>
      <div class="mn-ithead"><span class="ic">🚐</span><div><h2>Adicionar van</h2><small>Coloque a placa da van nova. Ela entra na lista com o checklist de manutenção e os documentos.</small></div></div>
      <form class="mn-form" id="mnNova">
        <div class="campo"><label for="nvPlaca">Placa</label><input id="nvPlaca" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="ABC1D23" required style="text-transform:uppercase;font-weight:800;letter-spacing:1px"></div>
        <div class="campo"><span style="font-weight:600;font-size:14px">Tipo</span>
          <div class="mn-tipo"><label><input type="radio" name="nvTipo" value="escolar" checked><span>🏫 Escolar</span></label><label><input type="radio" name="nvTipo" value="fretamento"><span>🏢 Fretamento</span></label></div></div>
        <div class="mn-prev" id="nvPrev">${vanSVG("ABC1D23", "", "escolar")}</div>
        <p class="msg-err" id="nvErr" role="alert"></p>
        <button class="btn" type="submit">✔ Adicionar</button>
      </form>`);
    const prev = () => { const p = $("#nvPlaca").value.toUpperCase().replace(/[^A-Z0-9]/g, "") || "ABC1D23", tp = (document.querySelector('input[name="nvTipo"]:checked') || {}).value; $("#nvPrev").innerHTML = vanSVG(p, "", tp); };
    $("#mnNova").addEventListener("input", prev); $("#mnNova").addEventListener("change", prev);
    $("#mnNova").addEventListener("submit", async ev => {
      ev.preventDefault();
      const p = $("#nvPlaca").value.toUpperCase().replace(/[^A-Z0-9]/g, ""), err = $("#nvErr");
      if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)){ err.textContent = "Placa inválida. Ex.: ABC1D23 ou ABC1234."; return; }
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Salvando…"; err.textContent = "";
      try { D = await DT.api("mot_van_add", {senha: senha(), placa: p, tipo: document.querySelector('input[name="nvTipo"]:checked').value}); guarda(); grade(); history.back(); }
      catch(x){ err.textContent = x.message || "Não salvou. Confira a internet."; b.disabled = false; b.textContent = "✔ Adicionar"; }
    });
  }

  /* ---------- janela (tela cheia) com o botão voltar do celular ---------- */
  let pilha = 0;
  function tela(html, empilha){
    const w = $("#mnTela"); w.innerHTML = `<div class="mn-folha">${html}</div>`; w.hidden = false; document.body.style.overflow = "hidden";
    if (empilha !== false){ try { history.pushState({mn: ++pilha}, ""); } catch(x){} }
    w.scrollTop = 0;
  }
  function fecha(){ $("#mnTela").hidden = true; $("#mnTela").innerHTML = ""; document.body.style.overflow = ""; vanAberta = itemAberto = ""; }
  window.addEventListener("popstate", ev => {
    if ($("#mnTela").hidden) return;
    const n = ev.state && ev.state.mn;
    if (n && vanAberta){ pilha = n; abreVan(vanAberta, false); } else { pilha = 0; fecha(); }
  });
  document.addEventListener("click", async ev => {
    const t = ev.target;
    const tile = t.closest(".mn-tile[data-p]"); if (tile && D){ abreVan(tile.dataset.p); return; }
    const tira = t.closest("[data-tira]");
    if (tira && D){
      const p = tira.dataset.tira;
      if (!confirm(`Tem certeza que quer tirar a van ${placaFmt(p)}?\n\nO histórico de manutenção fica guardado e volta se ela for adicionada de novo.`)) return;
      tira.disabled = true;
      try { D = await DT.api("mot_van_del", {senha: senha(), placa: p}); guarda(); grade(); } catch(x){ alert(x.message || "Não consegui tirar. Confira a internet."); tira.disabled = false; }
      return;
    }
    if (t.closest("[data-addvan]") && D){ abreNovaVan(); return; }
    const al = t.closest("[data-al]"); if (al && D){ abreVan(al.dataset.al); al.dataset.ir === "doc" ? abreDoc(al.dataset.k) : abreItem(al.dataset.k); return; }
    if (!t.closest("#mnTela")) return;
    if (t.closest("[data-fecha]")){ const n = pilha; pilha = 0; if (n) history.go(-n); else fecha(); return; }
    if (t.closest("[data-volta]")){ history.back(); return; }
    const it = t.closest("[data-item]"); if (it){ abreItem(it.dataset.item); return; }
    const dc = t.closest("button[data-doc]"); if (dc){ abreDoc(dc.dataset.doc); return; }
    if (t.closest("[data-novo]")){ abreItem(""); return; }
    const del = t.closest("[data-del]");
    if (del){
      if (!confirm("Apagar este lançamento? (só dá pra apagar o que foi lançado nos últimos 3 dias)")) return;
      del.disabled = true;
      try { D = await DT.api("mot_manut_del", {senha: senha(), id: del.dataset.del}); guarda(); grade(); abreItem(itemAberto, false); }
      catch(x){ alert(x.message || "Não apagou. Confira a internet."); del.disabled = false; }
    }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !$("#mnTela").hidden) $("#mnTela [data-fecha]")?.click(); });

  const guarda = () => ls.set("dt-mot-manut", JSON.stringify(D));
  window.Manut = {
    async carregar(){
      try { D = D || JSON.parse(ls.get("dt-mot-manut") || "null"); } catch(x){}
      grade();
      try { D = await DT.api("mot_manut", {senha: senha()}); guarda(); grade(); } catch(x){ if (!D) $("#mnVans").innerHTML = `<p class="dica" style="margin:0">Não consegui carregar as vans. Confira a internet.</p>`; }
    },
    limpar(){ D = null; ls.set("dt-mot-manut", null); grade(); }
  };
})();
