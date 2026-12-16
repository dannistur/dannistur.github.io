/* Danni's Tur · Assistente do WhatsApp (Área Danni's).
   Aqui a Danni's escreve o que o assistente responde: boas-vindas, as respostas por assunto e o que dizer quando não souber.
   As mesmas respostas servem pro robô de menu (1, 2, 3…) e pro robô com IA (vira a "base de conhecimento" dele).
   Tem um simulador pra testar a conversa antes de ligar no WhatsApp. */
(function(){
  "use strict";
  const $ = s => document.querySelector(s);
  const {api, esc} = DT;
  const PADRAO = {
    boas: "Olá! 👋 Aqui é o assistente da *Danni's Tur*, levando gerações em Sumaré 🚐💜\nVocê procura *transporte escolar* ou uma *viagem / fretamento*?",
    nao: "Não entendi direitinho 😅 Você procura *transporte escolar* ou uma *viagem*? Se preferir, escreva *atendente* que alguém da Danni's te responde.",
    regras: "",
    topicos: [
      {t: "Viagens e fretamento", r: "🚌 A Danni's faz viagens, excursões e transporte pra eventos.\nPra montar o orçamento a gente precisa saber: de onde sai, pra onde vai, o dia, o horário de ida e de volta e quantas pessoas vão."},
      {t: "Preciso de van escolar", r: "🏫 Que bom! Me conta qual é a escola, o endereço (rua e bairro), o período (manhã, tarde ou integral) e a idade da criança. A equipe vê a rota e te passa o valor certinho."},
      {t: "Valores", r: "💰 O valor depende da escola, do bairro e do período, por isso quem passa é a equipe da Danni's.\nO contrato é anual (fevereiro a janeiro). À vista tem *5% de desconto* pra quem fecha em dezembro, janeiro ou fevereiro; parcelado é o valor cheio, em quantas vezes você escolher."},
      {t: "Renovar ou fazer o contrato", r: "📝 O contrato agora é *todo online*!\nÉ só entrar no link, preencher os dados do aluno e aceitar pelo celular:\n{link}\n\nDepois a gente te manda a via assinada aqui no WhatsApp ✅"},
      {t: "Pagamento e Pix", r: "💳 As parcelas vencem *do dia 1 ao dia 10* de cada mês.\n{pix}\n\nDepois de pagar, manda o comprovante aqui, por favor 🙏"},
      {t: "Por que pago dezembro e janeiro?", r: "📅 O transporte escolar tem *valor anual*, de fevereiro a janeiro. Pra facilitar, ele é dividido em parcelas mensais, mas não é cobrado por dia de uso.\nPor isso férias, faltas e atestado não diminuem as parcelas: está tudo no contrato que você assinou."},
      {t: "Meu filho não vai hoje", r: "👍 Sem problema! Avise o *tio ou a tia da van* pelo WhatsApp, de preferência antes do horário, pra van não passar à toa."},
      {t: "Falar com a Danni's", r: "📞 Já avisei a equipe! Alguém da Danni's te responde aqui assim que puder."}
    ]
  };
  let dados = null, salvo = "";

  const card = document.createElement("details");
  card.className = "card cine-adm as-c"; card.id = "assist";
  card.innerHTML = `
    <summary><h3>🤖 Assistente do WhatsApp</h3><span id="asResumo">carregando…</span></summary>
    <p class="dica" style="margin:0">Escreva aqui o que o assistente sabe e responde. Ele usa <b>IA</b>: entende o que a pessoa escreve, responde com base nesses textos e, numa viagem, vai perguntando saída, destino, dia, horários e quantas pessoas. Quando junta tudo, ele te avisa no WhatsApp pra você mandar o orçamento.
      Use <code>*texto*</code> pra negrito. Atalhos: <code>{pix}</code> = chave Pix, <code>{link}</code> = link do contrato. <b>Ele nunca passa valor</b>: junta os dados e te avisa pra você responder o preço.</p>
    <div class="as-grid">
      <div class="as-ed">
        <label class="as-l">👋 Mensagem de boas-vindas<textarea id="asBoas" rows="3" maxlength="600"></textarea></label>
        <div class="as-tops" id="asTops"></div>
        <button type="button" class="btn btn-sec" id="asNovo" style="justify-self:start">+ Nova resposta</button>
        <label class="as-l">🤷 Quando não entender<textarea id="asNao" rows="2" maxlength="400"></textarea></label>
        <label class="as-l">🧠 Recados pro assistente <span style="font-weight:400;font-size:13px;color:var(--tinta-2)">(regras que ele deve seguir, ex.: "não fazemos viagem pra fora de SP", "vans de 15 lugares")</span><textarea id="asRegras" rows="3" maxlength="3000"></textarea></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn" id="asSalvar">Salvar respostas</button><button type="button" class="btn btn-link" id="asPadrao">Voltar ao texto sugerido</button></div>
        <p class="ok-msg" id="asMsg" role="status"></p>
        <div class="as-lig" id="asLig"></div>
      </div>
      <div class="as-sim">
        <div class="as-tel"><div class="as-topo"><span>🚐</span><div><b>Danni's Tur</b><small id="asModo">assistente com IA · teste</small></div><button type="button" id="asLimpa" title="Recomeçar a conversa">↺</button></div>
          <div class="as-chat" id="asChat"></div>
          <form class="as-env" id="asEnv"><input id="asIn" placeholder="Escreva como se fosse um pai…" autocomplete="off"><button aria-label="Enviar">➤</button></form></div>
        <p class="dica" style="margin:0;font-size:13px">Teste como se fosse um cliente: "quanto fica uma viagem pra São Paulo?", "preciso de van pra Educativa". Usa o que está escrito aqui, mesmo sem salvar. Os avisos que iriam pro seu WhatsApp aparecem em amarelo.</p>
      </div>
    </div>`;
  (document.querySelector("#frota") || $("#mensal") || $("#placar")).after(card);

  const css = document.createElement("style");
  css.textContent = `
    .as-c{border:2px solid #b9e3c6}
    .as-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);gap:16px;align-items:start}
    @media (max-width:820px){ .as-grid{grid-template-columns:1fr} }
    .as-ed{display:grid;gap:12px}
    .as-l{display:grid;gap:6px;font-weight:700;font-size:15px}
    .as-ed textarea,.as-ed input{font:15px var(--f-corpo);padding:10px 12px;border:2px solid var(--linha);border-radius:12px;width:100%;min-width:0;resize:vertical;background:#fff}
    .as-tops{display:grid;gap:10px}
    .as-top{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:8px;align-items:start;border:2px solid var(--linha);border-radius:16px;padding:10px;background:#fcfbfd}
    .as-n{width:34px;height:34px;border-radius:50%;background:#1fa855;color:#fff;display:grid;place-items:center;font:800 16px var(--f-corpo)}
    .as-top .cx{display:grid;gap:6px}
    .as-top .bt{display:grid;gap:4px}
    .as-top .bt button{width:34px;height:30px;border-radius:8px;border:1.5px solid var(--linha);background:#fff;cursor:pointer;font-size:14px}
    .as-top .bt button.x{color:#b3261e}
    .as-tel{border-radius:26px;overflow:hidden;border:8px solid #1d1f24;background:#efe7dd;display:grid;grid-template-rows:auto 1fr auto;height:560px}
    .as-topo{display:flex;gap:10px;align-items:center;background:#075e54;color:#fff;padding:10px 12px}
    .as-topo>span{width:36px;height:36px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:20px}
    .as-topo b{display:block;font-size:15px}.as-topo small{font-size:12px;opacity:.85}
    .as-topo button{margin-left:auto;border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:16px}
    .as-chat{overflow:auto;padding:12px;display:flex;flex-direction:column;gap:6px}
    .as-b{max-width:86%;padding:8px 11px;border-radius:12px;font-size:14px;line-height:1.38;white-space:pre-wrap;word-wrap:break-word;box-shadow:0 1px 0 rgba(0,0,0,.08)}
    .as-b.bot{background:#fff;align-self:flex-start;border-top-left-radius:3px}
    .as-b.eu{background:#d9fdd3;align-self:flex-end;border-top-right-radius:3px}
    .as-b.av{background:#fff4c2;align-self:center;font-size:12.5px;max-width:95%;text-align:center}
    .as-b.dig{color:#667;font-style:italic}
    .as-lig{display:grid;gap:10px;border:2px dashed #b9e3c6;border-radius:16px;padding:12px 14px;background:#f6fcf8}
    .as-lig h4{margin:0;font-size:16px}.as-lig label{display:grid;gap:4px;font-weight:700;font-size:14px}
    .as-lig .lin{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .as-env{display:flex;gap:6px;padding:8px;background:#f0f0f0}
    .as-env input{flex:1;min-width:0;border:0;border-radius:999px;padding:10px 14px;font:15px var(--f-corpo)}
    .as-env button{width:42px;height:42px;border-radius:50%;border:0;background:#1fa855;color:#fff;font-size:17px;cursor:pointer}`;
  document.head.appendChild(css);

  /* ---------- atalhos {tabela} {pix} {link} ---------- */
  function tabela(){
    const L = [], R = v => v ? `R$ ${DT.brl(v)}` : "";
    DT.ESCOLAS.forEach(e => {
      const p = DT.PRECOS[e.id];
      if (p) L.push(`• *${e.nome}*: ${R(p.iv)} ida e volta · ${p.volta !== p.ida ? `${R(p.ida)} só ida · ${R(p.volta)} só volta` : `${R(p.ida)} só ida ou só volta`}${p.irmaos ? ` · 2 irmãos ${R(p.irmaos)}` : ""}`);
    });
    if (DT.BAIRROS_FAM && DT.BAIRROS_FAM.length) L.push(`• *Faculdade FAM*: ${DT.BAIRROS_FAM.map(g => R(g.preco)).join(" ou ")} ida e volta, conforme o bairro`);
    return L.join("\n");
  }
  const troca = s => String(s || "")
    .replace(/\{tabela\}/g, tabela())
    .replace(/\{pix\}/g, `Pix (CNPJ): *${DT.PIX.chaveVer}*\nEm nome de: ${DT.PIX.titular}`)
    .replace(/\{link\}/g, "https://dannistur.github.io/renovacao.html");
  const negrito = s => esc(s).replace(/\*([^*\n]+)\*/g, "<b>$1</b>");

  /* ---------- editor ---------- */
  function desenha(){
    $("#asBoas").value = dados.boas; $("#asNao").value = dados.nao; $("#asRegras").value = dados.regras || "";
    $("#asTops").innerHTML = dados.topicos.map((x, i) => `<div class="as-top"><span class="as-n">${i + 1}</span>
      <div class="cx"><input data-t="${i}" value="${esc(x.t)}" maxlength="40" placeholder="Título (aparece no menu)" aria-label="Título da resposta ${i + 1}">
        <textarea data-r="${i}" rows="4" maxlength="1500" placeholder="O que o assistente responde" aria-label="Resposta ${i + 1}">${esc(x.r)}</textarea></div>
      <div class="bt"><button type="button" data-up="${i}" aria-label="Subir" ${i ? "" : "disabled"}>↑</button><button type="button" data-dn="${i}" aria-label="Descer" ${i < dados.topicos.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="x" data-x="${i}" aria-label="Tirar">✕</button></div></div>`).join("");
    resumo(); recomeca();
  }
  const le = () => {
    dados.boas = $("#asBoas").value.trim(); dados.nao = $("#asNao").value.trim(); dados.regras = $("#asRegras").value.trim(); dados.tabela = tabela();
    document.querySelectorAll("#asTops [data-t]").forEach(x => { dados.topicos[+x.dataset.t].t = x.value.trim(); });
    document.querySelectorAll("#asTops [data-r]").forEach(x => { dados.topicos[+x.dataset.r].r = x.value.trim(); });
  };
  const resumo = () => { const mud = JSON.stringify(dados) !== salvo; $("#asResumo").textContent = `${dados.topicos.length} resposta${dados.topicos.length === 1 ? "" : "s"}${mud ? " · não salvo" : ""}`; };
  card.addEventListener("input", e => { if (e.target.closest(".as-ed")){ le(); resumo(); } });
  card.addEventListener("click", async e => {
    const t = e.target, b = t.closest("button"); if (!b || !dados) return;
    if (b.dataset.up){ le(); const i = +b.dataset.up; [dados.topicos[i - 1], dados.topicos[i]] = [dados.topicos[i], dados.topicos[i - 1]]; desenha(); return; }
    if (b.dataset.dn){ le(); const i = +b.dataset.dn; [dados.topicos[i + 1], dados.topicos[i]] = [dados.topicos[i], dados.topicos[i + 1]]; desenha(); return; }
    if (b.dataset.x){ le(); const i = +b.dataset.x; if (!confirm(`Tirar a resposta "${dados.topicos[i].t || i + 1}"?`)) return; dados.topicos.splice(i, 1); desenha(); return; }
    if (b.id === "asNovo"){ le(); if (dados.topicos.length >= 15){ $("#asMsg").textContent = "Máximo de 15 respostas."; return; } dados.topicos.push({t: "", r: ""}); desenha(); card.querySelector(`[data-t="${dados.topicos.length - 1}"]`).focus(); return; }
    if (b.id === "asPadrao"){ if (!confirm("Trocar tudo pelo texto sugerido? (o que você escreveu e não salvou se perde)")) return; dados = JSON.parse(JSON.stringify(PADRAO)); desenha(); return; }
    if (b.id === "asLimpa"){ recomeca(); return; }
    if (b.id === "asSalvar"){
      le(); dados.topicos = dados.topicos.filter(x => x.t || x.r);
      if (dados.topicos.some(x => !x.t || !x.r)){ $("#asMsg").textContent = "Toda resposta precisa de título e texto."; return; }
      b.disabled = true; b.textContent = "Salvando…"; $("#asMsg").textContent = "";
      try { const r = await api("admin_assist_salvar", {senha: window.__dtSenha, assist: dados}); dados = r.assist; salvo = JSON.stringify(dados); desenha(); $("#asMsg").textContent = "✅ Respostas salvas."; }
      catch(err){ $("#asMsg").textContent = err.message || "Não consegui salvar. Confira a internet."; }
      b.disabled = false; b.textContent = "Salvar respostas";
    }
  });

  /* ---------- simulador: conversa de verdade com a IA (usa o texto da tela, mesmo sem salvar) ---------- */
  let hist = [];
  const fala = (txt, cls) => { const c = $("#asChat"), d = document.createElement("div"); d.className = "as-b " + cls; d.innerHTML = cls === "eu" ? esc(txt) : cls === "av" ? txt : negrito(cls === "bot" ? troca(txt) : txt); c.appendChild(d); c.scrollTop = c.scrollHeight; return d; };
  function recomeca(){ hist = []; $("#asChat").innerHTML = ""; fala("Escreva uma mensagem como se fosse um cliente 👇", "av"); }
  $("#asEnv").addEventListener("submit", async e => {
    e.preventDefault(); const q = $("#asIn").value.trim(); if (!q || !dados) return; le(); fala(q, "eu"); $("#asIn").value = "";
    hist.push({role: "user", content: q});
    const dig = fala("digitando…", "bot dig");
    try {
      const r = await api("admin_assist_teste", {senha: window.__dtSenha, historico: hist, assist: dados});
      dig.remove(); if (r.texto){ fala(r.texto, "bot"); hist.push({role: "assistant", content: r.texto}); }
      if (r.tag) fala(`📣 Aviso que iria pro seu WhatsApp: <b>${{ORCAMENTO: "orçamento de viagem", ESCOLAR: "interessado no escolar", ATENDENTE: "quer falar com a equipe"}[r.tag]}</b><br>${esc(r.resumo)}`, "av");
    } catch(err){ dig.remove(); hist.pop(); fala("⚠️ " + esc(err.message || "Não consegui testar agora."), "av"); }
  });

  /* ---------- ligar no WhatsApp ---------- */
  let cfg = {};
  function desenhaLig(){
    const pronto = cfg.temChaveIA && cfg.temYcloud;
    $("#asLig").innerHTML = `<h4>📲 Ligar no WhatsApp da Danni's</h4>
      <div class="lin">${cfg.temYcloud ? "✅ YCloud ligado" : "⏳ Falta a chave do YCloud (card do lembrete)"} · ${cfg.temChaveIA ? "✅ Chave da IA salva" : "⏳ Falta a chave da IA"}</div>
      <label>Chave da IA (Anthropic)<input type="password" id="asChave" autocomplete="off" placeholder="${cfg.temChaveIA ? "chave já salva ✓ (cole outra só pra trocar)" : "cole aqui a chave que começa com sk-ant-"}"></label>
      <label>Número de teste (só ele recebe respostas enquanto testa)<input type="tel" id="asTeste" inputmode="tel" value="${esc(cfg.teste || "")}" placeholder="(19) 9…"></label>
      <div class="lin"><b>${cfg.ativo ? (cfg.publico ? "🟢 Ligado pra todo mundo" : "🟡 Ligado só pro número de teste") : "⚪ Desligado"}</b></div>
      <div class="lin">
        <button type="button" class="btn btn-sec" data-cfg="salvar">Salvar chave e número</button>
        ${cfg.ativo ? `<button type="button" class="btn btn-sec" data-cfg="desligar">Desligar</button>` : `<button type="button" class="btn" data-cfg="teste" ${pronto ? "" : "disabled"}>Ligar só pro teste</button>`}
        ${cfg.ativo && !cfg.publico ? `<button type="button" class="btn" data-cfg="todos">Liberar pra todo mundo</button>` : ""}
      </div>
      ${cfg.temYcloud ? `<div class="lin"><button type="button" class="btn btn-link" data-wh="ver">Conferir ligação com o YCloud</button><button type="button" class="btn btn-link" data-wh="criar">Conectar as mensagens que chegam</button></div>` : ""}<p class="ok-msg" id="asLigMsg" role="status"></p>`;
  }
  $("#asLig").addEventListener("click", async e => {
    const w = e.target.closest("[data-wh]");
    if (w){ $("#asLigMsg").textContent = "Conferindo no YCloud…";
      try { const r = await api("admin_assist_webhook", {senha: window.__dtSenha, criar: w.dataset.wh === "criar"});
        $("#asLigMsg").textContent = r.msg || (r.webhooks.length ? r.webhooks.map(x => `${x.certo ? "✅" : "⚠️ endereço antigo"} webhook ${x.status}`).join(" · ") : "Nenhum webhook ligado ainda."); }
      catch(err){ $("#asLigMsg").textContent = err.message || "Não consegui falar com o YCloud."; }
      return; }
    const b = e.target.closest("[data-cfg]"); if (!b) return;
    const d = {}, ch = $("#asChave").value.trim();
    if (ch) d.chaveIA = ch;
    d.teste = $("#asTeste").value.trim();
    if (b.dataset.cfg === "teste"){ d.ativo = true; d.publico = false; }
    if (b.dataset.cfg === "todos"){ if (!confirm("Liberar o assistente pra responder TODO MUNDO que mandar mensagem no WhatsApp da Danni's?")) return; d.ativo = true; d.publico = true; }
    if (b.dataset.cfg === "desligar"){ d.ativo = false; d.publico = false; }
    b.disabled = true;
    try { const r = await api("admin_assist_cfg", {senha: window.__dtSenha, dados: d}); cfg = r.cfg; desenhaLig(); $("#asLigMsg").textContent = "✅ Salvo."; }
    catch(err){ b.disabled = false; $("#asLigMsg").textContent = err.message || "Não consegui salvar."; }
  });

  let carregou = false;
  window.addEventListener("dt-lista", async () => {
    if (carregou) return; carregou = true;
    try { const r = await api("admin_assist", {senha: window.__dtSenha}); cfg = r.cfg || {}; dados = r.assist && r.assist.topicos && r.assist.topicos.length ? r.assist : JSON.parse(JSON.stringify(PADRAO)); salvo = r.assist && r.assist.topicos && r.assist.topicos.length ? JSON.stringify(dados) : ""; }
    catch(e){ dados = JSON.parse(JSON.stringify(PADRAO)); salvo = ""; }
    desenha(); desenhaLig();
  });
})();
