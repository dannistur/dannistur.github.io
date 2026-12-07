/* Danni's Tur · listas de embarque por van.
   Usado em dois lugares:
   - Área Danni's (admin.html): tudo, inclusive a senha da Área dos motoristas e "Puxar do app".
   - Área dos motoristas (motorista.html, com window.DT_EMB_MOTORISTA): só as listas; o motorista pode abrir e editar (pôr/tirar gente).
   Uma foto por motorista: tocou, abre a tela de embarque (verde = falta pegar, vermelho = pegou).
   Listas: 📅 Rota da semana e 🎓 FAM (seg a sex, troca o dia com as setas ou deslizando) e 🎬 Cinema.
   Tudo fica guardado no servidor, na ordem da rota. */
(function(){
  "use strict";
  const $ = s => document.querySelector(s);
  const {api, esc, zapLink} = DT;
  const MOT = window.DT_EMB_MOTORISTA || null;      // na Área dos motoristas: {ancora, carregar(), salvar(req)}
  const VANS = [
    {nome: "Tio Daniel", foto: "img/tio-daniel.jpg", fone: "19997781210"},
    {nome: "Tia Joyce",  foto: "img/tia-joyce.jpg",  fone: "19988761202"},
    {nome: "Tio Luiz",   foto: "img/tio-luiz.jpg",   fone: "19997499380"},
    {nome: "Tia Cintia", foto: "img/tia-cintia.jpg", fone: "19981163312"},
    {nome: "Tio Thiago", foto: "img/tio-thiago.jpg", fone: ""}
  ];
  const DIAS = [["seg","Segunda"],["ter","Terça"],["qua","Quarta"],["qui","Quinta"],["sex","Sexta"]];
  const MODOS = {
    semana: {aba: "📅 Rota da semana", titulo: "Rota da semana", semanal: true,
             dica: "Rota de todo dia, de <b>segunda a sexta</b>. Na tela da lista, as setas ‹ › (ou deslizar o dedo) trocam o dia. Cada dia começa todo verde."},
    fam:    {aba: "🎓 FAM", abaHtml: `<img class="aba-logo" src="img/fam.png" alt="FAM" width="72" height="18">`, titulo: "FAM", semanal: true,
             dica: "Turma da <b>FAM</b>, de segunda a sexta. As setas ‹ › trocam o dia; o <b>Não vai</b> marca quem avisou que não vai."},
    cinema: {aba: "🎬 Cinema", titulo: "Passeio do Cinema · 28/11", semanal: false,
             dica: "Toque na <b>foto do motorista</b> pra abrir a lista do cinema. Verde = falta pegar; pegou, toca e fica <b style=\"color:#d93025\">vermelho</b>."}
  };
  let listas = {semana: {}, fam: {}, cinema: {}, eventos: {}, tokens: {}}, modo = "semana", editando = null, edDia = "seg", rascunho = {}, original = {}, familias = [];
  try { const m = localStorage.getItem("dt-emb-modo"); if (m) modo = m; } catch(e){}
  const novosLocais = {};                                   // listas novas que ainda não têm nenhuma van salva
  const deServidor = r => ({semana: (r && r.semana) || {}, fam: (r && r.fam) || {}, cinema: (r && r.vans) || {}, eventos: Object.assign({}, novosLocais, (r && r.eventos) || {}), tokens: (r && r.tokens) || {}, participa: (r && r.participa) || {}});
  const evId = m => /^ev:/.test(m) ? m.slice(3) : "";
  /* quem participa de cada lista (ex.: FAM só Thiago e Cíntia). Sem escolha = todos os motoristas */
  /* sem escolha salva: a Rota da semana mostra todos; as outras listas mostram só quem tem nomes nela */
  const temNomes = m => { const id = evId(m), o = id ? ((listas.eventos[id] || {}).vans || {}) : (listas[m] || {});
    return VANS.map(v => v.nome).filter(n => { const x = o[n]; return x && ((x.l && x.l.length) || (x.dias && Object.values(x.dias).some(l => l && l.length))); }); };
  const quem = m => { const id = evId(m), nl = id && novosLocais[id], p = (nl && nl.participa) || ((listas.participa || {})[m]);
    if (Array.isArray(p) && p.length) return p;
    if (m === "semana") return null;
    const t = temNomes(m); return t.length ? t : null; };
  const participa = (m, v) => { const p = quem(m); return !p || p.includes(v.nome); };
  const chkVans = (nome, sel) => VANS.map(v => `<label class="emb-chk"><input type="checkbox" name="${nome}" value="${esc(v.nome)}"${sel && sel.includes(v.nome) ? " checked" : ""}><img src="${v.foto}" alt="" loading="lazy">${esc(v.nome.replace(/^Ti[oa] /, ""))}</label>`).join("");
  const marcados = nome => [...document.querySelectorAll(`input[name=${nome}]:checked`)].map(i => i.value);
  const temCinema = () => !carregado || Object.keys(listas.cinema || {}).length > 0;   // apagou o cinema: a aba some
  function info(m){
    if (m === "cinema" && !temCinema()) return null;
    if (MODOS[m]) return MODOS[m];
    const e = listas.eventos[evId(m)];
    if (!e) return null;
    const sem = e.tipo === "semana" || e.tipo === "mes";
    const quando = e.tipo === "semana" ? "Vale <b>toda semana</b>, de segunda a sexta: cada dia tem a sua lista e as marcações zeram no domingo."
      : e.tipo === "mes" ? `Vale <b>só em ${esc(mesNome(e.ate))}</b>, de segunda a sexta. Some sozinha quando o mês acabar.` : "Lista de <b>um dia só</b>: à meia-noite fica todo mundo verde de novo.";
    return {aba: icone(e) + " " + e.nome, titulo: e.nome, semanal: sem, evento: true,
            dica: `Lista <b>${esc(e.nome)}</b>. ${quando} Toque em <b>✏️</b> na van pra montar a lista dela; depois é só tocar na foto pra abrir.`};
  }
  const icone = e => e.tipo === "semana" ? "🔁" : e.tipo === "mes" ? "🗓️" : "📋";
  const MESES_N = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  const mesNome = ym => { const [a, m] = String(ym || "").split("-").map(Number); return m ? MESES_N[m - 1] : "este mês"; };
  const mesAgora = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  let carregado = false;
  const garanteModo = () => { if (carregado && !info(modo)) modo = "semana"; };

  /* ---------- cartão ---------- */
  const card = document.createElement(MOT ? "section" : "details");
  card.className = "card emb-adm" + (MOT ? " emb-mot-pg" : ""); card.id = "embarque"; if (!MOT) card.open = true;
  card.innerHTML = `
    ${MOT ? "" : `<summary><h3>🚐 Lista de embarque</h3><span id="embResumo">carregando…</span></summary>`}
    <div class="emb-abas" role="tablist" id="embAbas"></div>
    <form class="emb-nova" id="embNova" hidden>
      <input type="text" id="embNovaNome" maxlength="60" placeholder="Nome da lista (ex.: Passeio do zoológico 05/12)" autocomplete="off">
      <div class="emb-tipo" role="radiogroup" aria-label="Quando vale">
        <label><input type="radio" name="embTipo" value="dia" checked> 📋 Um dia só</label>
        <label><input type="radio" name="embTipo" value="semana"> 🔁 Toda semana</label>
        <label><input type="radio" name="embTipo" value="mes"> 🗓️ Só este mês</label>
      </div>
      <div class="emb-quem-l"><b>Quem vai participar? Toque pra incluir:</b><div class="emb-chks" id="embNovaQuem"></div></div>
      <button class="btn btn-pri" type="submit">Criar</button><button class="btn btn-link" type="button" id="embNovaX">Cancelar</button>
    </form>
    <p class="dica" id="embDica" style="margin:0"></p>
    <div class="emb-fotos" id="embFotos"></div>
    <button class="btn btn-link emb-quem-bt" type="button" id="embQuemBt">👥 Escolher os motoristas desta lista</button>
    <div class="emb-quem" id="embQuem" hidden>
      <b>Quem participa desta lista?</b>
      <p class="emb-ajuda" style="margin:0">Só os marcados aparecem aqui. Quem você desmarcar some da lista, mas os nomes que já estavam na van dele ficam guardados.</p>
      <div class="emb-chks" id="embQuemL"></div>
      <div class="emb-ed-bts"><button class="btn btn-pri" type="button" id="embQuemOk">Salvar</button><button class="btn btn-link" type="button" id="embQuemX">Cancelar</button></div>
      <p class="msg-err" id="embQuemErr" role="alert"></p>
    </div>
    <div class="emb-ed" id="embEd" hidden>
      <h4 id="embEdTit">Lista</h4>
      <div class="emb-dias" id="embDias"></div>
      <div class="emb-imp" id="embImp" hidden></div>
      <label for="embTxt" class="emb-ajuda">Um nome por linha, <b>na ordem da rota</b>. Depois do traço vai a referência (escola, endereço, irmãos…). Telefone no fim é opcional.<br><i>Ex.: Adriel - na vó, perto da Silvana</i><br>Pra <b>tirar</b> alguém, apague a linha. Pra <b>pôr</b>, escreva numa linha nova.</label>
      <textarea id="embTxt" rows="12" spellcheck="false"></textarea>
      <div class="emb-ed-bts">
        <button class="btn btn-pri" type="button" id="embSalvar">Salvar lista</button>
        <button class="btn btn-sec" type="button" id="embCopia">📋 Copiar este dia pra semana toda</button>
        ${MOT ? "" : `<button class="btn btn-sec" type="button" id="embPuxar">Puxar do app</button>`}
        <button class="btn btn-link" type="button" id="embFechar">Fechar</button>
      </div>
      <p class="msg-err" id="embErr" role="alert"></p>
    </div>
    <p class="ok-msg" id="embOk" role="status"></p>
    <button class="btn btn-link emb-apaga" type="button" id="embApaga" hidden>🗑️ Apagar esta lista (não uso mais)</button>
    ${MOT ? "" : `<div class="emb-mot">
      <b>🔑 Área dos motoristas</b>
      <p class="emb-ajuda" style="margin:0">Daniel, Joyce, Luiz e Cíntia entram em <a href="motorista.html" target="_blank" rel="noopener">⋮ › Área dos motoristas</a> com uma senha só deles. Lá eles veem e editam <b>só as listas</b>, nada do resto da Área Danni's. Entram uma vez e ficam conectados. Trocar a senha desconecta todo mundo.</p>
      <p class="emb-ajuda" id="motStatus" style="margin:0;font-weight:700"></p>
      <div class="emb-mot-linha"><input type="text" id="motSenha" placeholder="Nova senha dos motoristas" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn btn-sec" type="button" id="motSalvar">Salvar senha</button></div>
      <p class="msg-err" id="motErr" role="alert"></p>
    </div>`}`;
  if (MOT) MOT.ancora.appendChild(card); else ($("#aniv") || $("#placar")).after(card);

  const css = document.createElement("style");
  css.textContent = `
    .emb-adm{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;border:2px solid #9fd6b4;min-width:0;max-width:100%}
    .emb-mot-pg{border:0;box-shadow:none;background:transparent;padding:0}
    .emb-adm summary{display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;list-style:none}
    .emb-adm summary::-webkit-details-marker{display:none}
    .emb-adm summary h3{font-size:19px;margin:0}
    .emb-adm summary span{font-size:13.5px;color:var(--tinta-2);font-weight:700;text-align:right}
    .emb-abas{display:flex;min-width:0;max-width:100%;gap:4px;background:#f3e8f3;border-radius:14px;padding:4px;overflow-x:auto;scrollbar-width:none}
    .emb-abas::-webkit-scrollbar{display:none}
    .emb-abas button{flex:none;font:800 14px/1.15 var(--f-corpo);border:0;border-radius:11px;padding:10px 12px;background:transparent;color:var(--roxo);cursor:pointer;white-space:nowrap}
    .emb-abas .nova{border:1.5px dashed var(--roxo);background:#fff}
    .emb-nova{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .aba-logo{display:block;height:18px;width:auto}
    [aria-selected=true] .aba-logo{background:#fff;border-radius:6px;padding:2px 4px;box-sizing:content-box;margin:-2px -4px}
    .emb-tipo{flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap}
    .emb-quem-l{flex-basis:100%;display:grid;gap:6px;font-size:14px}
    .emb-chks{display:flex;gap:6px;flex-wrap:wrap}
    .emb-adm .emb-chk{flex:none;width:auto;display:flex;align-items:center;justify-content:flex-start;gap:6px;font:800 14px var(--f-corpo);border:1.5px solid var(--linha);border-radius:999px;padding:4px 12px 4px 6px;margin:0;background:#fff;cursor:pointer}
    .emb-adm .emb-chk img{flex:none;width:30px;height:30px;border-radius:50%;object-fit:cover}
    .emb-adm .emb-chk input{flex:none;appearance:auto;-webkit-appearance:checkbox;width:20px;height:20px;min-width:0;padding:0;border:0;box-shadow:none;accent-color:#1fa855;margin:0}
    .emb-chk:has(input:not(:checked)){opacity:.5}
    .emb-quem{display:grid;gap:8px;background:#fff;border:2px solid #9fd6b4;border-radius:16px;padding:12px 14px}
    .emb-quem[hidden],.emb-quem-bt[hidden]{display:none}
    .emb-quem-bt{justify-self:start}
    .emb-tipo label{display:flex;align-items:center;gap:6px;font:700 14px var(--f-corpo);border:1.5px solid var(--linha);border-radius:999px;padding:7px 12px;cursor:pointer;background:#fff}
    .emb-tipo label:has(input:checked){border-color:var(--roxo);background:var(--roxo-claro);color:var(--roxo)}
    .emb-tipo input{accent-color:var(--roxo);margin:0}
    .emb-nova[hidden]{display:none}
    .emb-nova input{flex:1;min-width:200px;font:16px var(--f-corpo);padding:10px 12px;border:1.5px solid var(--roxo);border-radius:12px}
    .emb-apaga{justify-self:start;color:#b3261e}
    .emb-apaga[hidden]{display:none}
    .emb-apaga.armado{text-decoration:none;background:#d93025;color:#fff;border-radius:999px;padding:10px 14px;font-weight:800;white-space:normal;text-align:left}
    .emb-abas button[aria-selected="true"]{background:#fff;color:var(--roxo);box-shadow:0 2px 0 rgba(0,0,0,.08)}
    .emb-fotos{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
    @media (max-width:520px){.emb-fotos{grid-template-columns:repeat(3,minmax(0,1fr))}}
    .emb-mot-pg .emb-fotos{gap:18px 12px}
    .emb-tio{display:grid;justify-items:center;gap:6px;text-align:center;min-width:0}
    .emb-foto{position:relative;display:block;width:min(100%,104px);aspect-ratio:1;border-radius:50%;padding:4px;background:#1fa855;box-shadow:0 5px 0 #137a3c;text-decoration:none}
    .emb-mot-pg .emb-foto{width:min(100%,140px)}
    .emb-fw{position:relative;display:block;width:min(100%,104px)}
    .emb-mot-pg .emb-fw{width:min(100%,140px)}
    .emb-adm .emb-fw .emb-foto{width:100%}
    .emb-x{position:absolute;left:-4px;top:-2px;width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:#d93025;color:#fff;font:900 14px/1 var(--f-corpo);padding:0;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);z-index:1}
    .emb-mot-pg .emb-x{width:34px;height:34px;font-size:16px}
    .emb-foto.vazio{background:#c9bcc9;box-shadow:0 5px 0 #a597a5}
    .emb-foto img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;background:#fff}
    .emb-foto:active{transform:translateY(3px);box-shadow:0 2px 0 #137a3c}
    .emb-n{position:absolute;right:-4px;bottom:-2px;min-width:30px;height:30px;padding:0 7px;border-radius:999px;background:#fff;color:#137a3c;border:2px solid #1fa855;font:800 14px/26px var(--f-display);text-align:center}
    .emb-foto.vazio .emb-n{color:#7a6a7a;border-color:#c9bcc9}
    .emb-tio b{font-size:14px;line-height:1.15}
    .emb-mot-pg .emb-tio b{font:800 18px/1.1 var(--f-display)}
    .emb-mini{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}
    .emb-mini a,.emb-mini button{font:700 12px var(--f-corpo);border-radius:999px;padding:5px 9px;border:1.5px solid var(--linha);background:#fff;color:var(--tinta);text-decoration:none;cursor:pointer;white-space:nowrap}
    .emb-mot-pg .emb-mini button{font-size:14px;padding:7px 12px}
    .emb-mini a{background:#1fa855;border-color:#1fa855;color:#fff}
    .emb-ed{display:grid;gap:8px;border-top:1px dashed var(--linha);padding-top:12px}
    .emb-mot-pg .emb-ed{background:#fff;border:1px solid var(--linha);border-radius:18px;padding:14px}
    .emb-ed h4{margin:0;font-size:16px}
    .emb-dias{display:flex;gap:6px;flex-wrap:wrap}
    .emb-dias[hidden]{display:none}
    .emb-dias button{font:800 13px var(--f-corpo);border-radius:999px;padding:7px 12px;border:1.5px solid var(--roxo);background:#fff;color:var(--roxo);cursor:pointer}
    .emb-dias button[aria-pressed="true"]{background:var(--roxo);color:#fff}
    .emb-dias small{font-weight:700;opacity:.75}
    .emb-imp{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font:700 13px var(--f-corpo);color:var(--tinta-2)}
    .emb-imp[hidden]{display:none}
    .emb-imp button{font:800 13px var(--f-corpo);border-radius:999px;padding:7px 12px;border:1.5px solid #1fa855;background:#e9f8ef;color:#137a3c;cursor:pointer}
    .emb-ajuda{font-size:13px;color:var(--tinta-2);line-height:1.4}
    .emb-ed textarea{width:100%;font:16px/1.5 var(--f-corpo);padding:10px 12px;border:1.5px solid var(--linha);border-radius:12px;resize:vertical}
    .emb-ed-bts{display:flex;gap:8px;flex-wrap:wrap}
    .emb-ed-bts [hidden]{display:none}
    .emb-mot{display:grid;gap:8px;border-top:1px dashed var(--linha);padding-top:12px}
    .emb-mot-linha{display:flex;gap:8px;flex-wrap:wrap}
    .emb-mot-linha input{flex:1;min-width:160px;font:16px var(--f-corpo);padding:10px 12px;border:1.5px solid var(--linha);border-radius:12px}`;
  document.head.appendChild(css);

  /* ---------- link da tela de embarque (a lista vai dentro do link, depois do #) ---------- */
  const b64 = obj => { const bytes = new TextEncoder().encode(JSON.stringify(obj)); let bin = ""; bytes.forEach(b => bin += String.fromCharCode(b)); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const base = () => new URL("embarque.html", location.href).href;
  const doModo = () => evId(modo) ? ((listas.eventos[evId(modo)] || {}).vans || {}) : (listas[modo] || {});
  const qtd = van => {
    const v = doModo()[van.nome]; if (!v) return 0;
    if (!info(modo).semanal) return (v.l || []).length;
    return new Set(Object.values(v.dias || {}).flat().map(a => a[0] + "|" + a[1])).size;
  };
  function linkDe(van){
    const v = doModo()[van.nome], m = info(modo), suf = MOT ? "&m=1" : "";
    if (!v) return "";
    /* md = qual lista é (pro ✕ da tela de embarque tirar a pessoa da lista de verdade).
       s = código da lista: quem abrir a MESMA lista (ex.: Daniel e Joyce revezando, ou a Danni's cobrindo a Cíntia)
       vê as mesmas marcações (pegou / não vai). A lista de cada van continua separada. */
    const md = evId(modo) ? "ev:" + evId(modo) : modo, s = (listas.tokens || {})[md + "|" + van.nome];
    const com = o => Object.assign(o, {md}, s ? {s} : {});
    if (!m.semanal){
      if (!v.l || !v.l.length) return "";
      return base() + "#d=" + b64(com({t: van.nome, e: m.titulo, l: v.l.map(a => [a[0], a[1] || "", "", a[2] || ""])})) + suf;
    }
    if (!v.dias) return "";
    const k = [], idx = new Map(), d = {};      // cada pessoa uma vez só; cada dia guarda só a posição dela (link mais curto)
    DIAS.forEach(([dia]) => { const l = v.dias[dia]; if (!l || !l.length) return;
      d[dia] = l.map(a => { const ch = a[0] + "|" + (a[1] || "") + "|" + (a[2] || ""); if (!idx.has(ch)){ idx.set(ch, k.length); k.push([a[0], a[1] || "", a[2] || ""]); } return idx.get(ch); }); });
    if (!k.length) return "";
    return base() + "#d=" + b64(com({t: van.nome, e: m.titulo, k, d})) + suf;
  }

  function desenhaAbas(){
    const evs = Object.entries(listas.eventos).sort((a, b) => String(b[1].criado || "~").localeCompare(String(a[1].criado || "~")));
    $("#embAbas").innerHTML = Object.entries(MODOS).filter(([k]) => info(k)).map(([k, m]) => `<button type="button" role="tab" data-m="${k}" aria-selected="${k === modo}">${m.abaHtml || m.aba}</button>`).join("")
      + evs.map(([id, e]) => `<button type="button" role="tab" data-m="ev:${esc(id)}" aria-selected="${"ev:" + id === modo}">${icone(e)} ${esc(e.nome)}</button>`).join("")
      + `<button type="button" class="nova" data-nova="1">+ Nova lista</button>`;
    const sel = $("#embAbas [aria-selected=true]"), A = $("#embAbas");   // rola só a fileira de abas, não a página
    if (sel && (sel.offsetLeft < A.scrollLeft || sel.offsetLeft + sel.offsetWidth > A.scrollLeft + A.clientWidth)) A.scrollLeft = sel.offsetLeft - 8;
  }
  function desenha(){
    garanteModo(); desenhaAbas();
    if (!info(modo)){ $("#embFotos").innerHTML = ""; $("#embDica").textContent = "Carregando…"; return; }   // lista criada antes: espera o servidor
    $("#embApaga").hidden = !(info(modo).evento || modo === "cinema"); desarma();
    $("#embDica").innerHTML = info(modo).dica + (MOT ? " Pra pôr ou tirar alguém, toque em <b>✏️ Editar</b>." : "");
    if (!MOT){
      const vs = VANS.filter(v => participa(modo, v)), tot = vs.reduce((t, v) => t + qtd(v), 0), com = vs.filter(v => qtd(v)).length;
      $("#embResumo").textContent = tot ? `${tot} ${modo === "fam" || evId(modo) ? (tot === 1 ? "pessoa" : "pessoas") : (tot === 1 ? "criança" : "crianças")} · ${com} de ${vs.length} vans` : "nenhuma lista ainda";
    }
    const p = quem(modo); $("#embQuemBt").textContent = p ? `👥 Motoristas desta lista: ${p.map(t => t.replace(/^Ti[oa] /, "")).join(", ")} (trocar)` : "👥 Escolher os motoristas desta lista";
    $("#embFotos").innerHTML = VANS.map((v, i) => {
      if (!participa(modo, v)) return "";
      const n = qtd(v), link = linkDe(v), m = info(modo);
      const msg = `🚐 ${m.titulo} (${v.nome}).\nAbra${m.semanal ? " todo dia: as setas ‹ › trocam o dia" : ""}. Pegou, toque no nome: fica vermelho. Tocou errado? Toque de novo.\n\n${link}`;
      return `<div class="emb-tio">
        <span class="emb-fw"><a class="emb-foto${n ? "" : " vazio"}" data-i="${i}" href="${link || "#"}" aria-label="${n ? `Abrir a lista da van ${esc(v.nome)} (${n})` : `Montar a lista da van ${esc(v.nome)}`}">
          <img src="${v.foto}" alt="" loading="lazy"><span class="emb-n">${n || "+"}</span></a><button type="button" class="emb-x" data-tira="${esc(v.nome)}" aria-label="Tirar ${esc(v.nome)} desta lista">✕</button></span>
        <b>${esc(v.nome)}</b>
        <span class="emb-mini">${link && !MOT ? `<a href="${v.fone ? zapLink(v.fone, msg) : "https://wa.me/?text=" + encodeURIComponent(msg)}" target="_blank" rel="noopener">📲 Mandar</a>` : ""}<button type="button" data-ed="${i}">✏️ ${MOT ? "Editar" : "Lista"}</button></span>
      </div>`;
    }).join("");
  }
  const trocaModo = m => { modo = m; try { localStorage.setItem("dt-emb-modo", modo); } catch(e){} $("#embEd").hidden = true; $("#embQuem").hidden = true; $("#embQuemBt").hidden = false; editando = null; $("#embOk").textContent = ""; desenha(); };
  $("#embAbas").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.nova){ $("#embNova").hidden = false; $("#embNovaNome").value = ""; const t = document.querySelector("input[name=embTipo][value=dia]"); if (t) t.checked = true; $("#embNovaQuem").innerHTML = chkVans("embNovaQ", []); $("#embNovaNome").focus(); return; }
    trocaModo(b.dataset.m);
  });
  $("#embNovaX").onclick = () => { $("#embNova").hidden = true; };
  $("#embNova").addEventListener("submit", e => {
    e.preventDefault();
    const nome = $("#embNovaNome").value.trim().replace(/\s+/g, " ");
    if (!nome){ $("#embNovaNome").focus(); return; }
    const id = Date.now().toString(36);
    const tipo = (document.querySelector("input[name=embTipo]:checked") || {}).value || "dia";
    const q = marcados("embNovaQ"); if (!q.length){ alert("Toque em pelo menos um motorista pra incluir na lista."); return; }
    novosLocais[id] = {nome, tipo, ate: tipo === "mes" ? mesAgora() : undefined, vans: {}, criado: new Date().toISOString(), participa: q}; listas.eventos[id] = novosLocais[id];
    $("#embNova").hidden = true; trocaModo("ev:" + id);
    $("#embOk").textContent = `✅ Lista "${nome}" criada. Agora toque em ✏️ na van pra pôr os nomes e salvar.`;
  });
  const salva = req => MOT ? MOT.salvar(req) : api("admin_embarque_salvar", {senha: window.__dtSenha, ...req});
  /* ✕ na foto: tira o motorista desta lista (pergunta antes). Os nomes da van dele ficam guardados */
  $("#embFotos").addEventListener("click", async e => {
    const x = e.target.closest("[data-tira]"); if (!x) return;
    e.preventDefault();
    const tio = x.dataset.tira, atual = quem(modo) || VANS.map(v => v.nome), resto = atual.filter(t => t !== tio);
    if (!resto.length){ $("#embOk").textContent = `⚠️ ${tio} é o único motorista desta lista. Pra não usar mais a lista, toque em 🗑️ Apagar esta lista.`; return; }
    const nm = (info(modo) || {}).titulo || "esta lista", n = qtd(VANS.find(v => v.nome === tio) || {nome: tio});
    if (!confirm(`Tirar ${tio} da lista "${nm}"?${n ? `\n\nA lista da van ${tio.startsWith("Tia") ? "dela" : "dele"} (${n} ${n === 1 ? "nome" : "nomes"}) fica guardada: se incluir de novo, ela volta.` : ""}`)) return;
    const id = evId(modo);
    if (id && novosLocais[id]){ novosLocais[id].participa = resto; desenha(); $("#embOk").textContent = `✅ ${tio} saiu desta lista.`; return; }
    x.disabled = true;
    try {
      listas = deServidor(await salva({modo: id ? "evento" : modo, md: modo, participa: resto, soParticipa: true}));
      desenha(); $("#embOk").textContent = `✅ ${tio} saiu desta lista. Pra incluir de novo, toque em 👥 Motoristas desta lista.`;
    } catch(err){ x.disabled = false; $("#embOk").textContent = "❌ " + (err.message || "Não consegui tirar agora. Confira a internet e tente de novo."); }
  });
  $("#embQuemBt").onclick = () => { $("#embQuemL").innerHTML = chkVans("embQ", quem(modo) || VANS.map(v => v.nome)); $("#embQuemErr").textContent = ""; $("#embQuem").hidden = false; $("#embQuemBt").hidden = true; };
  $("#embQuemX").onclick = () => { $("#embQuem").hidden = true; $("#embQuemBt").hidden = false; };
  $("#embQuemOk").onclick = async () => {
    const q = marcados("embQ"); if (!q.length){ $("#embQuemErr").textContent = "Marque pelo menos um motorista."; return; }
    const lista = q, id = evId(modo), b = $("#embQuemOk");
    if (id && novosLocais[id]){ novosLocais[id].participa = lista.length ? lista : undefined; $("#embQuem").hidden = true; $("#embQuemBt").hidden = false; desenha(); return; }   // lista nova, ainda só neste celular
    b.disabled = true; b.textContent = "Salvando…"; $("#embQuemErr").textContent = "";
    try {
      listas = deServidor(await salva({modo: id ? "evento" : modo, md: modo, participa: lista, soParticipa: true}));
      $("#embQuem").hidden = true; $("#embQuemBt").hidden = false; desenha();
      $("#embOk").textContent = lista.length < VANS.length ? `✅ Agora só aparecem: ${lista.join(", ")}.` : "✅ Agora aparecem todos os motoristas.";
    } catch(e){ $("#embQuemErr").textContent = e.message || "Não consegui salvar. Confira a internet e tente de novo."; }
    b.disabled = false; b.textContent = "Salvar";
  };
  /* apagar lista que não usa mais (cinema ou lista avulsa) — Área Danni's e Área dos motoristas */
  /* 2 toques: o 1º só pergunta (fica vermelho 6s), o 2º apaga — não depende do confirm() do navegador */
  var armado = null, tArm = 0;
  function desarma(){ clearTimeout(tArm); armado = null; const b = $("#embApaga"); if (!b) return; b.classList.remove("armado"); b.textContent = "🗑️ Apagar esta lista (não uso mais)"; }
  $("#embApaga").onclick = async () => {
    const cine = modo === "cinema", id = evId(modo), e = cine ? {nome: MODOS.cinema.titulo} : listas.eventos[id]; if (!e) return;
    const b = $("#embApaga");
    if (armado !== modo){
      armado = modo; b.classList.add("armado"); b.textContent = `⚠️ Apagar "${e.nome}" de todas as vans? Toque de novo pra confirmar`;
      clearTimeout(tArm); tArm = setTimeout(desarma, 6000); return;
    }
    clearTimeout(tArm); armado = null; b.classList.remove("armado");
    b.disabled = true; b.textContent = "Apagando…"; $("#embOk").textContent = "";
    try {
      if (cine){ for (const tio of Object.keys(listas.cinema)) listas = deServidor(await salva({modo: "cinema", tio, lista: []})); }
      else { delete novosLocais[id]; listas = deServidor(await salva({modo: "evento", evento: {id}, apagarEvento: true})); }
      trocaModo("semana"); $("#embOk").textContent = `🗑️ Lista "${e.nome}" apagada.`;
    } catch(err){ $("#embOk").textContent = "❌ " + (err.message || "Não consegui apagar. Confira a internet e tente de novo."); }
    b.disabled = false; b.textContent = "🗑️ Apagar esta lista (não uso mais)";
  };

  /* ---------- editar ---------- */
  const paraTexto = l => (l || []).map(a => [a[0], a[1]].filter(Boolean).join(" - ") + (a[2] ? " - " + a[2] : "")).join("\n");
  function deTexto(t){
    return String(t || "").split(/\r?\n/).map(s => s.replace(/^\s*\d+\s*[-–.)]\s*/, "").trim()).filter(Boolean).map(s => {
      const p = s.split(/\s+[-–—|]\s+|\s*[|]\s*/).map(x => x.trim()).filter(Boolean);
      let tel = "";
      if (p.length > 1 && /^\+?\(?\d[\d()\s.-]{8,}$/.test(p[p.length - 1])) tel = p.pop().replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
      return [p.shift() || "", p.join(" · "), tel];
    }).filter(a => a[0]);
  }
  const semanal = () => info(modo).semanal;
  function desenhaDias(){
    $("#embDias").hidden = !semanal(); $("#embCopia").hidden = !semanal();
    if (!semanal()) return;
    $("#embDias").innerHTML = DIAS.map(([d, nome]) => { const n = deTexto(rascunho[d]).length;
      return `<button type="button" data-d="${d}" aria-pressed="${d === edDia}">${nome.slice(0, 3).toUpperCase()} <small>${n || "–"}</small></button>`; }).join("");
  }
  function abreEditor(i){
    editando = VANS[i]; rascunho = {};
    edDia = DIAS[Math.min(4, Math.max(0, new Date().getDay() - 1))][0];      // abre no dia de hoje (sábado/domingo: segunda/sexta)
    if (new Date().getDay() === 0) edDia = "seg";
    const v = doModo()[editando.nome] || {};
    if (semanal()) DIAS.forEach(([d]) => rascunho[d] = paraTexto((v.dias || {})[d]));
    original = Object.assign({}, rascunho);
    $("#embEd").hidden = false; $("#embErr").textContent = ""; $("#embOk").textContent = "";
    $("#embEdTit").textContent = `${info(modo).aba} – van ${editando.nome}`;
    $("#embTxt").value = semanal() ? rascunho[edDia] : paraTexto(v.l);
    desenhaDias(); desenhaImp();
    $("#embEd").scrollIntoView({behavior: "smooth", block: "start"}); $("#embTxt").focus({preventScroll: true});
  }
  /* 📥 importar a lista de outro motorista (desta mesma lista: Rota, FAM, Cinema…). Junta sem repetir quem já está. */
  const nomeN = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
  function desenhaImp(){
    const outras = VANS.filter(v => v !== editando && doModo()[v.nome]);
    $("#embImp").hidden = !outras.length;
    $("#embImp").innerHTML = outras.length ? "📥 Importar de:" + outras.map(v => `<button type="button" data-imp="${VANS.indexOf(v)}">${esc(v.nome)}</button>`).join("") : "";
  }
  const junta = (txt, l) => { const tem = new Set(deTexto(txt).map(a => nomeN(a[0]))), novos = l.filter(a => !tem.has(nomeN(a[0])));
    return {txt: [String(txt || "").trim(), paraTexto(novos)].filter(Boolean).join("\n"), n: novos.length}; };
  $("#embImp").addEventListener("click", e => {
    const b = e.target.closest("[data-imp]"); if (!b || !editando) return;
    const de = VANS[+b.dataset.imp], v = doModo()[de.nome] || {}; let n = 0;
    if (semanal()){
      rascunho[edDia] = $("#embTxt").value;
      DIAS.forEach(([d]) => { const j = junta(rascunho[d], (v.dias || {})[d] || []); rascunho[d] = j.txt; n += j.n; });
      $("#embTxt").value = rascunho[edDia] || ""; desenhaDias();
    } else { const j = junta($("#embTxt").value, v.l || []); $("#embTxt").value = j.txt; n = j.n; }
    $("#embErr").textContent = "";
    $("#embOk").textContent = n ? `📥 Veio a lista da van ${de.nome}${semanal() ? " (todos os dias)" : ""}, no fim de cada lista. Quem já estava não repetiu. Confira e toque em Salvar.` : `Todo mundo da van ${de.nome} já está nesta lista.`;
  });
  $("#embTxt").addEventListener("input", () => { if (semanal()){ rascunho[edDia] = $("#embTxt").value; const b = $(`#embDias [data-d="${edDia}"] small`); if (b) b.textContent = deTexto(rascunho[edDia]).length || "–"; } });
  $("#embDias").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (!b) return; rascunho[edDia] = $("#embTxt").value; edDia = b.dataset.d; $("#embTxt").value = rascunho[edDia] || ""; desenhaDias(); });
  $("#embCopia").onclick = () => {
    rascunho[edDia] = $("#embTxt").value; const nome = DIAS.find(d => d[0] === edDia)[1];
    if (!rascunho[edDia].trim()){ $("#embErr").textContent = `A lista de ${nome} está vazia.`; return; }
    if (!confirm(`Copiar a lista de ${nome} pra todos os dias (segunda a sexta)? O que estiver nos outros dias será trocado.`)) return;
    DIAS.forEach(([d]) => rascunho[d] = rascunho[edDia]); desenhaDias(); $("#embErr").textContent = ""; $("#embOk").textContent = "Copiado pra semana toda. Ajuste os dias que forem diferentes e toque em Salvar.";
  };
  $("#embFotos").addEventListener("click", e => {
    const ed = e.target.closest("[data-ed]"); if (ed){ abreEditor(+ed.dataset.ed); return; }
    const f = e.target.closest(".emb-foto");
    if (f && f.getAttribute("href") === "#"){ e.preventDefault(); abreEditor(+f.dataset.i); }
  });
  $("#embFechar").onclick = () => { $("#embEd").hidden = true; editando = null; };
  if (!MOT) $("#embPuxar").onclick = async () => {
    if (!editando) return;
    const b = $("#embPuxar"), txt = b.textContent; b.disabled = true; b.textContent = "Puxando…"; $("#embErr").textContent = "";
    try {
      let l = [];
      if (modo === "cinema"){
        const r = await api("admin_cinema", {senha: window.__dtSenha});
        l = (r.lista || []).filter(c => c.tio === editando.nome && c.status !== "cancelado")
          .map(c => [c.crianca, [c.escola, c.periodo].filter(Boolean).join(" "), String(c.celular || "").replace(/\D/g, "")]);
      } else {
        familias.filter(f => f.status !== "cancelado").forEach(f => (f.alunos || []).forEach((a, i) => {
          if ((f.vans || [])[i] === editando.nome) l.push([a.nome, [a.escola, a.periodo].filter(Boolean).join(" "), String(f.celular || "").replace(/\D/g, "")]);
        }));
      }
      if (!l.length){ $("#embErr").textContent = modo === "cinema" ? `Não tem inscrito no cinema marcado com a van ${editando.nome}.` : `Nenhum aluno do app está separado pra van ${editando.nome} (em "Vans e resultados").`; }
      else if (!$("#embTxt").value.trim() || confirm(`Trocar o que está escrito pelos ${l.length} do app?`)){
        $("#embTxt").value = paraTexto(l); if (semanal()){ rascunho[edDia] = $("#embTxt").value; desenhaDias(); }
      }
    } catch(e){ $("#embErr").textContent = e.message || "Não consegui puxar agora."; }
    b.disabled = false; b.textContent = txt;
  };
  const EMB_V = "21";
  const avisa = (onde, extra) => { try { fetch(DT.API, {method: "POST", body: JSON.stringify(Object.assign({acao: "log_cliente", onde, v: EMB_V, area: MOT ? "mot" : "adm", modo, tio: editando && editando.nome, ua: navigator.userAgent.slice(0, 140)}, extra || {}))}).catch(() => {}); } catch(e){} };
  window.addEventListener("error", e => avisa("erro_js", {msg: String(e.message || "").slice(0, 200), linha: e.lineno}));
  window.addEventListener("unhandledrejection", e => avisa("erro_promessa", {msg: String((e.reason && e.reason.message) || e.reason || "").slice(0, 200)}));
  $("#embSalvar").onclick = async () => {
    avisa("salvar_toque", {editando: !!editando});
    if (!editando){ $("#embErr").textContent = "Abra a lista de novo no ✏️ e tente salvar."; return; }
    try { await salvarLista(); }
    catch(e){ avisa("salvar_erro", {msg: String(e && e.message || e).slice(0, 200)}); $("#embErr").textContent = "❌ Não salvou: " + (e && e.message || e); $("#embSalvar").disabled = false; $("#embSalvar").textContent = "Salvar"; }
  };
  async function salvarLista(){
    const b = $("#embSalvar"), txt = b.textContent;
    let req, n, avisoTroca = [];
    if (!semanal()){ const l = deTexto($("#embTxt").value); n = l.length;
      req = evId(modo) ? {modo: "evento", evento: {id: evId(modo), nome: info(modo).titulo, tipo: (listas.eventos[evId(modo)] || {}).tipo}, tio: editando.nome, lista: l} : {modo, tio: editando.nome, lista: l}; }
    else {
      rascunho[edDia] = $("#embTxt").value;
      const evS = evId(modo) ? listas.eventos[evId(modo)] || {} : null;
      /* trocou o nome (ou a referência) de alguém num dia: troca também nos dias que não foram mexidos */
      const trocas = new Map();
      DIAS.forEach(([d]) => { if (rascunho[d] === original[d]) return;
        const a = deTexto(original[d]), novo = deTexto(rascunho[d]); if (a.length !== novo.length) return;
        a.forEach((x, k) => { const y = novo[k];
          const mesmo = nomeN(x[0]) === nomeN(y[0]);
          const renome = !mesmo && !novo.some(z => nomeN(z[0]) === nomeN(x[0])) && !a.some(z => nomeN(z[0]) === nomeN(y[0]));
          if (renome || (mesmo && x[1] !== y[1])) trocas.set(nomeN(x[0]), {nome: y[0], ref: y[1], refVelha: x[1], de: x[0]}); }); });
      const usadas = new Set();
      if (trocas.size) DIAS.forEach(([d]) => { if (rascunho[d] !== original[d]) return;
        const l = deTexto(rascunho[d]); let m = false;
        l.forEach(x => { const k = nomeN(x[0]), t = trocas.get(k); if (t){ x[0] = t.nome; if (x[1] === t.refVelha) x[1] = t.ref; m = true; usadas.add(k); } });
        if (m) rascunho[d] = paraTexto(l); });
      avisoTroca = [...usadas].map(k => trocas.get(k)).filter(t => nomeN(t.de) !== nomeN(t.nome)).map(t => `${t.de} → ${t.nome}`);
      const dias = {}; DIAS.forEach(([d]) => dias[d] = deTexto(rascunho[d])); n = Object.values(dias).reduce((t, l) => t + l.length, 0);
      req = evS ? {modo: "evento", evento: {id: evId(modo), nome: evS.nome, tipo: evS.tipo, ate: evS.ate}, tio: editando.nome, dias} : {modo, tio: editando.nome, dias}; }
    if (!n && !confirm(`Apagar a lista da van ${editando.nome}?`)) return;
    b.disabled = true; b.textContent = "Salvando…"; $("#embErr").textContent = "";
    try {
      avisa("salvar_envio", {n});
      const nl = evId(modo) && novosLocais[evId(modo)]; if (nl && nl.participa) Object.assign(req, {participa: nl.participa, md: modo});
      const r = await salva(req);
      avisa("salvar_ok", {n});
      if (evId(modo)) delete novosLocais[evId(modo)];
      listas = deServidor(r); desenha();
      $("#embEd").hidden = true;
      $("#embOk").textContent = n ? `✅ Lista da van ${editando.nome} salva${avisoTroca.length ? ` (troquei em todos os dias: ${avisoTroca.join(", ")})` : ""}. Toque na foto pra abrir.` : `Lista da van ${editando.nome} apagada.`;
      editando = null;
    } catch(e){ avisa("salvar_falhou", {msg: String(e && e.message || e).slice(0, 200), codigo: e && e.codigo}); $("#embErr").textContent = e.message || "Não consegui salvar. Confira a internet e tente de novo."; }
    b.disabled = false; b.textContent = txt;
  }

  /* ---------- senha da Área dos motoristas (só na Área Danni's) ---------- */
  const motStatus = tem => { if (!MOT) $("#motStatus").textContent = tem ? "✅ Senha criada. Pra trocar, digite outra e salve." : "⚠️ Ainda sem senha: os motoristas não conseguem entrar. Crie uma abaixo."; };
  if (!MOT) $("#motSalvar").onclick = async () => {
    const nova = $("#motSenha").value.trim(); $("#motErr").textContent = "";
    if (nova.length < 4){ $("#motErr").textContent = "Use pelo menos 4 letras ou números."; return; }
    if (!confirm("Salvar essa senha? Quem estiver conectado na Área dos motoristas vai precisar entrar de novo com ela.")) return;
    const b = $("#motSalvar"); b.disabled = true; b.textContent = "Salvando…";
    try { await api("admin_mot_senha", {senha: window.__dtSenha, nova}); $("#motSenha").value = ""; motStatus(true); $("#embOk").textContent = "✅ Senha dos motoristas salva. Passe pra eles junto com o caminho: ⋮ › Área dos motoristas."; }
    catch(e){ $("#motErr").textContent = e.message || "Não consegui salvar."; }
    b.disabled = false; b.textContent = "Salvar senha";
  };

  /* ---------- carregar ---------- */
  async function carrega(){
    try {
      const r = MOT ? await MOT.carregar() : await api("admin_embarque", {senha: window.__dtSenha});
      listas = deServidor(r); motStatus(!!(r && r.temSenhaMot));
    } catch(e){ if (!MOT) $("#embResumo").textContent = "não consegui carregar"; }
    carregado = true;
    desenha();
    if (!MOT && /^#embarque\b/.test(location.hash)){ card.open = true; setTimeout(() => card.scrollIntoView({behavior: "smooth", block: "start"}), 150); }
  }
  if (MOT){ MOT.mostrar = dados => { listas = deServidor(dados); carregado = true; desenha(); }; MOT.recarregar = carrega; }
  else {
    let jaCarregou = false;
    window.addEventListener("dt-lista", e => { familias = (e.detail && e.detail.familias) || []; if (!jaCarregou){ jaCarregou = true; carrega(); } });
  }
  desenha();
})();
