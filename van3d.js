/* Van 3D da manutenção: a van da Danni's (a do vídeo/entrada do app) girando 360°.
   As rodas e o brilho no chão de cada eixo ficam na cor da situação (verde, amarelo, vermelho, cinza).
   Arraste pra girar com o dedo. Um renderizador só, reaproveitado a cada tela. */
import * as T from "./lib/three.module.min.js";

const W = 1.98, EF = 1.9, ET = -1.78, RR = .36;            // largura, eixo dianteiro, eixo traseiro, raio da roda
let R = null, cena, cam, van, alvo = null, ang = -.6, vel = 0, arrasto = null, ultMexe = 0, rodando = false, visivel = true, obs = null;
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

const FONTE = "Kanit, 'Arial Black', Arial, sans-serif";
function tela(w, h, desenha){ const c = document.createElement("canvas"); c.width = w; c.height = h; desenha(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  document.fonts?.load("800 40px Kanit").then(() => { const g = c.getContext("2d"); g.clearRect(0, 0, w, h); desenha(g, w, h); t.needsUpdate = true; }).catch(() => {});
  return t; }
const plano = (w, h, mat) => new T.Mesh(new T.PlaneGeometry(w, h), mat);
/* quadrilátero com os 4 cantos dados (a,b embaixo; c,d em cima) — pra peças inclinadas: para-brisa, logo do capô, faróis */
function quad(a, b, c, d, mat){
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return new T.Mesh(g, mat);
}
/* pontos ao longo de um trecho inclinado do perfil (x,y), afastados um pouco pra fora da lataria */
function noPerfil(p0, p1, t, off){ const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const s = nx < 0 && ny < 0 ? -1 : 1; return [p0[0] + dx * t + s * nx * off, p0[1] + dy * t + s * ny * off]; }
const placaFmt = p => /^[A-Z]{3}\d{4}$/.test(p) ? p.slice(0, 3) + "-" + p.slice(3) : p;

function placaTex(p){
  return tela(512, 168, (g, w, h) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.strokeStyle = "#111"; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#1a3ea8"; g.fillRect(10, 10, w - 20, 34); g.fillStyle = "#fff"; g.font = "bold 24px Arial"; g.textAlign = "center"; g.fillText("BRASIL", w / 2, 35);
    g.fillStyle = "#111"; g.font = "800 96px " + FONTE; g.fillText(placaFmt(p), w / 2, 140);
  });
}
function faixaTex(fret, comp, cx = .42, tam = .8){
  return tela(2048, Math.round(2048 * .43 / comp), (g, w, h) => {
    g.fillStyle = fret ? "#26324a" : "#ffc61a"; g.fillRect(0, 0, w, h);
    g.fillStyle = fret ? "#fff" : "#111"; g.font = `800 ${Math.round(h * tam)}px ${FONTE}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(fret ? "FRETAMENTO" : "ESCOLAR", w * cx, h * .54);
  });
}
function brilhoTex(cor){
  return tela(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, cor); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, w, w); });
}

/* estúdio simples pro reflexo da lataria (sem arquivos extras) */
function ambiente(rend){
  const s = new T.Scene(), m = c => new T.MeshBasicMaterial({color: c, side: T.BackSide});
  s.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), m(0x8f96a3)));
  const luz = (x, y, z, w, h, i) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(i, i, i)})); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); };
  luz(0, 12, 0, 16, 10, 4); luz(12, 4, 6, 6, 8, 2.4); luz(-12, 5, -4, 6, 6, 1.6); luz(0, 2, -14, 14, 3, 1.2);
  const chao = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({color: 0x3d4047})); chao.rotation.x = -Math.PI / 2; chao.position.y = -1; s.add(chao);
  const pm = new T.PMREMGenerator(rend), env = pm.fromScene(s, .02).texture; pm.dispose(); return env;
}

function montaVan(o){
  const g = new T.Group(), fret = o.tipo === "fretamento";
  const lata = new T.MeshPhysicalMaterial({color: fret ? 0xd3d8de : 0xf3f4f6, metalness: fret ? .4 : .15, roughness: .32, clearcoat: 1, clearcoatRoughness: .08});
  const preto = new T.MeshStandardMaterial({color: 0x1b1d22, roughness: .7});
  const vidro = new T.MeshPhysicalMaterial({color: 0x4a5b6e, metalness: .55, roughness: .06, clearcoat: 1, envMapIntensity: 1.4, side: T.DoubleSide});
  const cromo = new T.MeshStandardMaterial({color: 0xd9dde3, metalness: 1, roughness: .18});

  /* lataria: perfil lateral da Master (teto alto, para-brisa inclinado, capô curto) com os arcos das rodas */
  const s = new T.Shape();
  s.moveTo(-2.75, .42); s.lineTo(-2.75, 2.28); s.quadraticCurveTo(-2.75, 2.46, -2.56, 2.46);
  s.lineTo(.9, 2.46); s.quadraticCurveTo(1.12, 2.46, 1.2, 2.32);
  s.lineTo(1.93, 1.46); s.quadraticCurveTo(2.02, 1.37, 2.2, 1.33); s.lineTo(2.58, 1.22); s.quadraticCurveTo(2.76, 1.15, 2.79, .96);
  s.lineTo(2.8, .42); s.lineTo(EF + .47, .42); s.absarc(EF, .42, .47, 0, Math.PI, false);
  s.lineTo(ET + .47, .42); s.absarc(ET, .42, .47, 0, Math.PI, false); s.lineTo(-2.75, .42);
  const corpo = new T.Mesh(new T.ExtrudeGeometry(s, {depth: W - .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 4, curveSegments: 24}), lata);
  corpo.position.z = -(W - .12) / 2; g.add(corpo);
  const fora = W / 2 + .004;                                              // face lateral (com o chanfro)

  /* para-brisa e janelas */
  { const A = [1.2, 2.32], B = [1.93, 1.46], z = W / 2 - .15, lo = noPerfil(A, B, .95, .066), hi = noPerfil(A, B, .05, .066);
    g.add(quad([lo[0], lo[1], z], [lo[0], lo[1], -z], [hi[0], hi[1], -z], [hi[0], hi[1], z], vidro)); }
  const janela = pts => { const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); return new T.ShapeGeometry(sh); };
  const vidros = [janela([[.28, 1.52], [.28, 2.24], [1.12, 2.24], [1.72, 1.52]]),
    janela([[-.98, 1.52], [-.98, 2.24], [.08, 2.24], [.08, 1.52]]), janela([[-2.5, 1.52], [-2.5, 2.24], [-1.14, 2.24], [-1.14, 1.52]])];
  [1, -1].forEach(ld => vidros.forEach(vg => { const m = new T.Mesh(vg, vidro); m.position.z = ld * fora; if (ld < 0) m.rotation.y = Math.PI, m.scale.x = -1; g.add(m); }));
  [.44, -.44].forEach(z => { const m = plano(.78, .62, vidro); m.position.set(-2.815, 1.92, z); m.rotation.y = -Math.PI / 2; g.add(m); });

  /* faixa ESCOLAR (ou FRETAMENTO) dos dois lados e atrás */
  const comp = 4.75, fx = faixaTex(fret, comp), mf = new T.MeshStandardMaterial({map: fx, roughness: .45});
  [1, -1].forEach(ld => { const f = plano(comp, .43, mf); f.position.set(-.38, 1.17, ld * (fora + .001)); if (ld < 0) f.rotation.y = Math.PI; g.add(f); });
  const ft = plano(W - .2, .38, new T.MeshStandardMaterial({map: faixaTex(fret, W - .2, .5, fret ? .5 : .62), roughness: .45})); ft.position.set(-2.817, 1.2, 0); ft.rotation.y = -Math.PI / 2; g.add(ft);

  /* frisos das portas, saias e para-choques escuros */
  [[.2, 1.95], [-1.05, 1.95], [-2.55, 1.9]].forEach(([x, h]) => [1, -1].forEach(ld => { const l = plano(.018, h - .5, preto); l.position.set(x, .5 + (h - .5) / 2 + .02, ld * (fora + .002)); if (ld < 0) l.rotation.y = Math.PI; g.add(l); }));
  const caixa = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  caixa(.3, .46, W + .1, 2.72, .62, 0, preto); caixa(.22, .36, W + .1, -2.76, .58, 0, preto);
  [[EF + .47, 2.6], [ET + .47, EF - .47], [-2.75, ET - .47]].forEach(([a, b]) => caixa(b - a, .2, W + .14, (a + b) / 2, .5, 0, preto));
  caixa(.03, .3, 1.3, 2.865, .99, 0, new T.MeshStandardMaterial({color: 0x23262c, roughness: .4}));           // grade
  [-.1, 0, .1].forEach(dy => caixa(.03, .02, 1.25, 2.875, .99 + dy, 0, cromo));

  /* faróis, lanternas, retrovisores */
  const farol = new T.MeshStandardMaterial({color: 0xeef6ff, emissive: 0xe6f1ff, emissiveIntensity: 1.3, roughness: .1, side: T.DoubleSide});
  { const A = [2.58, 1.22], B = [2.79, .96], casco = new T.MeshPhysicalMaterial({color: 0x1d2128, roughness: .15, clearcoat: 1, side: T.DoubleSide});
    const lado = (t0, t1, off, za, zb, m) => { const lo = noPerfil(A, B, t1, off), hi = noPerfil(A, B, t0, off);
      g.add(quad([lo[0], lo[1], zb], [lo[0], lo[1], za], [hi[0], hi[1], za], [hi[0], hi[1], zb], m)); };
    [[.36, .86], [-.86, -.36]].forEach(([z0, z1]) => lado(.08, .92, .14, z0, z1, casco));
    const lente = new T.MeshPhysicalMaterial({color: 0x8aa3bd, emissive: 0x41607f, emissiveIntensity: .6, roughness: .05, clearcoat: 1, side: T.DoubleSide});
    [[.44, .8], [-.8, -.44]].forEach(([z0, z1]) => lado(.2, .78, .15, z0, z1, lente));
    [[.52, .68], [-.68, -.52]].forEach(([z0, z1]) => lado(.33, .62, .16, z0, z1, farol));
  }
  const lant = new T.MeshStandardMaterial({color: 0xb3121b, emissive: 0x7a0a10, emissiveIntensity: .8, roughness: .2});
  [.9, -.9].forEach(z => caixa(.04, .62, .14, -2.825, 1.0, z, lant));
  [1, -1].forEach(ld => { caixa(.16, .05, .16, 1.42, 1.62, ld * 1.05, preto); caixa(.1, .3, .07, 1.42, 1.78, ld * 1.16, preto); });

  /* logo da Danni's no capô (elipse preta como na foto) e placas */
  const img = new Image(), desLogo = ctx => { ctx.clearRect(0, 0, 1024, 420); ctx.fillStyle = "#0d0d10"; ctx.beginPath(); ctx.ellipse(512, 210, 500, 200, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b9bec7"; ctx.lineWidth = 10; ctx.stroke(); if (img.complete && img.naturalWidth) ctx.drawImage(img, 162, 72, 700, 276); };
  const lt = tela(1024, 420, desLogo);
  img.onload = () => { desLogo(lt.image.getContext("2d")); lt.needsUpdate = true; };
  img.src = "img/logo-dannis-branco.png";
  { const A = [1.98, 1.4], B = [2.58, 1.22], fr = noPerfil(A, B, .97, .07), tr = noPerfil(A, B, .1, .07), z = .52;
    g.add(quad([fr[0], fr[1], z], [fr[0], fr[1], -z], [tr[0], tr[1], -z], [tr[0], tr[1], z], new T.MeshStandardMaterial({map: lt, transparent: true, roughness: .35, side: T.DoubleSide}))); }
  const pt = placaTex(o.placa), mp = new T.MeshStandardMaterial({map: pt, roughness: .4});
  const pf = plano(.46, .15, mp); pf.position.set(2.875, .62, 0); pf.rotation.y = Math.PI / 2; g.add(pf);
  const pr = plano(.46, .15, mp); pr.position.set(-2.875, .62, 0); pr.rotation.y = -Math.PI / 2; g.add(pr);

  /* rodas: pneu, roda de aço, calota e anel na cor da situação do eixo + brilho no chão */
  const pneu = new T.CylinderGeometry(RR, RR, .25, 40), aro = new T.CylinderGeometry(.22, .22, .255, 32), cal = new T.CylinderGeometry(.1, .1, .262, 24);
  const borr = new T.MeshStandardMaterial({color: 0x15161a, roughness: .88}), aco = new T.MeshStandardMaterial({color: 0x8d939c, metalness: .7, roughness: .35});
  g.userData.rodas = {};
  [["F", EF, o.cf], ["T", ET, o.ct]].forEach(([k, x, cor]) => {
    const mc = new T.MeshStandardMaterial({color: cor, emissive: cor, emissiveIntensity: .45, roughness: .3});
    const mb = new T.MeshBasicMaterial({map: brilhoTex(cor), transparent: true, depthWrite: false, opacity: .8});
    [1, -1].forEach(ld => { const r = new T.Group(); r.position.set(x, RR, ld * .89); r.rotation.x = Math.PI / 2;
      r.add(new T.Mesh(pneu, borr), new T.Mesh(aro, aco), new T.Mesh(cal, mc));
      const anel = new T.Mesh(new T.TorusGeometry(.225, .018, 10, 40), mc); anel.rotation.x = Math.PI / 2; anel.position.y = ld * .128; r.add(anel); g.add(r);
      const b = plano(1.3, 1.3, mb); b.rotation.x = -Math.PI / 2; b.position.set(x, .004, ld * .95); g.add(b); });
  });
  /* sombra macia */
  const sombra = plano(7.4, 3.4, new T.MeshBasicMaterial({map: tela(256, 256, (c, w, h) => { const r = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(20,16,30,.6)"); r.addColorStop(.6, "rgba(20,16,30,.25)"); r.addColorStop(1, "rgba(20,16,30,0)"); c.fillStyle = r; c.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false}));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = .002; g.add(sombra);
  g.position.x = 0; return g;
}

function quadro(t){
  if (!rodando) return;
  requestAnimationFrame(quadro);
  if (!R || !alvo || !alvo.isConnected){ parar(); return; }
  if (!visivel || document.hidden) return;
  const agora = performance.now();
  if (arrasto) {}
  else if (Math.abs(vel) > .0005){ ang += vel; vel *= .94; }
  else if (!calmo && agora - ultMexe > 2200) ang += .0075;
  van.rotation.y = ang;
  const w = alvo.clientWidth, h = alvo.clientHeight;
  if (R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())){ R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); enquadra(w / h); }
  R.render(cena, cam);
}
function enquadra(asp){ const d = asp < 1.3 ? 13.2 : 11; cam.position.set(0, 3.1, d); cam.lookAt(0, 1.05, 0); }
function parar(){ rodando = false; }

export function montar(el, o){
  try {
    if (!R){
      R = new T.WebGLRenderer({antialias: true, alpha: true, powerPreference: "low-power"});
      R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = T.SRGBColorSpace;
      cena = new T.Scene(); cena.environment = ambiente(R);
      const sol = new T.DirectionalLight(0xffffff, 1.6); sol.position.set(4, 8, 5); cena.add(sol, new T.HemisphereLight(0xffffff, 0x554466, .5));
      cam = new T.PerspectiveCamera(26, 2, .1, 60);
      const c = R.domElement; c.style.cssText = "width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab";
      c.addEventListener("pointerdown", ev => { arrasto = {x: ev.clientX, a: ang, t: performance.now()}; vel = 0; c.style.cursor = "grabbing"; });
      addEventListener("pointermove", ev => { if (!arrasto) return; const na = arrasto.a + (ev.clientX - arrasto.x) * .012; vel = (na - ang) * .6; ang = na; ultMexe = performance.now(); });
      addEventListener("pointerup", () => { if (arrasto){ arrasto = null; ultMexe = performance.now(); c.style.cursor = "grab"; } });
      addEventListener("pointercancel", () => { arrasto = null; });
      obs = new IntersectionObserver(es => es.forEach(e => visivel = e.isIntersecting));
    }
    const chave = [o.placa, o.tipo, o.cf, o.ct].join("|");
    if (!van || van.userData.chave !== chave){
      if (van){ cena.remove(van); van.traverse(m => { m.geometry?.dispose(); [].concat(m.material || []).forEach(x => { x.map?.dispose(); x.dispose(); }); }); }
      van = montaVan(o); van.userData.chave = chave; cena.add(van);
    }
    alvo = el; el.querySelector(".mn-3d-fb")?.remove(); el.prepend(R.domElement); el.classList.add("ok");
    obs.disconnect(); obs.observe(el); visivel = true;
    if (!rodando){ rodando = true; requestAnimationFrame(quadro); }
    return true;
  } catch(x){ return false; }
}
export const _teste = {set angulo(a){ ang = a; vel = 0; ultMexe = performance.now(); }};
