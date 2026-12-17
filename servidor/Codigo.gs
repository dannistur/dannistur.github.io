/**
 * Danni's Tur · servidor da renovação 2027 (Google Apps Script)
 *
 * Guarda os cadastros numa planilha Google, mostra a cada família só o próprio contrato (CPF do responsável
 * + data de nascimento de um dos alunos),
 * deixa a Danni's Tur colocar valor e liberar o contrato, recebe o contrato assinado e avisa
 * aniversariantes e novidades no WhatsApp do dono (via CallMeBot, grátis, só pro próprio número).
 *
 * Como instalar: veja o arquivo LEIA-ME.md nesta mesma pasta.
 */

const ABA = "Renovações";
const COLS = ["id","token","criado_em","status","responsavel","cpf","rg","celular","fone_casa","outro_fone","email",
              "rua","bairro","cidade","cep","alunos_texto","alunos_json","obs","data_cadastro",
              "inicio_idx","mensalidade","parcelas","total","data_contrato","liberado_em","assinado_em","arquivo_url","observacao_interna","tipo","assinatura","assinatura_info","assinado_dannis_em","aceite_em","aceite_info","aceite_hash","aceite_valores","ajuste_info","vans_json","origem"];
const STATUS = {AGUARDANDO:"aguardando_valor", LIBERADO:"liberado", ASSINADO:"assinado_online", IMPRESSO:"vai_entregar_impresso", RECEBIDO:"recebido", CANCELADO:"cancelado"};
const FUSO = "America/Sao_Paulo";
const SITE = "https://dannistur.github.io/";
const PLANILHA_ID = "1luSn0_AEFnz38Q2SQsFvO0ZpnZv75azj107FUIKeBlQ";   // planilha "Danni's Tur – Renovações 2027"
function planilha_(){ return SpreadsheetApp.openById(PLANILHA_ID); }

/* ===================== entrada ===================== */
function doGet(){ return json_({ok:true, servico:"Danni's Tur 2027"}); }

function doPost(e){
  let req;
  try { req = JSON.parse(e.postData.contents); } catch(err){ return json_({ok:false, erro:"Pedido inválido"}); }
  if (e.parameter && e.parameter.zap){   // webhook do YCloud (mensagem que chegou no WhatsApp): ...exec?zap=<código>
    try { return json_(zapIn_({k: e.parameter.zap, evento: req})); } catch(err){ return json_({ok:false, erro: String(err.message || err)}); }
  }
  try {
    switch (req.acao){
      case "cadastrar":        return json_(cadastrar_(req.dados));
      case "ja_tem":           return json_({ok:true, existe: jaTem_(req.cpf)});
      case "buscar":           return json_(buscar_(req));
      case "ver":              return json_(ver_(req));
      case "aceitar":          return json_(aceitar_(req));
      case "enviar_assinado":  return json_(enviarAssinado_(req));
      case "vou_imprimir":     return json_(vouImprimir_(req));
      case "admin_login":      admin_(req); return json_({ok:true});
      case "admin_lista":      admin_(req); return json_(lista_());
      case "admin_salvar":     admin_(req); return json_(salvar_(req));
      case "admin_status":     admin_(req); return json_(mudaStatus_(req));
      case "admin_excluir":    admin_(req); return json_(excluiContrato_(req));
      case "admin_minha_assinatura": admin_(req); return json_(minhaAssinatura_(req));
      case "admin_assinar_dannis": admin_(req); return json_(assinarDannis_(req));
      case "cinema_inscrever": return json_(cineInscrever_(req.dados));
      case "cinema_vagas":     return json_(cineVagas_());
      case "admin_cinema":     admin_(req); return json_(cineLista_());
      case "admin_embarque":   admin_(req); return json_(Object.assign({ok:true, temSenhaMot: !!cfg_("mot_senha_hash")}, embTudo_()));
      case "admin_mot_senha":  admin_(req); return json_(motDefineSenha_(req));
      case "mot_listas":       return json_(motListas_(req));
      case "mot_alunos":       motConfere_(req); return json_(motAlunos_());
      case "mot_salvar":       motConfere_(req); return json_(embSalvar_(req));
      case "mot_manut":        motConfere_(req); return json_(manutTudo_());
      case "mot_manut_add":    motConfere_(req); return json_(manutAdd_(req));
      case "mot_manut_del":    motConfere_(req); return json_(manutDel_(req));
      case "mot_van_add":      motConfere_(req); return json_(manutVanAdd_(req));
      case "mot_van_del":      motConfere_(req); return json_(manutVanDel_(req));
      case "mot_frota_doc":    motConfere_(req); return json_(frotaDocMot_(req));
      case "mot_frota_foto":   motConfere_(req); return json_(frotaFoto_(req));
      case "admin_embarque_salvar": admin_(req); return json_(embSalvar_(req));
      case "emb_marcas":       return json_(embMarcas_(req));
      case "log_cliente":      return json_(logCliente_(req));
      case "emb_marcar":       return json_(embMarcar_(req));
      case "convite":          return json_(conviteVer_(req));
      case "admin_mensal":     admin_(req); return json_(mensLista_());
      case "admin_assist":     admin_(req); return json_({ok:true, assist: assistLe_(), cfg: assistCfgPub_()});
      case "admin_assist_cfg": admin_(req); return json_(assistCfgSalva_(req));
      case "admin_assist_webhook": admin_(req); return json_(assistWebhook_(req));
      case "admin_assist_teste": admin_(req); return json_(Object.assign({ok:true}, iaResponde_(histLimpo_(req.historico), req.assist ? assistNorm_(req.assist) : null)));
      case "zap_in":           return json_(zapIn_(req));
      case "admin_assist_salvar": admin_(req); return json_(assistSalva_(req));
      case "admin_frota":      admin_(req); return json_({ok:true, frota: frotaLe_()});
      case "admin_frota_salvar": admin_(req); return json_(frotaSalva_(req));
      case "admin_frota_foto": admin_(req); return json_(frotaFoto_(req));
      case "admin_mensal_marcar": admin_(req); return json_(mensMarca_(req));
      case "admin_convites":   admin_(req); return json_(convLista_());
      case "admin_convite_criar":    admin_(req); return json_(convCriar_(req));
      case "admin_convite_cancelar": admin_(req); return json_(convCancelar_(req));
      case "admin_cinema_pago": admin_(req); return json_(cineMarca_(req, "pago"));
      case "admin_cinema_cancelar": admin_(req); return json_(cineMarca_(req, "cancelado"));
      case "admin_cinema_limite": admin_(req); return json_(cineMudaLimite_(req));
      case "admin_cinema_tio":    admin_(req); return json_(cineMudaTio_(req));
      case "admin_van":        admin_(req); return json_(defineVan_(req));
      case "admin_custos":     admin_(req); return json_(salvaCustos_(req));
      case "preco_combinado":  return json_(precoCombinadoPublico_(req));
      case "admin_criar":      admin_(req); return json_(adminCriar_(req));
      case "admin_editar":     admin_(req); return json_(adminEditar_(req));
      case "admin_precos":     admin_(req); return json_(salvaPrecos_(req));
      case "admin_teste_zap":  admin_(req); return json_({ok:true, enviado: avisaDono_("✅ Teste: os avisos da Danni's Tur estão chegando no seu WhatsApp.")});
      case "admin_lembrete":   admin_(req); return json_(lembPainel_());
      case "admin_lembrete_salvar": admin_(req); return json_(lembSalvar_(req));
      case "admin_lembrete_teste":  admin_(req); return json_(lembTeste_(req));
      case "admin_lembrete_conferir": admin_(req); return json_(lembConferir_());
      default:                 return json_({ok:false, erro:"Ação desconhecida"});
    }
  } catch(err){
    return json_({ok:false, erro: String(err && err.message || err), codigo: err && err.codigo});
  }
}

/* ===================== famílias ===================== */
/* um contrato 2027 por CPF: quem já mandou (ou já tem contrato feito pela Danni's) não preenche de novo */
const MSG_JA_TEM = "Esse CPF já tem contrato 2027 com a Danni's Tur. Pra ver ou aceitar, abra o Meu contrato. Precisa mudar alguma coisa? Fale com a Danni's no WhatsApp.";
function jaTem_(cpf){
  const c = String(cpf || "").replace(/\D/g, ""); if (c.length !== 11) return false;
  const sh = aba_(), n = sh.getLastRow(); if (n < 2) return false;
  const iCpf = COLS.indexOf("cpf"), iSt = COLS.indexOf("status");
  return sh.getRange(2, 1, n - 1, COLS.length).getValues().some(r => String(r[iCpf]).replace(/\D/g, "") === c && r[iSt] !== STATUS.CANCELADO);
}
function cadastrar_(d){
  if (!d || !d.responsavel || !d.cpf || !Array.isArray(d.alunos) || !d.alunos.length) throw erro_("Dados incompletos");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const conv = d.convite ? convValido_(d.convite) : null;  // formulário aberto; se veio por link pessoal, o link vira "usado"
    if (jaTem_(d.cpf)) throw erro_(MSG_JA_TEM, "ja_tem");
    const sh = aba_();
    const id = proximoId_(sh);
    const token = novoCodigo_(sh);
    let ass = String(d.assinatura || "");   // antigo: assinatura com o dedo (hoje a família assina pelo gov.br)
    if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(ass) || ass.length > 49000) ass = "";
    const alunos = d.alunos.slice(0,8).map(a => Object.assign({nome:limpa_(a.nome,80), nasc:limpa_(a.nasc,10), escola:limpa_(a.escola,60), periodo:limpa_(a.periodo,20), trajeto:limpa_(a.trajeto,20)}, a.especial === true ? {especial:true} : {}));   // especial = veio por "Outra escola" (condição especial, sem tabela)
    const linha = {
      id, token, criado_em:agora_(), status:STATUS.AGUARDANDO,
      responsavel:limpa_(d.responsavel,100), cpf:limpa_(d.cpf,14), rg:limpa_(d.rg,20), celular:limpa_(d.celular,20),
      fone_casa:limpa_(d.foneCasa,20), outro_fone:limpa_(d.outroFone,40), email:limpa_(d.email,80),
      rua:limpa_(d.rua,120), bairro:limpa_(d.bairro,60), cidade:limpa_(d.cidade,60), cep:limpa_(d.cep,9),
      alunos_texto: alunos.map(a => `${a.nome} (${fmt_(a.nasc)}) – ${a.escola} – ${a.periodo} – ${a.trajeto}`).join("\n"),
      alunos_json: JSON.stringify(alunos), obs:limpa_(d.obs,500), data_cadastro: hoje_(),
      vans_json: JSON.stringify(d.alunos.slice(0,8).map(a => TIOS.indexOf(String(a.tio || "")) >= 0 ? String(a.tio) : "")),   // tio(a) que a família já sabe; o admin pode trocar
      tipo: (conv ? conv.c.t : d.tipo) === "novo" ? "novo" : "renovacao",
      assinatura: ass, assinado_em: ass ? agora_() : "", assinatura_info: ass ? "Assinado na tela pelo responsável · " + limpa_(d.aparelho, 160) : ""
    };
    // valor combinado no WhatsApp, digitado pela família: contrato já nasce completo e assinado
    const v = d.valores || {}, mens = Number(v.mensalidade), parc = Math.round(Number(v.parcelas)), ini = Math.round(Number(v.ini));
    const temValor = mens >= 50 && mens <= 20000 && parc >= 1 && parc <= 12 && ini > 24000;
    if (temValor){
      Object.assign(linha, {inicio_idx: ini, mensalidade: mens, parcelas: parc, total: Math.round(mens * parc * 100) / 100, data_contrato: hoje_()});
      if (ass) Object.assign(linha, {liberado_em: agora_(), status: STATUS.ASSINADO});   // fluxo antigo
    }
    // aceite eletrônico (cláusula 13): a família leu o contrato completo e tocou em "Aceitar"
    if (temValor && d.aceite === true && !ass){
      Object.assign(linha, registroAceite_(linha, d.aparelho));
    }
    sh.appendRow(COLS.map(c => linha[c] == null ? "" : linha[c]));
    if (conv) convUsa_(conv, id);
    const comb = precoCombinado_(linha.cpf, alunos.map(a => a.nome), linha.responsavel);
    const avisoComb = !comb ? "" : (temValor && Math.abs(Number(linha.mensalidade) - comb.valor) < 0.01
      ? `💲 Preço combinado aplicado (${comb.nome})\n`
      : `⚠️ *Preço combinado de R$ ${brl_(comb.valor)}* (${comb.nome}), mas o contrato saiu com outro valor: ajuste no admin\n`);
    avisaDono_(`${linha.tipo === "novo" ? "🆕 *Contrato novo 2027*" : "🚐 *Nova renovação 2027*"} (nº ${id})\n${linha.responsavel} – ${linha.celular}\n${temValor ? `💰 R$ ${brl_(linha.mensalidade)}/mês × ${linha.parcelas} = R$ ${brl_(linha.total)}\n` : "💰 Sem valor – colocar no admin\n"}${avisoComb}${alunos.some(a => a.especial) ? "⭐ *Condição especial* (escolheu Outra escola)\n" : ""}${alunos.map(a=>`• ${a.nome} – ${a.escola}`).join("\n")}\n${conv ? `🔑 Link enviado pra: ${conv.c.n}\n` : ""}${linha.obs ? `📝 *Observação:* ${linha.obs}\n` : ""}\n${linha.aceite_em ? "✅ A família já aceitou o contrato no app." : "⏳ A família ainda não aceitou o contrato."}\n👉 Conferir o valor e tocar no botão verde pra mandar a via final no WhatsApp:\n${SITE}admin.html#f=${id}`);
    return {ok:true, token, id, aceite: linha.aceite_em ? {em: linha.aceite_em, codigo: codigoIntegridade_(linha.aceite_hash)} : null};
  } finally { lock.releaseLock(); }
}

/* "Meu contrato": a família se identifica com o CPF do responsável + a data de nascimento de um dos alunos.
   Cada família só enxerga o próprio contrato; quem recebe um link encaminhado não abre sem esses dados. */
const MSG_NAO_ACHEI = "Não encontramos contrato com esse CPF e essa data de nascimento. Confira e tente de novo.";
function confere_(o, cpf, nasc){
  const c = String(cpf || "").replace(/\D/g, ""), n = String(nasc || "").slice(0, 10);
  if (c.length !== 11 || !/^\d{4}-\d{2}-\d{2}$/.test(n)) return false;
  if (String(o.cpf || "").replace(/\D/g, "") !== c) return false;
  let alunos = []; try { alunos = JSON.parse(o.alunos_json || "[]"); } catch(e){}
  return alunos.some(a => String(a.nasc || "").slice(0, 10) === n);
}
function tentativas_(chave){   // no máximo 6 erros a cada 15 minutos por CPF/link
  const c = CacheService.getScriptCache(), k = "tent_" + chave, n = Number(c.get(k) || 0);
  if (n >= 6) throw erro_("Muitas tentativas. Espere 15 minutos e tente de novo.", "limite");
  return () => c.put(k, String(n + 1), 900);
}
function buscar_(req){
  const cpf = String(req.cpf || "").replace(/\D/g, "");
  if (cpf.length !== 11) throw erro_("Digite o CPF completo do responsável.", "dados");
  const falhou = tentativas_(cpf);
  const vals = aba_().getDataRange().getValues();
  let achou = null;
  for (let i = 1; i < vals.length; i++){
    const o = obj_(vals[i]);
    if (o.status !== STATUS.CANCELADO && confere_(o, cpf, req.nasc)) achou = o;   // fica com o mais recente
  }
  if (!achou){ falhou(); Utilities.sleep(1000); throw erro_(MSG_NAO_ACHEI, "nao_achou"); }
  return {ok:true, token: achou.token};
}
function verificado_(req){
  const falhou = tentativas_(String(req.token || "").toUpperCase().slice(0, 40));
  const r = porToken_(req.token);
  if (!r || !confere_(r.obj, req.cpf, req.nasc)){ falhou(); throw erro_(MSG_NAO_ACHEI, "nao_achou"); }
  return r;
}

/* ===================== aceite eletrônico ===================== */
/* versão do texto das cláusulas: mude quando o contrato mudar, pra que o código de integridade acompanhe */
const CLAUSULAS_VERSAO = "2027-v2-aceite";
/* "impressão digital" do que a família aceitou: partes, alunos, endereço, vigência e valores. Se algo mudar depois, o código não bate. */
function hashContrato_(o){
  let alunos = []; try { alunos = JSON.parse(o.alunos_json || "[]"); } catch(e){}
  const n2 = v => (Math.round(Number(v || 0) * 100) / 100).toFixed(2), ni = v => String(Math.round(Number(v || 0)));
  const txt = JSON.stringify([CLAUSULAS_VERSAO,
    String(o.responsavel||"").trim(), String(o.cpf||"").replace(/\D/g,""), String(o.rg||"").trim(),
    String(o.rua||"").trim(), String(o.bairro||"").trim(), String(o.cidade||"").trim(), String(o.cep||"").replace(/\D/g,""),
    alunos.map(a => [String(a.nome||"").trim(), String(a.nasc||"").slice(0,10), String(a.escola||"").trim(), String(a.periodo||""), String(a.trajeto||"")]),
    ni(o.inicio_idx), n2(o.mensalidade), ni(o.parcelas), n2(o.total)].concat(comObs_(o) ? [String(o.obs||"").trim()] : []));
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, txt, Utilities.Charset.UTF_8).map(b => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}
/* a observação do cadastro vai no contrato desde a versão 3 do aceite; aceites mais antigos continuam conferindo sem ela */
function comObs_(o){
  if (!String(o.obs||"").trim()) return false;
  if (!o.aceite_em) return true;
  try { return Number(JSON.parse(o.aceite_valores || "{}").v) >= 3; } catch(e){ return false; }
}
function codigoIntegridade_(h){ return String(h || "").slice(0, 16).toUpperCase().replace(/(.{4})(?=.)/g, "$1-"); }
function aceiteOriginal_(o){ return !!(o.aceite_em && o.aceite_hash && o.aceite_hash === hashContrato_(o)); }   // nada mudou desde o aceite
const valoresDe_ = o => ({ini: Math.round(Number(o.inicio_idx||0)), mensalidade: Number(o.mensalidade||0), parcelas: Math.round(Number(o.parcelas||0)), total: Number(o.total||0)});
function registroAceite_(o, aparelho){
  return {aceite_em: agora_(), aceite_hash: hashContrato_(o), aceite_valores: JSON.stringify(Object.assign(valoresDe_(o), {v: 3})), ajuste_info: "",
          aceite_info: "Aceite eletrônico no app · CPF " + String(o.cpf||"") + " · " + limpa_(aparelho, 160)};
}
/* "Meu contrato": a família aceita (ou aceita de novo, se o valor mudou) com um toque */
function aceitar_(req){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = verificado_(req);
    if (r.obj.status === STATUS.CANCELADO) throw erro_("Este contrato está cancelado.");
    if (!(Number(r.obj.mensalidade) > 0)) throw erro_("O contrato ainda está sem valor. A Danni's Tur vai te avisar.");
    if (req.aceite !== true) throw erro_("Marque que leu e aceita o contrato.");
    if (!r.obj.aceite_em){
      const mud = registroAceite_(r.obj, req.aparelho);
      if (r.obj.assinado_dannis_em && r.obj.status === STATUS.LIBERADO) mud.status = STATUS.ASSINADO;   // a Danni's já tinha assinado: contrato completo
      atualiza_(r.linha, mud);
      avisaDono_(`✅ *Contrato aceito no app* (nº ${r.obj.id})\n${r.obj.responsavel}\nAbra a Área Danni's pra mandar a via final no WhatsApp:\n${SITE}admin.html#f=${r.obj.id}`);
    }
    return ver_(req);
  } finally { lock.releaseLock(); }
}

function ver_(req){
  const r = verificado_(req);
  const f = publico_(r.obj);
  const liberado = [STATUS.LIBERADO, STATUS.ASSINADO, STATUS.IMPRESSO, STATUS.RECEBIDO].indexOf(r.obj.status) >= 0;
  if (!liberado){ delete f.valores; }
  if (r.obj.assinado_dannis_em){ f.assinaturaDannis = cfg_("assinatura_dannis"); f.assinadoDannisEm = r.obj.assinado_dannis_em; }
  return {ok:true, familia:f, liberado};
}

function enviarAssinado_(req){
  const r = verificado_(req);
  if (r.obj.status === STATUS.AGUARDANDO) throw erro_("O contrato ainda não foi liberado.");
  if (!req.base64 || String(req.base64).length > 14e6) throw erro_("Arquivo muito grande (máximo 10 MB).");
  const tipo = /^(application\/pdf|image\/(jpeg|png|heic|webp))$/.test(req.tipo) ? req.tipo : "application/pdf";
  const blob = Utilities.newBlob(Utilities.base64Decode(req.base64), tipo, `Contrato 2027 - ${r.obj.id} - ${r.obj.responsavel}${tipo==="application/pdf"?".pdf":""}`);
  const arq = pasta_().createFile(blob);
  atualiza_(r.linha, {status:STATUS.ASSINADO, assinado_em:agora_(), arquivo_url:arq.getUrl()});
  avisaDono_(`✍️ *Contrato assinado pelo gov.br recebido* (nº ${r.obj.id})\n${r.obj.responsavel}\nO PDF assinado está na pasta "Danni's Tur – Contratos assinados" do seu Google Drive e no botão "Ver contrato assinado" da Área Danni's:\n${SITE}admin.html#f=${r.obj.id}`);
  return {ok:true};
}

function vouImprimir_(req){
  const r = verificado_(req);
  if (r.obj.status === STATUS.AGUARDANDO) throw erro_("O contrato ainda não foi liberado.");
  if (r.obj.status === STATUS.LIBERADO){
    atualiza_(r.linha, {status:STATUS.IMPRESSO});
    avisaDono_(`🖨️ ${r.obj.responsavel} (nº ${r.obj.id}) vai imprimir, assinar e entregar o contrato na van.`);
  }
  return {ok:true};
}

/* ===================== administração ===================== */
function admin_(req){
  const senha = PropertiesService.getScriptProperties().getProperty("SENHA_ADMIN");
  if (!senha) throw erro_("Senha do administrador não configurada. Rode a função configurar().");
  if (String(req.senha||"") !== senha){ Utilities.sleep(1200); throw erro_("Senha errada.", "senha"); }
}

/* ===================== preços combinados =====================
   A Danni's cadastra no admin: nome (aluno ou responsável), CPF do responsável (opcional) e a mensalidade combinada.
   Quando a família preenche a renovação/matrícula, o app reconhece e usa esse valor no lugar da tabela. */
function semAcento_(t){ return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
function precos_(){ try { const l = JSON.parse(cfg_("precos_combinados") || "[]"); return Array.isArray(l) ? l : []; } catch(e){ return []; } }
function precoCombinado_(cpf, nomesAlunos, responsavel){
  const c = String(cpf || "").replace(/\D/g, "");
  const nomes = [responsavel].concat(nomesAlunos || []).map(semAcento_).filter(Boolean);
  let achou = null;
  precos_().forEach(p => {
    const pc = String(p.cpf || "").replace(/\D/g, "");
    if (pc.length === 11){ if (pc === c) achou = p; return; }          // com CPF: só vale o CPF
    const t = semAcento_(p.nome).split(" ").filter(w => w.length > 1);
    if (t.length < 2) return;                                            // nome sozinho ("Ana") não serve
    if (nomes.some(n => { const w = " " + n + " "; return t.every(x => w.indexOf(" " + x + " ") >= 0); })) achou = p;
  });
  return achou && Number(achou.valor) > 0 ? {nome: String(achou.nome), valor: Number(achou.valor)} : null;
}
function precoCombinadoPublico_(req){
  const cpf = String(req.cpf || "").replace(/\D/g, "");
  if (cpf.length !== 11) return {ok:true};
  const p = precoCombinado_(cpf, (req.alunos || []).slice(0, 8).map(String), String(req.responsavel || ""));
  return p ? {ok:true, valor: p.valor} : {ok:true};
}
function salvaPrecos_(req){
  const l = (Array.isArray(req.precos) ? req.precos : []).slice(0, 300).map(p => ({
    nome: limpa_(p.nome, 100), cpf: String(p.cpf || "").replace(/\D/g, "").slice(0, 11), valor: Math.round(Number(p.valor) * 100) / 100, obs: limpa_(p.obs, 120)
  })).filter(p => p.nome && p.valor >= 50 && p.valor <= 20000);
  setCfg_("precos_combinados", JSON.stringify(l));
  return {ok:true, precos: l};
}

function lista_(){
  const sh = aba_(), vals = sh.getDataRange().getValues(); vals.shift();
  const familias = vals.filter(l => l[0] !== "").map(l => completo_(obj_(l)));
  let custosVans = {}; try { custosVans = JSON.parse(cfg_("custos_vans") || "{}"); } catch(e){}
  return {ok:true, precosCombinados: precos_(), familias, hoje: hoje_(), assinaturaDannis: cfg_("assinatura_dannis"), custosVans};
}

/* vans: em qual van (tio/tia) cada aluno vai. Fica na coluna vans_json, um item por aluno, na mesma ordem dos alunos */
function defineVan_(req){
  const tio = String(req.tio || ""), idx = Math.round(Number(req.idx));
  if (tio && TIOS.indexOf(tio) < 0) throw erro_("Van inválida.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = porId_(req.id); if (!r) throw erro_("Família não encontrada.");
    let alunos = []; try { alunos = JSON.parse(r.obj.alunos_json || "[]"); } catch(e){}
    if (!(idx >= 0 && idx < alunos.length)) throw erro_("Aluno não encontrado.");
    let vans = []; try { vans = JSON.parse(r.obj.vans_json || "[]"); } catch(e){}
    while (vans.length < alunos.length) vans.push("");
    vans[idx] = tio;
    atualiza_(r.linha, {vans_json: JSON.stringify(vans)});
    return {ok: true, id: req.id, vans};
  } finally { lock.releaseLock(); }
}
/* custos mensais de cada van (salários, encargos, combustível, pedágio, seguro...), vans de empresa (receita = valor da nota)
   e os parâmetros da reserva pra trocar a van. Tudo guardado na aba Config. */
function salvaCustos_(req){
  const c = req.custos || {}, nn = (v, max) => { const n = Math.round(Number(v || 0) * 100) / 100; return n >= 0 && n <= (max || 1e7) ? n : 0; };
  const campos = ["motorista","monitora","encargos","combustivel","pneus","pedagios","seguro","gerais"];
  const empresas = (Array.isArray(c.empresas) ? c.empresas : []).slice(0, 10).map((e, i) => ({
    id: /^e\d{1,8}$/.test(String(e.id || "")) ? String(e.id) : "e" + (i + 1), nome: limpa_(e.nome, 60), nota: nn(e.nota)
  }));
  const chaves = TIOS.concat(empresas.map(e => e.id)), vans = {};
  chaves.forEach(k => { const v = (c.vans || {})[k] || {}; vans[k] = {}; campos.forEach(f => vans[k][f] = nn(v[f])); });
  const r = c.reserva || {};
  const reserva = {preco: nn(r.preco), anos: Math.min(20, Math.max(1, Math.round(Number(r.anos) || 6))), inflacao: nn(r.inflacao, 50),
                   depreciacao: nn(r.depreciacao, 50), rendimento: nn(r.rendimento, 50), incluir: r.incluir !== false};
  const limpo = {vans, empresas, reserva};
  setCfg_("custos_vans", JSON.stringify(limpo));
  return {ok: true, custosVans: limpo};
}

/* assinatura da Danni's Tur: desenhada uma vez no admin e reaproveitada em todos os contratos */
function minhaAssinatura_(req){
  const a = String(req.assinatura || "");
  if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(a) || a.length > 49000) throw erro_("Assinatura inválida. Assine de novo.");
  setCfg_("assinatura_dannis", a);
  return {ok:true};
}

/* botão verde: a Danni's assina o contrato e a família recebe a cópia (WhatsApp pelo celular de quem tocou; e-mail aqui, se tiver) */
function assinarDannis_(req){
  const r = porId_(req.id); if (!r) throw erro_("Cadastro não encontrado.");
  if (!cfg_("assinatura_dannis")) throw erro_("Crie a sua assinatura primeiro (quadro 'Minha assinatura').");
  if (!(Number(r.obj.mensalidade) > 0)) throw erro_("Coloque o valor e salve antes de enviar.");
  if (r.obj.status === STATUS.CANCELADO) throw erro_("Este contrato está cancelado.");
  const aceito = !!r.obj.aceite_em;
  const mud = {assinado_dannis_em: r.obj.assinado_dannis_em || agora_()};
  if (r.obj.status === STATUS.AGUARDANDO || (aceito && r.obj.status === STATUS.LIBERADO)) mud.status = (r.obj.assinatura || aceito) ? STATUS.ASSINADO : STATUS.LIBERADO;
  if (!r.obj.liberado_em) mud.liberado_em = agora_();
  atualiza_(r.linha, mud);
  let email = false;
  if (!aceito && r.obj.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.obj.email)){   // com aceite, a via final vai em PDF pelo WhatsApp
    try {
      const link = `${SITE}contrato`, nome = String(r.obj.responsavel).split(" ")[0];
      MailApp.sendEmail({to: r.obj.email, name: "Danni's Tur", subject: "Seu contrato Danni's Tur 2027 – falta só a sua assinatura",
        body: `Olá, ${nome}!\n\nSeu contrato do transporte escolar 2027 já está assinado pela Danni's Tur. Falta só você assinar pelo gov.br (é grátis):\n${link}\n\nEntre com o seu CPF e a data de nascimento do seu filho(a). Depois: 1) baixe o PDF, 2) assine em assinador.iti.br com a sua conta gov.br, 3) envie o PDF assinado pelo mesmo link.\n\nSeja bem-vindo à família Danni's! 🚐💜`,
        htmlBody: `<p>Olá, ${nome}!</p><p>Seu contrato do transporte escolar 2027 já está assinado pela Danni's Tur. Falta só você assinar pelo <b>gov.br</b> (é grátis).</p><p><a href="${link}">Abrir meu contrato</a> (entre com o seu CPF e a data de nascimento do seu filho(a))</p><ol><li>Baixe o PDF</li><li>Assine em assinador.iti.br com a sua conta gov.br</li><li>Envie o PDF assinado pelo mesmo link</li></ol><p>Seja bem-vindo à família Danni's! 🚐💜</p>`});
      email = true;
    } catch(e){}
  }
  return {ok:true, email, familia: completo_(porId_(req.id).obj)};
}

function salvar_(req){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = porId_(req.id); if (!r) throw erro_("Cadastro não encontrado.");
    const v = req.valores || {};
    const mud = {inicio_idx: v.ini, mensalidade: v.mensalidade, parcelas: v.parcelas, total: v.total, data_contrato: v.dataContrato || hoje_(),
                 observacao_interna: limpa_(v.obsInterna, 500)};
    if (req.liberar){
      if (!(Number(v.mensalidade) > 0) || !(Number(v.parcelas) > 0)) throw erro_("Coloque a mensalidade e o número de parcelas antes de liberar.");
      if (r.obj.status === STATUS.AGUARDANDO) mud.status = r.obj.assinatura ? STATUS.ASSINADO : STATUS.LIBERADO;   // já assinou na tela: libera assinado
      mud.liberado_em = agora_();
    }
    atualiza_(r.linha, mud);
    // ajuste depois do aceite (normalmente o valor): o contrato continua pronto e o ajuste fica registrado no PDF
    const depois = porId_(req.id).obj;
    if (depois.aceite_em){
      let antes = {}; try { antes = JSON.parse(depois.aceite_valores || "{}"); } catch(e){}
      const agoraV = valoresDe_(depois), partes = [];
      if (Number(antes.mensalidade) !== agoraV.mensalidade) partes.push(`mensalidade de R$ ${brl_(antes.mensalidade||0)} para R$ ${brl_(agoraV.mensalidade)}`);
      if (Number(antes.parcelas) !== agoraV.parcelas) partes.push(`parcelas de ${antes.parcelas||0} para ${agoraV.parcelas}`);
      if (Math.round(Number(antes.total||0)*100) !== Math.round(agoraV.total*100)) partes.push(`total de R$ ${brl_(antes.total||0)} para R$ ${brl_(agoraV.total)}`);
      if (Number(antes.ini) !== agoraV.ini) partes.push("início da vigência");
      const atual = String(depois.ajuste_info || ""), desc = partes.join(" · ") || "dados do contrato";
      // mantém a data do ajuste se nada mudou desde o último ajuste; volta a vazio se voltou ao que foi aceito
      const info = aceiteOriginal_(depois) ? "" : (atual.endsWith(desc) ? atual : `Ajustado pela Danni's Tur em ${agora_()} · ${desc}`);
      if (info !== atual) atualiza_(r.linha, {ajuste_info: info});
    }
    return {ok:true, familia: completo_(porId_(req.id).obj)};
  } finally { lock.releaseLock(); }
}

/* ===================== contrato personalizado (feito pela Danni's no admin) ===================== */
function camposFamilia_(d){
  if (!d || String(d.responsavel||"").trim().split(/\s+/).length < 2) throw erro_("Coloque o nome completo do responsável.");
  if (String(d.cpf||"").replace(/\D/g,"").length !== 11) throw erro_("Coloque o CPF do responsável (11 números).");
  if (!Array.isArray(d.alunos) || !d.alunos.length) throw erro_("Coloque pelo menos um aluno.");
  const alunos = d.alunos.slice(0,8).map(a => Object.assign({nome:limpa_(a.nome,80), nasc:limpa_(a.nasc,10), escola:limpa_(a.escola,60), periodo:limpa_(a.periodo,20), trajeto:limpa_(a.trajeto,20) || "Ida e volta"}, a.especial === true ? {especial:true} : {}));
  if (alunos.some(a => !a.nome || !/^\d{4}-\d{2}-\d{2}$/.test(a.nasc))) throw erro_("Cada aluno precisa de nome e data de nascimento (a família entra no contrato com o CPF + a data de nascimento).");
  return {
    responsavel:limpa_(d.responsavel,100), cpf:limpa_(d.cpf,14), rg:limpa_(d.rg,20), celular:limpa_(d.celular,20),
    fone_casa:limpa_(d.foneCasa,20), outro_fone:limpa_(d.outroFone,40), email:limpa_(d.email,80),
    rua:limpa_(d.rua,120), bairro:limpa_(d.bairro,60), cidade:limpa_(d.cidade,60), cep:limpa_(d.cep,9),
    alunos_texto: alunos.map(a => `${a.nome} (${fmt_(a.nasc)}) – ${a.escola} – ${a.periodo} – ${a.trajeto}`).join("\n"),
    alunos_json: JSON.stringify(alunos), obs:limpa_(d.obs,1500), tipo: d.tipo === "novo" ? "novo" : "renovacao"
  };
}
function valoresAdm_(v){
  v = v || {}; const mens = Number(v.mensalidade), parc = Math.round(Number(v.parcelas)), ini = Math.round(Number(v.ini));
  if (!(mens >= 1 && mens <= 50000 && parc >= 1 && parc <= 24 && ini > 24000)) throw erro_("Confira mensalidade, parcelas e início.");
  const tot = Number(v.total) > 0 ? Math.round(Number(v.total) * 100) / 100 : Math.round(mens * parc * 100) / 100;
  return {inicio_idx: ini, mensalidade: mens, parcelas: parc, total: tot, data_contrato: /^\d{4}-\d{2}-\d{2}$/.test(v.dataContrato||"") ? v.dataContrato : hoje_()};
}
function adminCriar_(req){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = aba_();
    const linha = Object.assign({id: proximoId_(sh), token: novoCodigo_(sh), criado_em: agora_(), status: STATUS.AGUARDANDO, data_cadastro: hoje_(), origem: "adm"},
                                camposFamilia_(req.dados), valoresAdm_(req.dados && req.dados.valores));
    sh.appendRow(COLS.map(c => linha[c] == null ? "" : linha[c]));
    return {ok:true, id: linha.id, familia: completo_(porId_(linha.id).obj)};
  } finally { lock.releaseLock(); }
}
/* editar tudo de um contrato: se a família já tinha aceitado e algo mudou, o aceite cai e ela precisa aceitar de novo */
function adminEditar_(req){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = porId_(req.id); if (!r) throw erro_("Cadastro não encontrado.");
    const mud = Object.assign(camposFamilia_(req.dados), valoresAdm_(req.dados && req.dados.valores));
    const antes = r.obj, depois = Object.assign({}, antes, mud);
    let caiu = false;
    if (antes.aceite_em && hashContrato_(depois) !== antes.aceite_hash){
      Object.assign(mud, {aceite_em:"", aceite_hash:"", aceite_valores:"", aceite_info:"", ajuste_info:""});
      if (antes.status === STATUS.ASSINADO && !antes.arquivo_url && !antes.assinatura) mud.status = STATUS.LIBERADO;
      caiu = true;
    }
    atualiza_(r.linha, mud);
    return {ok:true, aceiteCaiu: caiu, familia: completo_(porId_(req.id).obj)};
  } finally { lock.releaseLock(); }
}

/* excluir contrato: a linha sai da lista, mas uma cópia fica guardada na aba "Excluídos" (dá pra recuperar se precisar) */
function excluiContrato_(req){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = porId_(req.id); if (!r) throw erro_("Cadastro não encontrado.");
    const sh = aba_(), linha = sh.getRange(r.linha, 1, 1, sh.getLastColumn()).getValues()[0];
    const ss = planilha_(); let bk = ss.getSheetByName("Excluídos");
    if (!bk){ bk = ss.insertSheet("Excluídos"); bk.appendRow(["excluido_em"].concat(COLS)); }
    bk.appendRow([agora_()].concat(linha));
    sh.deleteRow(r.linha);
  } finally { lock.releaseLock(); }
  return {ok:true};
}
function mudaStatus_(req){
  const r = porId_(req.id); if (!r) throw erro_("Cadastro não encontrado.");
  const ok = Object.keys(STATUS).map(k => STATUS[k]); if (ok.indexOf(req.status) < 0) throw erro_("Status inválido.");
  atualiza_(r.linha, {status:req.status});
  return {ok:true, familia: completo_(porId_(req.id).obj)};
}

/* ===================== aniversários (gatilho diário) ===================== */
/* ===================== frota: vans por placa e vencimento dos documentos ===================== */
function frotaLe_(){ try { const f = JSON.parse(cfg_("frota") || "[]"); return Array.isArray(f) ? f : []; } catch(e){ return []; } }
function frotaSalva_(req){
  const dt = v => /^\d{4}-\d\d-\d\d$/.test(String(v || "")) ? String(v) : "";
  const f = (Array.isArray(req.frota) ? req.frota : []).slice(0, 20).map(v => ({
    id: String(v.id || Utilities.getUuid().slice(0, 8)).replace(/[^a-z0-9-]/gi, "").slice(0, 12),
    placa: limpa_(v.placa, 10).toUpperCase(), modelo: limpa_(v.modelo, 60), ano: limpa_(v.ano, 9),
    tio: TIOS.indexOf(String(v.tio || "")) >= 0 ? String(v.tio) : "", obs: limpa_(v.obs, 300),
    docs: (Array.isArray(v.docs) ? v.docs : []).slice(0, 15).map(d => ({nome: limpa_(d.nome, 60), venc: dt(d.venc), obs: limpa_(d.obs, 120),
      foto: /^https:\/\/drive\.google\.com\/[\w\/?=&.-]+$/.test(String(d.foto || "")) ? String(d.foto) : ""})).filter(d => d.nome)
  })).filter(v => v.placa);
  if (JSON.stringify(f).length > 45000) throw erro_("Muita coisa na frota. Diminua as observações.");
  setCfg_("frota", JSON.stringify(f));
  return {ok:true, frota: f};
}
/* 📷 foto do documento: guarda no Drive (pasta da frota) e lê o texto com o leitor do Google Drive (grátis)
   pra achar a data de vencimento. A pessoa confere antes de salvar */
function frotaFoto_(req){
  if (!req.img && req.texto) { const t = String(req.texto).slice(0, 20000); return Object.assign({ok:true, foto: "", leu: t.trim().length > 10}, leDatas_(t)); }   // texto colado
  const m = String(req.img || "").match(/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+\/=]+)$/);
  if (!m) throw erro_("Arquivo inválido. Mande foto ou PDF.");
  const bytes = Utilities.base64Decode(m[2]); if (bytes.length > 7e6) throw erro_("Arquivo muito grande (máx. 5 MB).");
  const nome = [limpa_(req.placa, 10) || "van", limpa_(req.doc, 60) || "documento", Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd HH'h'mm")].join(" - ") + (m[1] === "application/pdf" ? ".pdf" : ".jpg");
  const blob = Utilities.newBlob(bytes, m[1], nome);
  const arq = pastaFrota_().createFile(blob);
  let texto = ""; try { texto = ocr_(blob); } catch(e){ texto = ""; }
  return Object.assign({ok:true, foto: arq.getUrl(), leu: texto.trim().length > 10}, leDatas_(texto));
}
function pastaFrota_(){
  const nome = "Danni's Tur – Frota (documentos)", it = DriveApp.getFoldersByName(nome);
  return it.hasNext() ? it.next() : DriveApp.createFolder(nome);
}
function ocr_(blob){
  const tok = ScriptApp.getOAuthToken(), bnd = "dtfrota" + Date.now(), H = {Authorization: "Bearer " + tok};
  const meta = {name: "leitura-temporaria-" + Date.now(), mimeType: "application/vnd.google-apps.document"};
  const ini = Utilities.newBlob("--" + bnd + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify(meta) + "\r\n--" + bnd + "\r\nContent-Type: " + blob.getContentType() + "\r\n\r\n").getBytes();
  const fim = Utilities.newBlob("\r\n--" + bnd + "--").getBytes();
  const r = UrlFetchApp.fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=pt",
    {method: "post", contentType: "multipart/related; boundary=" + bnd, payload: ini.concat(blob.getBytes()).concat(fim), headers: H, muteHttpExceptions: true});
  const id = (JSON.parse(r.getContentText() || "{}") || {}).id; if (!id) throw new Error("ocr: " + r.getResponseCode() + " " + r.getContentText().slice(0, 200));
  try { return UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + id + "/export?mimeType=text/plain", {headers: H, muteHttpExceptions: true}).getContentText(); }
  finally { try { DriveApp.getFileById(id).setTrashed(true); } catch(e){} }      // a cópia de texto é só pra ler: vai pra lixeira
}
/* acha as datas no texto e escolhe a mais provável de ser o vencimento (perto de "validade", "vencimento", "vigência", "até"…) */
function leDatas_(texto){
  const t = String(texto || ""), up = t.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), hoje = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd");
  const achadas = [], re = /(\d{2})\s?[\/.\-]\s?(\d{2})\s?[\/.\-]\s?(\d{4})/g; let x;
  while ((x = re.exec(up))){
    const d = +x[1], mm = +x[2], a = +x[3]; if (d < 1 || d > 31 || mm < 1 || mm > 12 || a < 1990 || a > 2045) continue;
    const iso = a + "-" + ("0" + mm).slice(-2) + "-" + ("0" + d).slice(-2), antes = up.slice(Math.max(0, x.index - 45), x.index);
    let p = iso >= hoje ? 3 : -4;
    if (/(VALIDADE|VALIDO ATE|VALIDA ATE|VENCIMENTO|VENC\b|VIGENCIA|EXPIRA|ATE\b|PROXIMA)/.test(antes.slice(-30))) p += 10;
    if (/(EMISSAO|EMITIDO|NASCIMENTO|NASC\b|1A HABILITACAO|HABILITACAO\b|DATA DA VISTORIA|INICIO|EXPEDICAO)/.test(antes.slice(-30))) p -= 8;
    achadas.push({iso, p});
  }
  const unicas = [...new Set(achadas.map(a => a.iso))].sort();
  const melhor = achadas.slice().sort((a, b) => b.p - a.p || (a.iso < b.iso ? 1 : -1))[0];
  const pl = up.replace(/[^A-Z0-9\s:\-]/g, " ").match(/\b([A-Z]{3})\s?-?\s?(\d[A-Z0-9]\d{2})\b/);
  const ex = up.match(/EXERCICIO\D{0,12}(20\d\d)/);
  return {datas: unicas, sugestao: melhor && melhor.p > 0 ? melhor.iso : "", placa: pl ? pl[1] + pl[2] : "", exercicio: ex ? ex[1] : ""};
}
/* avisa no WhatsApp do dono 30, 15, 7 e 1 dia antes de vencer, e no dia (roda junto com o aviso diário de aniversários) */
function avisarFrota_(){
  const hoje = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd"), t0 = new Date(hoje + "T12:00:00").getTime(), L = [];
  frotaLe_().forEach(v => (v.docs || []).forEach(d => {
    if (!d.venc) return; const n = Math.round((new Date(d.venc + "T12:00:00").getTime() - t0) / 864e5);
    if ([30, 15, 7, 1, 0].indexOf(n) >= 0) L.push(`• *${v.placa}*${v.tio ? ` (${v.tio})` : ""}: ${d.nome} ${n === 0 ? "*vence HOJE*" : n === 1 ? "vence *amanhã*" : `vence em ${n} dias`} (${fmt_(d.venc)})`);
  }));
  if (L.length) avisaDono_(`🚐 *Documentos da frota*\n${L.join("\n")}\n\nVer tudo: ${SITE}admin.html#frota`);
}
function avisarAniversariantes(){
  try { avisarFrota_(); } catch(e){}
  const agora = new Date();
  const hoje = Utilities.formatDate(agora, FUSO, "MM-dd");
  const ano = Number(Utilities.formatDate(agora, FUSO, "yyyy"));
  const vals = aba_().getDataRange().getValues(); vals.shift();
  const hojeL = [];
  vals.filter(l => l[0] !== "").map(obj_).forEach(f => {
    if (f.status === STATUS.CANCELADO) return;
    let alunos = [], vans = []; try { alunos = JSON.parse(f.alunos_json || "[]"); vans = JSON.parse(f.vans_json || "[]"); } catch(e){}
    alunos.forEach((a, i) => {
      if (!a.nasc || a.nasc.slice(5,10) !== hoje) return;
      const anos = ano - Number(a.nasc.slice(0,4));
      hojeL.push(`• *${a.nome}* faz ${anos} ${anos===1?"ano":"anos"} – ${a.escola}${vans[i] ? ` – 🚐 ${vans[i]}` : ""}\n   Responsável: ${f.responsavel} ${f.celular}`);
    });
  });
  if (!hojeL.length) return;
  avisaDono_(`🎂 *Aniversariantes de hoje*\n${hojeL.join("\n")}\n\n🎉 Toque aqui pra mandar o cartão de parabéns pra família:\n${SITE}admin.html#aniversarios`);
}

/* ===================== lembrete da mensalidade (todo dia 10, WhatsApp da Danni's via YCloud) =====================
   Vai pelo número Business da Danni's ligado no YCloud (coexistência): a mensagem cai na mesma conversa de sempre.
   Recebe quem tem parcela no mês: contrato liberado/assinado, mês entre o início e a última parcela.
   Usa um modelo aprovado pela Meta (categoria Utilidade) com 2 campos: {{1}} nome do responsável, {{2}} nome do(s) aluno(s). */
const LEMB_STATUS = [STATUS.LIBERADO, STATUS.ASSINADO, STATUS.IMPRESSO, STATUS.RECEBIDO];
const LEMB_COLS = ["quando","mes","responsavel","celular","alunos","ok","status","id","erro","familias"];
const MESES_ = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function lembCfg_(){
  const p = PropertiesService.getScriptProperties();
  return {chave: p.getProperty("YCLOUD_CHAVE") || "", de: p.getProperty("ZAP_EMPRESA") || "+5519997781210",
          modelo: cfg_("lembrete_modelo") || "lembrete_mensalidade", idioma: cfg_("lembrete_idioma") || "pt_BR",
          ativo: cfg_("lembrete_ativo") === "sim", ultimoMes: cfg_("lembrete_ultimo_mes")};
}
function foneE164_(s){ let d = String(s || "").replace(/\D/g, ""); if (d.length === 10 || d.length === 11) d = "55" + d; return (d.length === 12 || d.length === 13) && d.slice(0, 2) === "55" ? "+" + d : ""; }
function primeiroNome_(s){ const p = String(s || "").trim().split(/\s+/)[0] || ""; return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : ""; }
function juntaNomes_(l){ return l.length <= 1 ? (l[0] || "") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1]; }
function mesIdx_(d){ const a = Utilities.formatDate(d || new Date(), FUSO, "yyyy-MM").split("-").map(Number); return a[0] * 12 + (a[1] - 1); }
function nomeMesIdx_(i){ return MESES_[i % 12] + "/" + Math.floor(i / 12); }
/* próximo dia 10 que ainda vai disparar */
function lembProximo_(){
  const hoje = new Date(), dia = Number(Utilities.formatDate(hoje, FUSO, "d")), idx = mesIdx_(hoje);
  const jaFoi = cfg_("lembrete_ultimo_mes") === String(idx);
  return (dia < 10 || (dia === 10 && !jaFoi && Number(Utilities.formatDate(hoje, FUSO, "H")) < 9)) ? idx : idx + 1;
}
function lembDestinos_(idx){
  const vals = aba_().getDataRange().getValues(); vals.shift();
  const por = {}, ordem = [];
  vals.filter(l => l[0] !== "").map(obj_).forEach(f => {
    if (LEMB_STATUS.indexOf(f.status) < 0) return;
    const ini = Math.round(Number(f.inicio_idx || 0)), parc = Math.round(Number(f.parcelas || 0));
    if (!(Number(f.mensalidade) > 0) || !(parc > 0) || !(ini > 24000)) return;
    if (idx < ini || idx >= ini + parc) return;
    let alunos = []; try { alunos = JSON.parse(f.alunos_json || "[]"); } catch(e){}
    const nomes = alunos.map(a => primeiroNome_(a.nome)).filter(Boolean);
    const fone = foneE164_(f.celular), k = fone || ("sem-" + f.id);
    if (por[k]){ por[k].alunos = por[k].alunos.concat(nomes); por[k].familias.push(f.id); return; }
    por[k] = {fone, celular: f.celular, responsavel: f.responsavel, nome: primeiroNome_(f.responsavel), alunos: nomes, familias: [f.id]};
    ordem.push(k);
  });
  return ordem.map(k => { const d = por[k]; d.alunosTxt = juntaNomes_(d.alunos.filter((x, i, a) => a.indexOf(x) === i)) || "seu filho(a)"; return d; });
}
function ycloudEnvia_(c, para, campos){
  const corpo = {from: c.de, to: para, type: "template",
    template: {name: c.modelo, language: {code: c.idioma}, components: [{type: "body", parameters: campos.map(t => ({type: "text", text: String(t).replace(/\s+/g, " ").trim()}))}]}};
  try {
    const r = UrlFetchApp.fetch("https://api.ycloud.com/v2/whatsapp/messages", {method: "post", contentType: "application/json",
      headers: {"X-API-Key": c.chave}, payload: JSON.stringify(corpo), muteHttpExceptions: true});
    let j = {}; try { j = JSON.parse(r.getContentText()); } catch(e){}
    const ok = r.getResponseCode() < 300 && j.status !== "failed";
    const erro = ok ? "" : (j.errorMessage || (j.error && (j.error.message || j.error.whatsappApiError && j.error.whatsappApiError.message)) || r.getContentText().slice(0, 300));
    return {ok, id: j.id || "", status: j.status || String(r.getResponseCode()), erro: String(erro || "")};
  } catch(e){ return {ok: false, id: "", status: "erro", erro: String(e).slice(0, 300)}; }
}
function ycloudStatus_(c, ids){
  if (!ids.length) return {};
  const rs = UrlFetchApp.fetchAll(ids.map(id => ({url: "https://api.ycloud.com/v2/whatsapp/messages/" + encodeURIComponent(id), headers: {"X-API-Key": c.chave}, muteHttpExceptions: true})));
  const out = {};
  rs.forEach((r, i) => { let j = {}; try { j = JSON.parse(r.getContentText()); } catch(e){}
    out[ids[i]] = {status: j.status || ("http " + r.getResponseCode()), erro: j.errorMessage || (j.whatsappApiError && j.whatsappApiError.message) || ""}; });
  return out;
}
function lembAba_(){
  const ss = planilha_(); let sh = ss.getSheetByName("Lembretes");
  if (!sh){ sh = ss.insertSheet("Lembretes"); sh.getRange(1, 1, 1, LEMB_COLS.length).setValues([LEMB_COLS]).setFontWeight("bold").setBackground("#712473").setFontColor("#ffffff"); sh.setFrozenRows(1); }
  return sh;
}
/* gatilho mensal (dia 10, 8h): manda o lembrete pra todo mundo que tem parcela no mês */
function lembreteMensalidade(){
  const c = lembCfg_(); if (!c.ativo || !c.chave) return "Desligado ou sem chave do YCloud.";
  const hoje = new Date(); if (Utilities.formatDate(hoje, FUSO, "d") !== "10") return "Hoje não é dia 10.";
  const idx = mesIdx_(hoje);
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    if (cfg_("lembrete_ultimo_mes") === String(idx)) return "Já foi enviado este mês.";
    setCfg_("lembrete_ultimo_mes", String(idx));
    const ds = lembDestinos_(idx); if (!ds.length) return "Ninguém com parcela neste mês.";
    const sh = lembAba_(), quando = agora_(), linhas = [];
    let ok = 0; const falhas = [];
    ds.forEach(d => {
      const r = d.fone ? ycloudEnvia_(c, d.fone, [d.nome || "tudo bem", d.alunosTxt]) : {ok: false, id: "", status: "sem celular", erro: "Celular inválido no cadastro"};
      if (r.ok) ok++; else falhas.push(`• ${d.responsavel} (${d.celular || "sem celular"}): ${r.erro}`);
      linhas.push([quando, nomeMesIdx_(idx), d.responsavel, d.fone || d.celular, d.alunosTxt, r.ok ? "sim" : "não", r.status, r.id, r.erro, d.familias.join(",")]);
      Utilities.sleep(250);
    });
    sh.getRange(sh.getLastRow() + 1, 1, linhas.length, LEMB_COLS.length).setNumberFormat("@").setValues(linhas);
    avisaDono_(`💬 *Lembrete do dia 10 (${nomeMesIdx_(idx)})*\n✅ ${ok} enviado(s)` + (falhas.length ? `\n⚠️ ${falhas.length} não foi(ram):\n${falhas.slice(0, 15).join("\n")}` : "") + `\n\nDetalhes: ${SITE}admin.html#lembrete`);
    return ok + " enviado(s), " + falhas.length + " com problema.";
  } finally { lock.releaseLock(); }
}
function lembGatilho_(ligar){
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "lembreteMensalidade").forEach(t => ScriptApp.deleteTrigger(t));
  if (ligar) ScriptApp.newTrigger("lembreteMensalidade").timeBased().onMonthDay(10).atHour(8).inTimezone(FUSO).create();
}
function lembLog_(n){
  const sh = planilha_().getSheetByName("Lembretes"); if (!sh || sh.getLastRow() < 2) return [];
  const de = Math.max(2, sh.getLastRow() - (n || 200) + 1);
  return sh.getRange(de, 1, sh.getLastRow() - de + 1, LEMB_COLS.length).getValues().map(l => { const o = {}; LEMB_COLS.forEach((k, i) => o[k] = l[i] instanceof Date ? Utilities.formatDate(l[i], FUSO, "yyyy-MM-dd'T'HH:mm:ss") : String(l[i])); return o; }).reverse();
}
function lembPainel_(){
  const c = lembCfg_(), idx = lembProximo_();
  const temGatilho = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "lembreteMensalidade");
  return {ok: true, cfg: {temChave: !!c.chave, de: c.de, modelo: c.modelo, idioma: c.idioma, ativo: c.ativo && temGatilho, ultimoMes: c.ultimoMes ? nomeMesIdx_(Number(c.ultimoMes)) : ""},
    proximo: {mes: nomeMesIdx_(idx), data: "10/" + String(idx % 12 + 1).padStart(2, "0") + "/" + Math.floor(idx / 12), destinos: lembDestinos_(idx).map(d => ({responsavel: d.responsavel, fone: d.fone, celular: d.celular, alunos: d.alunosTxt}))},
    log: lembLog_(200)};
}
function lembSalvar_(req){
  const p = PropertiesService.getScriptProperties(), d = req.dados || {};
  if (d.chave != null && String(d.chave).trim()) p.setProperty("YCLOUD_CHAVE", String(d.chave).trim().slice(0, 300));
  if (d.de != null){ const f = foneE164_(d.de); if (!f) throw erro_("Número da Danni's inválido (coloque com DDD)."); p.setProperty("ZAP_EMPRESA", f); }
  if (d.modelo != null){ const m = String(d.modelo).trim().toLowerCase(); if (!/^[a-z0-9_]{1,512}$/.test(m)) throw erro_("Nome do modelo: só letras minúsculas, números e _ (igual está no YCloud)."); setCfg_("lembrete_modelo", m); }
  if (d.idioma != null && /^[a-z]{2}(_[A-Z]{2})?$/.test(String(d.idioma).trim())) setCfg_("lembrete_idioma", String(d.idioma).trim());
  if (d.ativo != null){
    const lig = !!d.ativo;
    if (lig && !p.getProperty("YCLOUD_CHAVE")) throw erro_("Salve a chave do YCloud antes de ligar.");
    setCfg_("lembrete_ativo", lig ? "sim" : "não"); lembGatilho_(lig);
  }
  return lembPainel_();
}
/* manda o modelo pra um número só, pra testar (e espera uns segundos pra ver se entregou) */
function lembTeste_(req){
  const c = lembCfg_(); if (!c.chave) throw erro_("Salve a chave do YCloud primeiro.");
  const para = foneE164_(req.fone); if (!para) throw erro_("Digite o celular do teste com DDD.");
  const r = ycloudEnvia_(c, para, [primeiroNome_(req.nome) || "Teste", "Aluno Teste"]);
  if (!r.ok) return {ok: true, enviado: false, status: r.status, erro: r.erro};
  Utilities.sleep(6000);
  const st = ycloudStatus_(c, [r.id])[r.id] || {};
  return {ok: true, enviado: true, id: r.id, status: st.status || r.status, erro: st.erro || ""};
}
/* confere no YCloud como ficou cada mensagem do último envio (entregue, lida, falhou) */
function lembConferir_(){
  const c = lembCfg_(); if (!c.chave) throw erro_("Sem chave do YCloud.");
  const sh = planilha_().getSheetByName("Lembretes"); if (!sh || sh.getLastRow() < 2) return lembPainel_();
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, LEMB_COLS.length).getValues();
  const ult = String(vals[vals.length - 1][0] instanceof Date ? Utilities.formatDate(vals[vals.length - 1][0], FUSO, "yyyy-MM-dd'T'HH:mm:ss") : vals[vals.length - 1][0]);
  const iQ = 0, iId = LEMB_COLS.indexOf("id"), iSt = LEMB_COLS.indexOf("status"), iEr = LEMB_COLS.indexOf("erro");
  const alvo = []; vals.forEach((l, i) => { const q = l[iQ] instanceof Date ? Utilities.formatDate(l[iQ], FUSO, "yyyy-MM-dd'T'HH:mm:ss") : String(l[iQ]); if (q === ult && l[iId]) alvo.push(i); });
  for (let k = 0; k < alvo.length; k += 50){
    const lote = alvo.slice(k, k + 50), st = ycloudStatus_(c, lote.map(i => String(vals[i][iId])));
    lote.forEach(i => { const s = st[String(vals[i][iId])]; if (!s) return; sh.getRange(i + 2, iSt + 1).setValue(s.status); if (s.erro) sh.getRange(i + 2, iEr + 1).setValue(s.erro); });
  }
  return lembPainel_();
}

/* ===================== avisos ===================== */
function avisaDono_(texto){
  const p = PropertiesService.getScriptProperties();
  const fone = p.getProperty("ZAP_DONO") || "+5519997781210", chave = p.getProperty("CALLMEBOT_CHAVE");
  let enviado = false;
  if (fone && chave){
    try {
      const url = "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(fone) + "&text=" + encodeURIComponent(texto) + "&apikey=" + encodeURIComponent(chave);
      const r = UrlFetchApp.fetch(url, {muteHttpExceptions:true});
      const corpo = r.getContentText().replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,200);
      enviado = r.getResponseCode() === 200 && !/error|apikey|invalid|not.*active/i.test(corpo);
      Logger.log("WhatsApp " + r.getResponseCode() + ": " + corpo);
      try { setCfg_("ultimo_aviso", agora_() + " · " + r.getResponseCode() + " · " + corpo); } catch(e2){}
    } catch(e){ Logger.log("WhatsApp falhou: " + e); try { setCfg_("ultimo_aviso", agora_() + " · ERRO · " + e); } catch(e2){} }
  }
  const email = p.getProperty("EMAIL_AVISOS");
  if (email){ try { MailApp.sendEmail(email, "Danni's Tur – aviso", texto.replace(/\*/g,"")); } catch(e){} }
  return enviado;
}

/* ===================== instalação (rodar uma vez) ===================== */
function configurar(){
  const ss = planilha_();
  let sh = ss.getSheetByName(ABA);
  if (!sh){ sh = ss.insertSheet(ABA); }
  if (sh.getLastRow() === 0){
    sh.getRange(1,1,1000,COLS.length).setNumberFormat("@");   // tudo como texto: CPF, telefone, CEP e datas não viram número
    sh.getRange(1,1,1,COLS.length).setValues([COLS]); sh.setFrozenRows(1);
    sh.getRange(1,1,1,COLS.length).setFontWeight("bold").setBackground("#712473").setFontColor("#ffffff");
  }
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty("ZAP_DONO")) p.setProperty("ZAP_DONO", "+5519997781210");
  if (!p.getProperty("EMAIL_AVISOS")) p.setProperty("EMAIL_AVISOS", Session.getEffectiveUser().getEmail());
  if (!p.getProperty("SENHA_ADMIN")) p.setProperty("SENHA_ADMIN", "TROQUE-ESTA-SENHA");
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "avisarAniversariantes").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("avisarAniversariantes").timeBased().atHour(6).everyDays(1).inTimezone(FUSO).create();
  pasta_();
  return "Pronto. Agora troque a senha em Configurações do projeto › Propriedades do script.";
}

/* manda uma mensagem de teste no WhatsApp do dono (rodar à mão no editor) */
function testeAviso(){
  const ok = avisaDono_("✅ Teste: os avisos da Danni's Tur (contratos e aniversariantes) estão chegando no seu WhatsApp.");
  return ok ? "Enviado." : "Não enviou: confira a chave do CallMeBot nas propriedades do script.";
}

/* apaga TODAS as famílias da planilha (fica só o cabeçalho). Rodar à mão no editor, só pra zerar testes. */
function zerarTestes(){
  const sh = aba_(), n = sh.getLastRow();
  if (n > 1) sh.deleteRows(2, n - 1);
  return "Planilha zerada: " + Math.max(0, n - 1) + " linha(s) de teste apagada(s).";
}

/* ===================== passeio do cinema (28/11) ===================== */
/* uma linha por criança; "grupo" junta as crianças inscritas juntas (mesmo Pix) */
const CINE_ABA = "Cinema 28-11";
const CINE_COLS = ["id","grupo","criado_em","responsavel","celular","crianca","escola","periodo","tio","valor","pago","pago_em","cancelado"];
const CINE_VALOR = 40;
const CINE_LIMITE = 86;   // lugares na sala (padrão): ao chegar aqui, a inscrição fecha e o site mostra ESGOTADO
/* o limite pode ser mudado pelo admin (fica na aba Config como "cine_limite") */
function cineLimite_(){ const n = parseInt(cfg_("cine_limite"), 10); return n > 0 ? n : CINE_LIMITE; }
function cineMudaLimite_(req){
  const n = parseInt(req.limite, 10);
  if (!(n >= 1 && n <= 300)) throw erro_("Limite inválido. Use um número de 1 a 300.");
  setCfg_("cine_limite", n);
  return cineVagas_();
}
/* conta as crianças inscritas que não foram canceladas */
function cineOcupadas_(vals){
  const ci = CINE_COLS.indexOf("cancelado");
  return vals.slice(1).filter(r => r[0] !== "" && !r[ci]).length;
}
function cineVagas_(){
  const sh = planilha_().getSheetByName(CINE_ABA);
  const ocupadas = sh ? cineOcupadas_(sh.getDataRange().getValues()) : 0, restam = Math.max(0, cineLimite_() - ocupadas);
  return {ok: true, limite: cineLimite_(), inscritos: ocupadas, restam, esgotado: restam <= 0};
}
const TIOS = ["Tio Daniel","Tia Joyce","Tio Luiz","Tia Cintia","Tio Thiago"];
function cineAba_(){
  const ss = planilha_(); let sh = ss.getSheetByName(CINE_ABA);
  if (!sh){ sh = ss.insertSheet(CINE_ABA); sh.getRange(1,1,1,CINE_COLS.length).setValues([CINE_COLS]).setFontWeight("bold").setBackground("#712473").setFontColor("#ffffff"); sh.setFrozenRows(1); }
  return sh;
}
const cineObj_ = r => Object.fromEntries(CINE_COLS.map((c, i) => [c, r[i] instanceof Date ? Utilities.formatDate(r[i], FUSO, "yyyy-MM-dd'T'HH:mm:ss") : r[i]]));
function cineInscrever_(d){
  d = d || {};
  const resp = limpa_(d.responsavel, 100), cel = limpa_(d.celular, 20);
  if (resp.length < 3) throw erro_("Digite o nome do responsável.");
  if (String(cel).replace(/\D/g, "").length < 10) throw erro_("Digite o celular com DDD.");
  const kids = (Array.isArray(d.criancas) ? d.criancas : []).slice(0, 6).map(c => ({nome: limpa_(c.nome, 80), escola: limpa_(c.escola, 60), periodo: limpa_(c.periodo, 20), tio: limpa_(c.tio, 20)}));
  if (!kids.length) throw erro_("Coloque pelo menos uma criança.");
  kids.forEach(c => {
    if (c.nome.split(/\s+/).length < 2) throw erro_("Coloque o nome completo de cada criança.");
    if (!c.escola) throw erro_("Escolha a escola de " + c.nome.split(" ")[0] + ".");
    if (TIOS.indexOf(c.tio) < 0) throw erro_("Escolha a van (tio ou tia) de " + c.nome.split(" ")[0] + ".");
  });
  const cache = CacheService.getScriptCache(), k = "cine_" + String(cel).replace(/\D/g, ""), n = Number(cache.get(k) || 0);
  if (n >= 5) throw erro_("Muitas inscrições seguidas desse celular. Fale com a Danni's Tur no WhatsApp.");
  cache.put(k, String(n + 1), 900);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = cineAba_(), vals = sh.getDataRange().getValues();
    const restam = cineLimite_() - cineOcupadas_(vals);
    if (restam <= 0) throw erro_("ESGOTADO! As vagas do cinema acabaram. Fale com a Danni's Tur no WhatsApp pra entrar na lista de espera.", "esgotado");
    if (kids.length > restam) throw erro_(`Só ${restam === 1 ? "resta 1 vaga" : "restam " + restam + " vagas"} no cinema. Inscreva no máximo ${restam} ${restam === 1 ? "criança" : "crianças"}.`, "poucas_vagas");
    let id = 0; for (let i = 1; i < vals.length; i++) id = Math.max(id, Number(vals[i][0]) || 0);
    const grupo = "C" + (id + 1), agora = agora_();
    kids.forEach((c, i) => sh.appendRow(CINE_COLS.map(col => ({id: id + 1 + i, grupo, criado_em: agora, responsavel: resp, celular: cel, crianca: c.nome, escola: c.escola, periodo: c.periodo, tio: c.tio, valor: CINE_VALOR, pago: "", pago_em: "", cancelado: ""})[col])));
    const total = CINE_VALOR * kids.length;
    avisaDono_(`🎬 *Cinema 28/11 – nova inscrição* (${grupo})\n${resp} – ${cel}\n${kids.map(c => `• ${c.nome} – ${c.escola} ${c.periodo} – ${c.tio}`).join("\n")}\n💰 R$ ${brl_(total)} (aguardando comprovante)\n👉 ${SITE}admin.html#cinema`);
    return {ok: true, grupo, total, criancas: kids.length};
  } finally { lock.releaseLock(); }
}
function cineLista_(){
  const sh = planilha_().getSheetByName(CINE_ABA);
  const lista = sh ? sh.getDataRange().getValues().slice(1).map(cineObj_).filter(o => o.id !== "" && !o.cancelado) : [];
  return {ok: true, lista, valor: CINE_VALOR, tios: TIOS, limite: cineLimite_()};
}
/* troca a criança de van (quando a mãe marcou o tio errado) */
function cineMudaTio_(req){
  if (TIOS.indexOf(req.tio) < 0) throw erro_("Van inválida.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = cineAba_(), vals = sh.getDataRange().getValues(), ct = CINE_COLS.indexOf("tio");
    for (let i = 1; i < vals.length; i++){
      if (String(vals[i][0]) === String(req.id)){ sh.getRange(i + 1, ct + 1).setValue(req.tio); return cineLista_(); }
    }
    throw erro_("Inscrição não encontrada.");
  } finally { lock.releaseLock(); }
}
/* marca (ou desmarca) pago / cancelado: por grupo inteiro ou por criança */
function cineMarca_(req, campo){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = cineAba_(), vals = sh.getDataRange().getValues(), cg = CINE_COLS.indexOf("grupo"), cc = CINE_COLS.indexOf(campo), ce = CINE_COLS.indexOf("pago_em");
    let n = 0;
    for (let i = 1; i < vals.length; i++){
      if ((req.grupo && vals[i][cg] === req.grupo) || (req.id && String(vals[i][0]) === String(req.id))){
        sh.getRange(i + 1, cc + 1).setValue(req.valor ? "sim" : "");
        if (campo === "pago") sh.getRange(i + 1, ce + 1).setValue(req.valor ? agora_() : "");
        n++;
      }
    }
    if (!n) throw erro_("Inscrição não encontrada.");
    return cineLista_();
  } finally { lock.releaseLock(); }
}

/* ===================== utilidades ===================== */
function aba_(){
  const sh = planilha_().getSheetByName(ABA); if (!sh) throw erro_("Rode configurar() primeiro.");
  if (sh.getLastColumn() < COLS.length){   // coluna nova (ex.: "tipo") ganha título sozinha
    sh.getRange(1,1,1,COLS.length).setValues([COLS]).setFontWeight("bold").setBackground("#712473").setFontColor("#ffffff");
  }
  return sh;
}
/* configurações guardadas numa aba "Config" (a assinatura é grande demais pras propriedades do script) */
function cfgAba_(){
  const ss = planilha_(); let sh = ss.getSheetByName("Config");
  if (!sh){ sh = ss.insertSheet("Config"); sh.getRange(1,1,1,2).setValues([["chave","valor"]]).setFontWeight("bold"); sh.hideSheet(); }
  return sh;
}
/* ===================== embarque por van (lista de quem a van pega, na ordem da rota) =====================
   Duas listas por motorista: a do cinema e a da rota da semana (seg a sex).
   Ficam só aqui no servidor (aba Config), protegidas pela senha do admin. */
const EMB_DIAS = ["seg","ter","qua","qui","sex"];
function embLe_(k){
  try { const v = JSON.parse(cfg_(k) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; }
}
function embVans_(){ return embLe_("embarque_vans"); }
function embSemana_(){ return embLe_("embarque_semana"); }
function embFam_(){ return embLe_("embarque_fam"); }
const EMB_CHAVES = {cinema: "embarque_vans", semana: "embarque_semana", fam: "embarque_fam"};
function embEventos_(){                                   // lista "só este mês" some quando o mês acaba
  const v = embLe_("embarque_eventos"), mes = Utilities.formatDate(new Date(), FUSO, "yyyy-MM");
  Object.keys(v).forEach(id => { if (v[id] && v[id].tipo === "mes" && v[id].ate && v[id].ate < mes) delete v[id]; });
  return v;
}
function embTudo_(){
  const t = {vans: embVans_(), semana: embSemana_(), fam: embFam_(), eventos: embEventos_()};
  t.tokens = embTokens_(t); t.participa = embLe_("embarque_participa"); return t;
}
/* cada lista de cada van ganha um código secreto que vai no link da tela de embarque.
   Com ele, o "pegou" / "não vai" marcado num celular aparece nos outros que abriram o mesmo link. */
function embTokens_(t){
  const tk = embLe_("embarque_tokens"); let mudou = false;
  const garante = k => { if (!tk[k]){ tk[k] = Utilities.getUuid().replace(/-/g, "").slice(0, 20); mudou = true; } };
  Object.keys(t.vans).forEach(tio => garante("cinema|" + tio));
  Object.keys(t.semana).forEach(tio => garante("semana|" + tio));
  Object.keys(t.fam).forEach(tio => garante("fam|" + tio));
  Object.keys(t.eventos).forEach(id => Object.keys((t.eventos[id] || {}).vans || {}).forEach(tio => garante("ev:" + id + "|" + tio)));
  if (mudou){                                               // relê antes de gravar: não troca código que outro celular acabou de criar
    const ag = embLe_("embarque_tokens"); Object.keys(tk).forEach(k => { if (!ag[k]) ag[k] = tk[k]; });
    setCfg_("embarque_tokens", JSON.stringify(ag)); return ag;
  }
  return tk;
}
const EMB_DIAS_OK = ["seg","ter","qua","qui","sex","x"];
function embMarcaChave_(req){
  const s = String(req.s || "").replace(/[^a-f0-9]/g, "").slice(0, 20);
  if (s.length < 16) throw erro_("Link sem código.", "sem_codigo");
  const tk = embLe_("embarque_tokens");
  if (!Object.keys(tk).some(k => tk[k] === s)) throw erro_("Esta lista não existe mais.", "sem_lista");
  return s;
}
const embSemanaOk_ = w => /^(\d{4}-\d\d-\d\d|x)$/.test(String(w)) ? String(w) : "";
function embLeMarcas_(s, w){
  try { const v = JSON.parse(PropertiesService.getScriptProperties().getProperty("em_" + s + "_" + w) || "null"); if (v && v.p && v.f) return v; } catch(e){}
  return {p: {}, f: {}};
}
function embMarcas_(req){
  const s = embMarcaChave_(req), out = {};
  (Array.isArray(req.semanas) ? req.semanas : []).slice(0, 3).map(embSemanaOk_).filter(Boolean).forEach(w => out[w] = embLeMarcas_(s, w));
  const r = {ok:true, m: out};
  if (req.lista) r.lista = embListaAtual_(s);
  if (req.aniv){                                          // 🎂 quem faz aniversário hoje na van desta lista (só o nome)
    const tk = embLe_("embarque_tokens"), k = Object.keys(tk).find(x => tk[x] === s) || "", tio = k.split("|").pop();
    const mapa = anivHoje_(); r.aniv = (mapa[tio] || []).concat(mapa[""] || []);
  }
  return r;
}
/* a lista como está AGORA no servidor, no mesmo formato do link (k/d na semanal, l na de um dia).
   Assim um link antigo mostra quem foi incluído depois. null = não achei (lista apagada) */
function embListaAtual_(s){
  const tk = embLe_("embarque_tokens"), k = Object.keys(tk).find(x => tk[x] === s); if (!k) return null;
  const i = k.lastIndexOf("|"), md = k.slice(0, i), tio = k.slice(i + 1);
  let v = null;
  if (md.indexOf("ev:") === 0){ const e = embLe_("embarque_eventos")[md.slice(3)]; v = e && e.vans && e.vans[tio]; }
  else if (EMB_CHAVES[md]) v = embLe_(EMB_CHAVES[md])[tio];
  if (!v) return null;
  if (v.dias){
    const kk = [], idx = {}, d = {};
    ["seg","ter","qua","qui","sex"].forEach(dia => { const l = v.dias[dia]; if (!l || !l.length) return;
      d[dia] = l.map(a => { const ch = a[0] + "|" + (a[1] || "") + "|" + (a[2] || ""); if (!(ch in idx)){ idx[ch] = kk.length; kk.push([a[0], a[1] || "", a[2] || ""]); } return idx[ch]; }); });
    return kk.length ? {k: kk, d: d} : null;
  }
  return v.l && v.l.length ? {l: v.l.map(a => [a[0], a[1] || "", "", a[2] || ""])} : null;
}
/* aniversariantes de hoje por van: {"Tio Daniel": ["Davi Souza", …], "": [sem van definida]}. Guardado 6h no cache */
function anivHoje_(){
  const dia = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd"), ch = "aniv_" + dia;
  let cache = null; try { cache = CacheService.getScriptCache(); const c = cache.get(ch); if (c) return JSON.parse(c); } catch(e){}
  const md = dia.slice(5), mapa = {};
  const vals = aba_().getDataRange().getValues(); vals.shift();
  vals.filter(l => l[0] !== "").map(obj_).forEach(f => {
    if (f.status === STATUS.CANCELADO) return;
    let alunos = [], vans = []; try { alunos = JSON.parse(f.alunos_json || "[]"); vans = JSON.parse(f.vans_json || "[]"); } catch(e){}
    alunos.forEach((a, i) => { if (a.nasc && String(a.nasc).slice(5, 10) === md){ const t = vans[i] || ""; (mapa[t] = mapa[t] || []).push(String(a.nome || "").trim()); } });
  });
  try { if (cache) cache.put(ch, JSON.stringify(mapa), 21600); } catch(e){}
  return mapa;
}
function embMarcar_(req){
  const s = embMarcaChave_(req), w = embSemanaOk_(req.semana); if (!w) throw erro_("Semana inválida.");
  const ops = (Array.isArray(req.ops) ? req.ops : []).slice(0, 200);
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const e = embLeMarcas_(s, w);
    const nome = v => String(v == null ? "" : v).slice(0, 90);
    const tira = (l, v) => (l || []).filter(x => x !== v);
    const poe = (l, v) => (l || []).indexOf(v) >= 0 ? l : (l || []).concat([v]);
    ops.forEach(o => {
      const d = EMB_DIAS_OK.indexOf(o.dia) >= 0 ? o.dia : "", n = nome(o.n);
      if (o.op === "junta" && o.est){                       // o que já estava marcado só no celular sobe pro servidor
        Object.keys(o.est.p || {}).forEach(dd => { if (EMB_DIAS_OK.indexOf(dd) >= 0) (o.est.p[dd] || []).forEach(x => e.p[dd] = poe(e.p[dd], nome(x))); });
        Object.keys(o.est.f || {}).forEach(x => (o.est.f[x] || []).forEach(dd => { if (EMB_DIAS_OK.indexOf(dd) >= 0) e.f[nome(x)] = poe(e.f[nome(x)], dd); }));
        return;
      }
      if (!d) return;
      if (o.op === "zera"){ e.p[d] = []; return; }
      if (!n) return;
      if (o.op === "p+"){ e.p[d] = poe(e.p[d], n); if (e.f[n]){ e.f[n] = tira(e.f[n], d); if (!e.f[n].length) delete e.f[n]; } }
      else if (o.op === "p-"){ e.p[d] = tira(e.p[d], n); }
      else if (o.op === "f+"){ e.f[n] = poe(e.f[n], d); e.p[d] = tira(e.p[d], n); }
      else if (o.op === "f-"){ e.f[n] = tira(e.f[n], d); if (!e.f[n].length) delete e.f[n]; }
    });
    Object.keys(e.p).forEach(d => { if (!e.p[d].length) delete e.p[d]; });
    e.em = agora_();
    props.setProperty("em_" + s + "_" + w, JSON.stringify(e).slice(0, 8500));
    // semanas (e dias das listas de um dia) que já passaram somem; a que acabou de ser marcada fica
    if (w !== "x"){
      const hoje = new Date(Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd") + "T12:00:00"), dow = hoje.getDay();
      hoje.setDate(hoje.getDate() + (dow === 0 ? 1 : 1 - dow));
      const seg = Utilities.formatDate(hoje, FUSO, "yyyy-MM-dd");
      props.getKeys().forEach(k => { const m = k.match(/^em_[a-f0-9]+_(\d{4}-\d\d-\d\d)$/); if (m && m[1] < seg && k !== "em_" + s + "_" + w) props.deleteProperty(k); });
    }
    const out = {}; out[w] = e; return {ok:true, m: out};
  } finally { lock.releaseLock(); }
}

/* ===================== diagnóstico: o celular avisa o que aconteceu ao salvar uma lista (sem nomes de crianças) ===================== */
function logCliente_(req){
  const campo = (v, n) => String(v == null ? "" : v).slice(0, n);
  const item = [agora_(), campo(req.onde, 30), campo(req.area, 4), campo(req.v, 6), campo(req.modo, 30), campo(req.tio, 20),
                req.n != null ? Number(req.n) : "", campo(req.msg, 200), campo(req.codigo, 20), req.editando === false ? "sem_editor" : "", campo(req.ua, 140)].join(" | ");
  const lock = LockService.getScriptLock(); if (!lock.tryLock(3000)) return {ok:true};
  try { let l = []; try { l = JSON.parse(cfg_("log_cliente") || "[]"); } catch(e){} l.push(item); setCfg_("log_cliente", JSON.stringify(l.slice(-40))); }
  finally { lock.releaseLock(); }
  return {ok:true};
}

/* ===================== mensalidades: quem já pagou cada mês =====================
   Aba "Mensalidades" da planilha: uma linha por família e mês pago. Desmarcar apaga a linha. */
const MENS_COLS = ["id_familia","responsavel","mes","mes_idx","valor","pago_em"];
function mensAba_(){
  const ss = planilha_(); let sh = ss.getSheetByName("Mensalidades");
  if (!sh){ sh = ss.insertSheet("Mensalidades"); sh.getRange(1, 1, 1, MENS_COLS.length).setValues([MENS_COLS]).setFontWeight("bold").setBackground("#712473").setFontColor("#ffffff"); sh.setFrozenRows(1); }
  return sh;
}
function mensLista_(){
  const sh = mensAba_(), pagos = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, MENS_COLS.length).getValues().forEach(l => {
    const id = String(l[0]), m = String(Math.round(Number(l[3]))); if (!id || !(Number(m) > 24000)) return;
    (pagos[id] = pagos[id] || {})[m] = l[5] instanceof Date ? Utilities.formatDate(l[5], FUSO, "yyyy-MM-dd") : String(l[5]).slice(0, 10);
  });
  return {ok:true, pagos};
}
function mensMarca_(req){
  const id = String(req.id || "").replace(/[^\w-]/g, "").slice(0, 20), m = Math.round(Number(req.mes));
  if (!id || !(m > 24000)) throw erro_("Família ou mês inválido.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = mensAba_(), n = sh.getLastRow() - 1;
    const vals = n > 0 ? sh.getRange(2, 1, n, MENS_COLS.length).getValues() : [];
    for (let i = vals.length - 1; i >= 0; i--) if (String(vals[i][0]) === id && Math.round(Number(vals[i][3])) === m) sh.deleteRow(i + 2);
    if (req.pago){
      const f = familiaPorId_(id);
      sh.appendRow([id, f ? f.responsavel : "", nomeMesIdx_(m), m, f ? Number(f.mensalidade) || "" : "", hoje_()]);
    }
    return mensLista_();
  } finally { lock.releaseLock(); }
}
function familiaPorId_(id){
  const vals = aba_().getDataRange().getValues(); vals.shift();
  const l = vals.find(x => String(x[0]) === String(id)); return l ? obj_(l) : null;
}

/* ===================== links do contrato (um código por cliente) =====================
   O formulário de renovação / contrato novo só aceita quem recebeu o link pessoal da Danni's no WhatsApp.
   Cada código vale pra um contrato; reenviar gera outro e cancela o antigo. */
const CONV_LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function convLe_(){ return embLe_("convites"); }
function convGrava_(v){ setCfg_("convites", JSON.stringify(v)); }
function convNovoCodigo_(v){
  for (;;){
    const u = Utilities.getUuid().replace(/-/g, ""); let c = "";
    for (let i = 0; i < 8; i++) c += CONV_LETRAS[parseInt(u.substr(i * 2, 2), 16) % CONV_LETRAS.length];
    if (!v[c]) return c;
  }
}
const convCod_ = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
function convEstado_(c){ return !c ? "nao_existe" : c.x ? "cancelado" : c.u ? "usado" : "ok"; }
function conviteVer_(req){
  const c = convLe_()[convCod_(req.c)], st = convEstado_(c);
  if (st !== "ok") return {ok:true, estado: st};
  return {ok:true, estado: "ok", nome: c.n, fone: c.f, tipo: c.t};
}
function convValido_(cod){
  const k = convCod_(cod), v = convLe_(), c = v[k], st = convEstado_(c);
  if (st === "ok") return {k, c, v};
  throw erro_(st === "usado" ? "Esse link já foi usado pra um contrato. Precisa de outro? Fale com a Danni's no WhatsApp."
            : st === "cancelado" ? "Esse link não vale mais. Peça o novo no WhatsApp da Danni's."
            : "Pra fazer o contrato, peça o seu link pessoal no WhatsApp da Danni's Tur.", "convite");
}
function convUsa_(conv, id){ const v = convLe_(); if (v[conv.k]){ v[conv.k].u = agora_(); v[conv.k].id = id; convGrava_(v); } }
function convLista_(){
  const v = convLe_();
  return {ok:true, lista: Object.keys(v).map(k => Object.assign({c: k, estado: convEstado_(v[k])}, v[k])).sort((a, b) => String(b.em).localeCompare(String(a.em)))};
}
function convCriar_(req){
  const n = limpa_(req.nome, 100), f = String(req.fone || "").replace(/\D/g, "").slice(0, 13), t = req.tipo === "novo" ? "novo" : "renovacao";
  if (!n) throw erro_("Coloque o nome do responsável.");
  if (f.length < 10) throw erro_("Coloque o WhatsApp com DDD.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const v = convLe_(), sub = convCod_(req.substitui);
    Object.keys(v).forEach(k => {                            // o link antigo dessa pessoa (ainda não usado) deixa de valer
      const c = v[k]; if (c.u || c.x) return;
      if (k === sub || (c.f === f && c.t === t)) c.x = agora_();
    });
    const k = convNovoCodigo_(v);
    v[k] = {n, f, t, em: agora_()};
    convGrava_(v);
    return Object.assign({ok:true, codigo: k}, convLista_());
  } finally { lock.releaseLock(); }
}
function convCancelar_(req){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const v = convLe_(), k = convCod_(req.c);
    if (v[k] && !v[k].u) v[k].x = agora_();
    convGrava_(v); return convLista_();
  } finally { lock.releaseLock(); }
}
function embLimpa_(lista){
  return (Array.isArray(lista) ? lista : []).slice(0, 80)
    .map(a => [limpa_(a && a[0], 60), limpa_(a && a[1], 90), String((a && a[2]) || "").replace(/\D/g, "").slice(0, 13)]).filter(a => a[0]);
}
/* listas esporádicas (passeio, evento…): cada uma com nome e uma lista por van */
const embNome_ = s => String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, " ");
function embSalvarEvento_(req){
  const ev = req.evento || {}, id = String(ev.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 20);
  if (!id) throw erro_("Lista sem identificação.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const v = embEventos_();
    if (req.apagarEvento){
      delete v[id];
      const tk = embLe_("embarque_tokens"), props = PropertiesService.getScriptProperties();
      Object.keys(tk).filter(k => k.indexOf("ev:" + id + "|") === 0).forEach(k => { props.deleteProperty("em_" + tk[k] + "_x"); delete tk[k]; });
      setCfg_("embarque_tokens", JSON.stringify(tk));
      const pa = embLe_("embarque_participa"); if (pa["ev:" + id]){ delete pa["ev:" + id]; setCfg_("embarque_participa", JSON.stringify(pa)); }
    }
    else if (req.tirar != null){
      const n = embNome_(req.tirar), tio = limpa_(req.tio, 40), x = v[id] && v[id].vans && v[id].vans[tio];
      if (n && x){
        if (x.dias){ Object.keys(x.dias).forEach(d => { x.dias[d] = (x.dias[d] || []).filter(a => embNome_(a[0]) !== n); if (!x.dias[d].length) delete x.dias[d]; });
          if (!Object.keys(x.dias).length) delete v[id].vans[tio]; else x.em = agora_(); }
        else { x.l = (x.l || []).filter(a => embNome_(a[0]) !== n); if (!x.l.length) delete v[id].vans[tio]; else x.em = agora_(); }
      }
    }
    else {
      const nome = limpa_(ev.nome, 60); if (!nome) throw erro_("Dê um nome pra lista.");
      const tio = limpa_(req.tio, 40); if (!tio) throw erro_("Van sem nome.");
      const e = v[id] || {nome, vans: {}, criado: agora_()};
      e.nome = nome; e.vans = e.vans || {};
      if (!e.tipo){                                           // tipo escolhido ao criar: dia (uma vez), semana (toda semana) ou mes (só este mês)
        e.tipo = ["semana", "mes"].indexOf(ev.tipo) >= 0 ? ev.tipo : "dia";
        if (e.tipo === "mes") e.ate = /^\d{4}-\d\d$/.test(String(ev.ate)) ? String(ev.ate) : Utilities.formatDate(new Date(), FUSO, "yyyy-MM");
      }
      if (e.tipo === "dia"){
        const l = embLimpa_(req.lista);
        if (l.length) e.vans[tio] = {l, em: agora_()}; else delete e.vans[tio];
      } else {
        const dias = {};
        EMB_DIAS.forEach(d => { const l = embLimpa_((req.dias || {})[d]); if (l.length) dias[d] = l; });
        if (Object.keys(dias).length) e.vans[tio] = {dias, em: agora_()}; else delete e.vans[tio];
      }
      v[id] = e;
    }
    setCfg_("embarque_eventos", JSON.stringify(v));
    return Object.assign({ok:true}, embTudo_());
  } finally { lock.releaseLock(); }
}
/* quem participa de cada lista (md = semana, fam, cinema ou ev:<id>): só esses motoristas aparecem nela. [] = volta ao padrão */
function embParticipa_(req){
  const md = String(req.md || "");
  if (!/^(semana|fam|cinema|ev:[a-z0-9]{1,20})$/i.test(md)) throw erro_("Lista inválida.");
  const l = (Array.isArray(req.participa) ? req.participa : []).map(t => limpa_(t, 40)).filter((t, i, a) => TIOS.indexOf(t) >= 0 && a.indexOf(t) === i);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const p = embLe_("embarque_participa");
    if (l.length) p[md] = l; else delete p[md];
    setCfg_("embarque_participa", JSON.stringify(p));
  } finally { lock.releaseLock(); }
}
function embSalvar_(req){
  if (req.participa != null && req.md){ embParticipa_(req); if (req.soParticipa) return Object.assign({ok:true}, embTudo_()); }
  if (req.modo === "evento") return embSalvarEvento_(req);
  const tio = limpa_(req.tio, 40); if (!tio) throw erro_("Van sem nome.");
  const modo = EMB_CHAVES[req.modo] ? req.modo : "cinema", chave = EMB_CHAVES[modo], semana = modo !== "cinema";
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const v = embLe_(chave);
    if (req.tirar != null){                                  // ✕ na tela de embarque: tira a pessoa da lista desta van (todos os dias)
      const n = embNome_(req.tirar), x = v[tio];
      if (n && x){
        if (semana){ Object.keys(x.dias || {}).forEach(d => { x.dias[d] = (x.dias[d] || []).filter(a => embNome_(a[0]) !== n); if (!x.dias[d].length) delete x.dias[d]; });
          if (!Object.keys(x.dias || {}).length) delete v[tio]; else x.em = agora_(); }
        else { x.l = (x.l || []).filter(a => embNome_(a[0]) !== n); if (!x.l.length) delete v[tio]; else x.em = agora_(); }
        setCfg_(chave, JSON.stringify(v));
      }
      return Object.assign({ok:true}, embTudo_());
    }
    if (semana){
      const dias = {}; EMB_DIAS.forEach(d => { const l = embLimpa_(req.dias && req.dias[d]); if (l.length) dias[d] = l; });
      if (Object.keys(dias).length) v[tio] = {dias, em: agora_()}; else delete v[tio];
    } else {
      const l = embLimpa_(req.lista);
      if (l.length) v[tio] = {l, em: agora_()}; else delete v[tio];
    }
    setCfg_(chave, JSON.stringify(v));
    return Object.assign({ok:true}, embTudo_());
  } finally { lock.releaseLock(); }
}
/* ===================== Área dos motoristas =====================
   Senha própria (diferente da do admin), criada pela Danni's no admin. Só dá acesso às listas de embarque.
   Guardamos só o "resumo" (hash) da senha; trocar a senha desconecta todo mundo. */
function motHash_(s){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "dt-mot|" + String(s || "").trim().toLowerCase(), Utilities.Charset.UTF_8)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}
function motConfere_(req){
  const h = cfg_("mot_senha_hash");
  if (!h) throw erro_("A Danni's ainda não criou a senha dos motoristas.", "sem_senha");
  if (motHash_(req.senha) !== h){ Utilities.sleep(1200); throw erro_("Senha errada.", "senha"); }
}
function motListas_(req){ motConfere_(req); return Object.assign({ok:true}, embTudo_()); }
/* carteirinhas pros motoristas: só o que ajuda na rua (escola, van, responsável e telefones). Sem valores nem documentos */
function motAlunos_(){
  const hoje = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd"), out = [];
  const vals = aba_().getDataRange().getValues(); vals.shift();
  vals.filter(l => l[0] !== "").map(obj_).forEach(f => {
    if (f.status === STATUS.CANCELADO) return;
    let alunos = [], vans = []; try { alunos = JSON.parse(f.alunos_json || "[]"); vans = JSON.parse(f.vans_json || "[]"); } catch(e){}
    alunos.forEach((a, i) => {
      let anos = null; const m = String(a.nasc || "").match(/^(\d{4})-(\d\d)-(\d\d)$/);
      if (m){ anos = Number(hoje.slice(0, 4)) - Number(m[1]); if (hoje.slice(5) < m[2] + "-" + m[3]) anos--; }
      out.push({n: String(a.nome || "").trim(), anos, esc: a.escola || "", per: a.periodo || "", traj: a.trajeto || "", tio: vans[i] || "",
        resp: f.responsavel || "", cel: String(f.celular || ""), f2: [f.fone_casa, f.outro_fone].map(x => String(x || "").trim()).filter(Boolean).join(" · "),
        aniv: !!m && hoje.slice(5) === m[2] + "-" + m[3]});
    });
  });
  out.sort((x, y) => x.n.localeCompare(y.n, "pt-BR"));
  return {ok:true, alunos: out};
}
/* ===================== assistente do WhatsApp: respostas escritas pela Danni's (o robô usa quando for ligado) ===================== */
function assistLe_(){ try { const a = JSON.parse(cfg_("zap_assist") || "null"); return a && Array.isArray(a.topicos) ? a : null; } catch(e){ return null; } }
function assistSalva_(req){
  const out = assistNorm_(req.assist);
  if (!out.topicos.length) throw erro_("Coloque pelo menos uma resposta.");
  setCfg_("zap_assist", JSON.stringify(out));
  return {ok:true, assist: out};
}
function assistNorm_(a){
  a = a || {}; const txt = (v, m) => String(v == null ? "" : v).replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, m);
  const out = {boas: txt(a.boas, 600), nao: txt(a.nao, 400),
    topicos: (Array.isArray(a.topicos) ? a.topicos : []).slice(0, 15).map(x => ({t: txt(x.t, 40), r: txt(x.r, 1500)})).filter(x => x.t && x.r),
    tabela: txt(a.tabela, 4000), regras: txt(a.regras, 3000)};
  return out;
}
/* ---------- assistente com IA: lê a conversa, responde pelo YCloud e avisa a Danni's quando tem orçamento/pedido ---------- */
const IA_MODELO = "claude-haiku-5-5";
function assistCfg_(){
  let c = {}; try { c = JSON.parse(cfg_("zap_assist_cfg") || "{}") || {}; } catch(e){}
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty("ZAP_WEBHOOK_K"); if (!k){ k = Utilities.getUuid().replace(/-/g, ""); p.setProperty("ZAP_WEBHOOK_K", k); }
  return {ativo: !!c.ativo, publico: !!c.publico, teste: String(c.teste || ""), chaveIA: p.getProperty("ANTHROPIC_CHAVE") || "", k: k};
}
function assistCfgPub_(){ const c = assistCfg_(); return {ativo: c.ativo, publico: c.publico, teste: c.teste, temChaveIA: !!c.chaveIA, temYcloud: !!lembCfg_().chave, k: c.k}; }
function assistCfgSalva_(req){
  const d = req.dados || {}, c = assistCfg_(), p = PropertiesService.getScriptProperties();
  if (d.chaveIA != null && String(d.chaveIA).trim()) p.setProperty("ANTHROPIC_CHAVE", String(d.chaveIA).trim().slice(0, 300));
  const teste = d.teste != null ? (foneE164_(d.teste) || "") : c.teste;
  const novo = {ativo: d.ativo != null ? !!d.ativo : c.ativo, publico: d.publico != null ? !!d.publico : c.publico, teste: teste};
  if (novo.ativo && !p.getProperty("ANTHROPIC_CHAVE")) throw erro_("Salve a chave da IA antes de ligar.");
  if (novo.ativo && !novo.publico && !novo.teste) throw erro_("Coloque o número de teste (ou libere pra todos).");
  setCfg_("zap_assist_cfg", JSON.stringify(novo));
  return {ok:true, cfg: assistCfgPub_()};
}
const histLimpo_ = h => {
  const out = [];
  (Array.isArray(h) ? h : []).slice(-16).forEach(m => {
    const role = m && m.role === "assistant" ? "assistant" : "user", content = String((m && m.content) || "").slice(0, 1500).trim(); if (!content) return;
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += "\n" + content; else out.push({role, content});
  });
  while (out.length && out[0].role !== "user") out.shift();
  return out;
};
function iaSistema_(a){
  const troca = s => String(s || "").replace(/\{tabela\}/g, "(os valores a equipe da Danni's informa)").replace(/\{pix\}/g, "Pix (CNPJ): *18.366.932/0001-18* – Daniel Alves Gesualdo ME")
    .replace(/\{link\}/g, "https://dannistur.github.io/renovacao.html");
  return [
    "Você é o assistente virtual da Danni's Tur, empresa de vans de Sumaré/SP: transporte escolar há 25 anos e fretamento (viagens, excursões, eventos).",
    "Você conversa pelo WhatsApp da empresa. Escreva em português do Brasil, curto (até 5 linhas), simpático, no máximo 1 emoji por mensagem. Use *negrito* do WhatsApp só quando ajudar. Faça no máximo 2 perguntas por mensagem.",
    "Hoje é " + Utilities.formatDate(new Date(), FUSO, "dd/MM/yyyy") + ".",
    "",
    "INFORMAÇÕES QUE A DANNI'S ESCREVEU (use só isto; nunca invente horário, regra, desconto ou promessa):",
    "REGRA DE OURO: você NUNCA diz valor, preço, mensalidade ou orçamento, nem de viagem nem de transporte escolar, mesmo que a pessoa insista. Quem passa o valor é a equipe da Danni's, porque depende do bairro e do trajeto.",
    "Boas-vindas: " + troca(a.boas),
    (a.topicos || []).map(x => "### " + x.t + "\n" + troca(x.r)).join("\n\n"),

    a.regras ? "### Recados da Danni's pro assistente\n" + a.regras : "",
    "",
    "COMO ATENDER:",
    "1) VIAGEM / FRETAMENTO / EXCURSÃO / EVENTO: não dê preço. Vá perguntando até saber: local de saída, destino, data, horário de ida, horário de volta (ou se é só ida), quantas pessoas e o nome de quem está pedindo. Quando tiver tudo, diga que a equipe vai montar o orçamento e responder aqui mesmo, e termine com a linha [[ORCAMENTO: resumo numa linha com todos os dados]].",
    "2) TRANSPORTE ESCOLAR: não diga valor. Vá perguntando até saber: a escola, o endereço (rua e bairro), o período (manhã, tarde ou integral), se é ida e volta ou só um trajeto, a idade ou série da criança e o nome do responsável. Quando tiver tudo, diga que a equipe vai ver a rota e passar o valor aqui mesmo, e termine com a linha [[ESCOLAR: resumo numa linha com todos os dados]]. Vaga e horário quem confirma é a equipe.",
    "3) Se pedirem pra falar com alguém, reclamarem, falarem de atraso, cancelamento, acidente, criança esquecida ou algo que você não sabe, diga que vai chamar a equipe e termine com a linha [[ATENDENTE: motivo em poucas palavras]].",
    "4) Nunca peça CPF, documentos ou dados de cartão. Nunca confirme reserva, vaga ou desconto. Não fale de assuntos fora da Danni's.",
    "5) Se a pessoa só cumprimentou, mande as boas-vindas e pergunte se é transporte escolar ou viagem/fretamento.",
    "As linhas [[...]] são só para o sistema: a pessoa não vê."
  ].filter(x => x !== "").join("\n");
}
function iaResponde_(hist, a){
  if (!hist.length) throw erro_("Conversa vazia.");
  const c = assistCfg_(); if (!c.chaveIA) throw erro_("Falta a chave da IA (Anthropic).");
  a = a || assistLe_() || {topicos: []};
  const r = UrlFetchApp.fetch("https://api.anthropic.com/v1/messages", {method: "post", contentType: "application/json", muteHttpExceptions: true,
    headers: {"x-api-key": c.chaveIA, "anthropic-version": "2023-06-01"},
    payload: JSON.stringify({model: IA_MODELO, max_tokens: 600, system: iaSistema_(a), messages: hist})});
  let j = {}; try { j = JSON.parse(r.getContentText() || "{}"); } catch(e){}
  if (r.getResponseCode() !== 200) throw erro_("A IA não respondeu: " + ((j.error && j.error.message) || r.getResponseCode()));
  let txt = (j.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
  const m = txt.match(/\[\[(ORCAMENTO|ESCOLAR|ATENDENTE):\s*([\s\S]*?)\]\]/);
  txt = txt.replace(/\[\[[\s\S]*?\]\]/g, "").trim();
  return {texto: txt, tag: m ? m[1] : "", resumo: m ? m[2].trim() : ""};
}
/* liga o YCloud neste servidor: cria (ou mostra) o webhook que manda as mensagens que chegam */
function assistWebhook_(req){
  const yc = lembCfg_(); if (!yc.chave) throw erro_("Salve a chave do YCloud primeiro (card do lembrete).");
  const url = "https://script.google.com/macros/s/AKfycbyHx9esXdbXC2xlKoavjhv3neJMw7M59cO9pm-rglWzvLLa5tPJrIEy3n4SOAsYFNuvIw/exec?zap=" + assistCfg_().k, H = {"X-API-Key": yc.chave};
  const lista = JSON.parse(UrlFetchApp.fetch("https://api.ycloud.com/v2/webhookEndpoints?limit=100", {headers: H, muteHttpExceptions: true}).getContentText() || "{}");
  const ja = (lista.items || []).filter(w => String(w.url || "").indexOf("?zap=") > 0);
  if (!req.criar) return {ok:true, webhooks: ja.map(w => ({status: w.status, eventos: w.enabledEvents, certo: w.url === url}))};
  if (ja.some(w => w.url === url)) return {ok:true, msg: "Já estava ligado."};
  const r = UrlFetchApp.fetch("https://api.ycloud.com/v2/webhookEndpoints", {method: "post", contentType: "application/json", headers: H, muteHttpExceptions: true,
    payload: JSON.stringify({url: url, enabledEvents: ["whatsapp.inbound_message.received"], description: "Assistente Danni's (Apps Script)"})});
  if (r.getResponseCode() >= 300) throw erro_("O YCloud não aceitou: " + r.getContentText().slice(0, 200));
  return {ok:true, msg: "Webhook criado ✅"};
}
function ycloudTexto_(c, para, texto){
  try {
    const r = UrlFetchApp.fetch("https://api.ycloud.com/v2/whatsapp/messages", {method: "post", contentType: "application/json",
      headers: {"X-API-Key": c.chave}, payload: JSON.stringify({from: c.de, to: para, type: "text", text: {body: texto}}), muteHttpExceptions: true});
    return r.getResponseCode() < 300;
  } catch(e){ return false; }
}
/* mensagem que chegou no WhatsApp da Danni's (o YCloud manda pro "porteiro" e ele repassa aqui) */
function zapIn_(req){
  const c = assistCfg_();
  if (!req.k || req.k !== c.k) return {ok:false};
  const ev = req.evento || {}; if (ev.type !== "whatsapp.inbound_message.received") return {ok:true, ignorado: "tipo"};
  const m = ev.whatsappInboundMessage || {}, id = String(m.id || m.wamid || ""), cache = CacheService.getScriptCache();
  if (!id || cache.get("zi_" + id)) return {ok:true, ignorado: "repetida"};
  cache.put("zi_" + id, "1", 21600);
  if (!c.ativo) return {ok:true, ignorado: "desligado"};
  const fone = foneE164_(m.from); if (!fone) return {ok:true, ignorado: "fone"};
  if (!c.publico && fone !== c.teste) return {ok:true, ignorado: "fora do teste"};
  if (cache.get("zp_" + fone)) return {ok:true, ignorado: "com a equipe"};
  const yc = lembCfg_(); if (!yc.chave) return {ok:false, erro: "sem YCloud"};
  const texto = m.type === "text" ? String((m.text || {}).body || "").slice(0, 1500) : "";
  if (!texto){ ycloudTexto_(yc, fone, "Por enquanto eu só consigo ler mensagens escritas 🙏 Pode me mandar por texto?"); return {ok:true}; }
  let hist = []; try { hist = JSON.parse(cache.get("zh_" + fone) || "[]"); } catch(e){}
  hist = histLimpo_(hist.concat([{role: "user", content: texto}]));
  const r = iaResponde_(hist);
  if (r.texto){ ycloudTexto_(yc, fone, r.texto); hist.push({role: "assistant", content: r.texto}); }
  cache.put("zh_" + fone, JSON.stringify(hist).slice(0, 90000), 21600);
  if (r.tag){
    const nome = (m.customerProfile && m.customerProfile.name) || "", tit = {ORCAMENTO: "🚌 *Pedido de orçamento de viagem*", ESCOLAR: "🏫 *Interessado no transporte escolar*", ATENDENTE: "🙋 *Pediu pra falar com a equipe*"}[r.tag];
    avisaDono_(`${tit} (assistente do WhatsApp)\n${nome ? nome + " – " : ""}${fone}\n${r.resumo}\n👉 Responder: https://wa.me/${fone.replace("+", "")}`);
    if (r.tag !== "ESCOLAR") cache.put("zp_" + fone, "1", 43200);   // a equipe assume: o robô fica quieto 12h com essa pessoa
  }
  return {ok:true};
}
/* ===================== manutenção das vans (área dos motoristas) =====================
   Cada troca/serviço é uma linha na aba "Manutencao" (placa, serviço, km, data). O KM do painel entra como serviço "KM do painel".
   O app calcula a partir daí: KM atual da van, quanto rodou desde a última troca e de quanto em quanto tempo troca. */
const MANUT_PLACAS = ["DBL3219","FUM8649","DBL4769","FDF5107","FBF8649","URE8I79","TKO6A11"];
const MANUT_COLS = ["id","placa","servico","km","data","obs","quem","criado_ms"];
const placaLimpa_ = p => String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
function manutAba_(){
  const ss = planilha_(); let sh = ss.getSheetByName("Manutencao");
  if (!sh){ sh = ss.insertSheet("Manutencao"); sh.appendRow(MANUT_COLS); sh.setFrozenRows(1); }
  return sh;
}
const MANUT_FRET = ["URE8I79","TKO6A11"];
/* lista das vans da manutenção (placa + escolar/fretamento). Tirar uma van só a tira da lista: o histórico fica guardado */
function manutLista_(){
  try { const l = JSON.parse(cfg_("manut_vans") || "null"); if (Array.isArray(l)) return l; } catch(e){}
  const visto = {}, out = [];
  MANUT_PLACAS.concat(frotaLe_().map(v => v.placa)).forEach(p0 => { const p = placaLimpa_(p0); if (!p || visto[p]) return; visto[p] = 1;
    out.push({placa: p, tipo: MANUT_FRET.indexOf(p) >= 0 ? "fretamento" : "escolar"}); });
  return out;
}
function manutVans_(){
  const fr = frotaLe_();
  return manutLista_().map(x => {
    const f = fr.filter(v => placaLimpa_(v.placa) === x.placa)[0] || {};
    return {placa: x.placa, tipo: x.tipo, modelo: f.modelo || "", ano: f.ano || "", tio: f.tio || "", docs: (f.docs || []).map(d => ({nome: d.nome, venc: d.venc, obs: d.obs || "", foto: d.foto || ""}))};
  });
}
function manutVanAdd_(req){
  const p = placaLimpa_(req.placa);
  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)) throw erro_("Placa inválida. Ex.: ABC1D23 ou ABC1234.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const l = manutLista_();
    if (l.some(x => x.placa === p)) throw erro_("Essa van já está na lista.");
    if (l.length >= 30) throw erro_("Lista de vans cheia.");
    l.push({placa: p, tipo: req.tipo === "fretamento" ? "fretamento" : "escolar"});
    setCfg_("manut_vans", JSON.stringify(l));
  } finally { lock.releaseLock(); }
  return manutTudo_();
}
function manutVanDel_(req){
  const p = placaLimpa_(req.placa), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { setCfg_("manut_vans", JSON.stringify(manutLista_().filter(x => x.placa !== p))); } finally { lock.releaseLock(); }
  return manutTudo_();
}
function manutTudo_(){
  const sh = manutAba_(), n = sh.getLastRow(), log = [];
  if (n > 1) sh.getRange(2, 1, n - 1, MANUT_COLS.length).getValues().forEach(l => {
    if (!l[0]) return;
    log.push({id: String(l[0]), placa: String(l[1]), item: String(l[2]), km: Number(l[3]) || 0,
      data: l[4] instanceof Date ? Utilities.formatDate(l[4], FUSO, "yyyy-MM-dd") : String(l[4]).replace(/^'/, "").slice(0, 10),
      obs: String(l[5] || ""), quem: String(l[6] || ""), ms: Number(l[7]) || 0});
  });
  return {ok:true, vans: manutVans_(), log: log, hoje: Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd")};
}
function manutAdd_(req){
  const d = req.dados || {}, placa = placaLimpa_(d.placa);
  if (!manutVans_().some(v => v.placa === placa)) throw erro_("Van não encontrada.");
  const item = limpa_(d.item, 40); if (!item) throw erro_("Escolha o serviço.");
  const km = Math.round(Number(d.km)); if (!(km >= 0 && km <= 3000000)) throw erro_("Confira o KM.");
  const hoje = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd"), data = String(d.data || "");
  if (!/^\d{4}-\d\d-\d\d$/.test(data) || data > hoje || data < "2010-01-01") throw erro_("Confira a data.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = manutAba_(); if (sh.getLastRow() > 20000) throw erro_("Histórico cheio. Fale com o Murilo.");
    sh.appendRow([Utilities.getUuid().slice(0, 8), placa, item, km, "'" + data, limpa_(d.obs, 200), limpa_(d.quem, 30), Date.now()]);
  } finally { lock.releaseLock(); }
  return manutTudo_();
}
/* documentos da van pela área dos motoristas: cria, corrige ou tira um documento (o resto da frota fica igual) */
function frotaDocMot_(req){
  const placa = placaLimpa_(req.placa), d = req.doc || {}, antigo = limpa_(req.antigo, 60);
  if (!manutVans_().some(v => v.placa === placa)) throw erro_("Van não encontrada.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const fr = frotaLe_();
    let v = fr.filter(x => placaLimpa_(x.placa) === placa)[0];
    if (!v){ v = {id: Utilities.getUuid().slice(0, 8), placa: placa, modelo: "", ano: "", tio: "", obs: "", docs: []}; fr.push(v); }
    v.docs = v.docs || [];
    const i = antigo ? v.docs.findIndex(x => x.nome === antigo) : -1;
    if (req.apagar){ if (i >= 0) v.docs.splice(i, 1); }
    else {
      const novo = {nome: limpa_(d.nome, 60), venc: d.venc || "", obs: limpa_(d.obs, 120), foto: d.foto || (i >= 0 ? v.docs[i].foto : "") || ""};
      if (!novo.nome) throw erro_("Coloque o nome do documento.");
      if (i >= 0) v.docs[i] = novo; else v.docs.push(novo);
    }
    frotaSalva_({frota: fr});
  } finally { lock.releaseLock(); }
  return manutTudo_();
}
/* apagar só registro lançado nos últimos 3 dias (corrigir engano); o histórico antigo fica guardado */
function manutDel_(req){
  const id = String(req.id || ""); if (!id) throw erro_("Registro inválido.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = manutAba_(), n = sh.getLastRow(); if (n < 2) throw erro_("Registro não encontrado.");
    const vals = sh.getRange(2, 1, n - 1, MANUT_COLS.length).getValues();
    for (let i = 0; i < vals.length; i++) if (String(vals[i][0]) === id){
      if (Date.now() - Number(vals[i][7] || 0) > 3 * 864e5) throw erro_("Só dá pra apagar o que foi lançado nos últimos 3 dias.");
      sh.deleteRow(i + 2); return manutTudo_();
    }
  } finally { lock.releaseLock(); }
  throw erro_("Registro não encontrado.");
}
function motDefineSenha_(req){
  const s = String(req.nova || "").trim();
  if (s.length < 4) throw erro_("A senha dos motoristas precisa ter pelo menos 4 letras ou números.");
  setCfg_("mot_senha_hash", motHash_(s));
  return {ok:true};
}
function cfg_(k){
  const vals = cfgAba_().getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (vals[i][0] === k) return String(vals[i][1] || "");
  return "";
}
function setCfg_(k, v){
  const sh = cfgAba_(), vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (vals[i][0] === k){ sh.getRange(i+1, 2).setValue(v); return; }
  sh.appendRow([k, v]);
}
function pasta_(){
  const nome = "Danni's Tur – Contratos assinados";
  const it = DriveApp.getFoldersByName(nome);
  return it.hasNext() ? it.next() : DriveApp.createFolder(nome);
}
function proximoId_(sh){ const n = sh.getLastRow(); if (n < 2) return 1; const ids = sh.getRange(2,1,n-1,1).getValues().map(r => Number(r[0])||0); return Math.max.apply(null, ids) + 1; }
function obj_(l){ const o = {}; COLS.forEach((c,i) => o[c] = (l[i] instanceof Date) ? Utilities.formatDate(l[i], FUSO, "yyyy-MM-dd'T'HH:mm:ss") : l[i]); return o; }
function porToken_(t){
  const q = String(t || "").trim();
  if (q.length < 8) { Utilities.sleep(1000); return null; }
  const curto = q.length <= 12, Q = q.toUpperCase();
  const vals = aba_().getDataRange().getValues();
  for (let i = 1; i < vals.length; i++){
    const v = String(vals[i][1]);
    if (v === q || (curto && v.toUpperCase() === Q)) return {linha:i+1, obj:obj_(vals[i])};
  }
  Utilities.sleep(1000);   // atrasa quem tenta adivinhar códigos
  return null;
}
/* código curto do link do contrato: 8 caracteres sem letras que confundem (0/O, 1/I/L) */
function novoCodigo_(sh){
  const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const n = sh.getLastRow(), usados = n > 1 ? sh.getRange(2,2,n-1,1).getValues().map(r => String(r[0]).toUpperCase()) : [];
  for (let k = 0; k < 20; k++){
    const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid());
    let c = ""; for (let i = 0; i < 8; i++) c += ABC[(b[i] + 256) % ABC.length];
    if (usados.indexOf(c) < 0) return c;
  }
  throw erro_("Não consegui gerar o código do contrato. Tente de novo.");
}
function porId_(id){
  const vals = aba_().getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]) === String(id)) return {linha:i+1, obj:obj_(vals[i])};
  return null;
}
function atualiza_(linha, mud){
  const sh = aba_();
  Object.keys(mud).forEach(k => { const c = COLS.indexOf(k); if (c >= 0 && mud[k] !== undefined) sh.getRange(linha, c+1).setValue(mud[k] == null ? "" : mud[k]); });
}
function publico_(o){
  let alunos = []; try { alunos = JSON.parse(o.alunos_json || "[]"); } catch(e){}
  return {
    id:o.id, status:o.status, responsavel:o.responsavel, cpf:o.cpf, rg:o.rg, celular:o.celular, foneCasa:o.fone_casa, outroFone:o.outro_fone, email:o.email,
    rua:o.rua, bairro:o.bairro, cidade:o.cidade, cep:o.cep, alunos, obs:o.obs, dataCadastro:String(o.data_cadastro||"").slice(0,10), tipo:o.tipo || "renovacao",
    assinatura:o.assinatura || "", assinadoEm:o.assinado_em || "",
    aceiteEm:o.aceite_em || "", aceiteInfo:o.aceite_info || "", aceiteCodigo: codigoIntegridade_(o.aceite_hash), aceiteValido: !!o.aceite_em,
    aceiteOriginal: aceiteOriginal_(o), versaoCodigo: codigoIntegridade_(hashContrato_(o)), ajusteInfo: o.ajuste_info || "", origem: o.origem || "",
    aceiteValores: (() => { try { return JSON.parse(o.aceite_valores || "null"); } catch(e){ return null; } })(),
    valores:{ini:o.inicio_idx, mensalidade:o.mensalidade, parcelas:o.parcelas, total:o.total, dataContrato:String(o.data_contrato||"").slice(0,10)}
  };
}
function completo_(o){ const f = publico_(o); f.token = o.token; f.criadoEm = o.criado_em; f.liberadoEm = o.liberado_em; f.assinadoEm = o.assinado_em; f.arquivo = o.arquivo_url; f.obsInterna = o.observacao_interna; f.assinadoDannisEm = o.assinado_dannis_em || ""; try { f.vans = JSON.parse(o.vans_json || "[]"); } catch(e){ f.vans = []; } return f; }
function limpa_(v, max){ return String(v == null ? "" : v).replace(/[\u0000-\u001f]/g," ").trim().slice(0, max||200); }
function brl_(n){ return Number(n).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
function fmt_(iso){ return iso ? String(iso).split("-").reverse().join("/") : ""; }
function agora_(){ return Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd'T'HH:mm:ss"); }
function hoje_(){ return Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd"); }
function erro_(m, codigo){ const e = new Error(m); e.codigo = codigo; return e; }
function json_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* diagnóstico do WhatsApp: mostra no registro o que o CallMeBot respondeu (sem mostrar a chave) */
function diagnosticoZap(){
  const p = PropertiesService.getScriptProperties();
  const fone = p.getProperty("ZAP_DONO") || "+5519997781210", chave = p.getProperty("CALLMEBOT_CHAVE");
  Logger.log("Numero usado: " + fone + " | chave salva: " + (chave ? "sim (" + String(chave).length + " digitos)" : "NAO"));
  if (!chave) return;
  const url = "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(fone) + "&text=" + encodeURIComponent("✅ Teste Danni's Tur") + "&apikey=" + encodeURIComponent(chave);
  const r = UrlFetchApp.fetch(url, {muteHttpExceptions:true});
  Logger.log("Resposta " + r.getResponseCode() + ": " + r.getContentText().replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,400));
}
