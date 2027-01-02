// Caixa-preta: grava o voo, salva em JSON, faz replay e continua um voo perdido.
// Carregar depois de pilot.js e das aeronaves.
(() => {
  const P = window.HUKI_PILOTO; if (!P) return;
  const PASSO = .5, MAX = 14400; // 2 h de voo
  const NUM = ['lat', 'lon', 'h', 'v', 'hdg', 'gama', 'pitch', 'bank', 'n'], CMD = ['manete', 'flap', 'spoiler', 'trem', 'motor', 'freio'];
  const ler = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const gravar = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch {} };
  const valido = x => x && x.formato === 'huki-voo' && x.versao === 1 && typeof x.aviao === 'string' && Array.isArray(x.quadros) && x.quadros.length > 0 &&
    x.quadros.length <= MAX && x.quadros.every(q => Array.isArray(q) && q.length === NUM.length + CMD.length && q.every(Number.isFinite));

  // O voo da sessão anterior (inclusive o que caiu) fica guardado à parte
  const sobra = ler('huki.voo'), ponta = ler('huki.voo.ponta');
  if (valido(sobra)) {
    if (ponta && ponta.inicio === sobra.inicio) sobra.quadros.push(ponta.q);
    if (valido(sobra)) gravar('huki.voo.ultimo', sobra);
  }

  let voo = null, rep = null, conta = 0, carregando = false;
  function foto(e) {
    const r = x => Math.round(x * 1e8) / 1e8;
    return [...NUM.map(k => r(e.s[k])), ...CMD.map(k => +e.ctl[k])];
  }
  function salvarAgora() { if (voo && voo.quadros.length > 4) gravar('huki.voo', voo); }
  setInterval(() => {
    const e = P.estado();
    if (!e) { if (voo) salvarAgora(); if (!carregando) voo = null; return; }
    if (rep || carregando || document.hidden) return;
    if (!voo || voo.aviao !== e.av.id) voo = { formato: 'huki-voo', versao: 1, aviao: e.av.id, inicio: new Date().toISOString(), intervalo: PASSO, quadros: [] };
    const q = foto(e), u = voo.quadros.at(-1);
    if (u && u.every((x, i) => x === q[i])) return; // parado ou em pausa
    voo.quadros.push(q); if (voo.quadros.length > MAX) voo.quadros.shift();
    conta++;
    if (conta % 6 === 0) gravar('huki.voo.ponta', { inicio: voo.inicio, q });
    if (conta % 60 === 0 || voo.quadros.length === 5) salvarAgora();
  }, PASSO * 1000);
  addEventListener('pagehide', salvarAgora);
  document.addEventListener('visibilitychange', () => { if (document.hidden) salvarAgora(); });

  function aplicar(e, a, b = a, f = 0) {
    NUM.forEach((k, i) => {
      let d = b[i] - a[i];
      if (k === 'hdg') d = Math.atan2(Math.sin(d), Math.cos(d));
      e.s[k] = a[i] + d * f;
    });
    CMD.forEach((k, i) => { const x = a[NUM.length + i]; e.ctl[k] = k === 'manete' || k === 'flap' ? x : !!x; });
    const man = document.querySelector('#man'); if (man) man.value = e.ctl.manete;
  }

  // Cria o avião no ponto do quadro q e devolve o estado do jogo
  async function nascer(dados, q) {
    const a = P.frota.find(x => x.id === dados.aviao);
    if (!a) throw new Error('Este avião não existe mais no jogo.');
    const g = 180 / Math.PI, antes = P.estado()?.modelo;
    await P.nascer(a, q[0] * g, q[1] * g, q[4] * g);
    const e = P.estado();
    if (!e || e.modelo === antes || e.av !== a) throw new Error('Não consegui abrir o voo. Abra o mundo 3D e tente de novo.');
    aplicar(e, q); return e;
  }

  const el = (tag, txt, pai, css) => { const x = document.createElement(tag); x.textContent = txt || ''; if (css) x.style.cssText = css; pai?.append(x); return x; };
  const BT = 'padding:10px 12px;margin:3px;color:#fff;background:#182433;border:1px solid #456;border-radius:8px;font-size:13px';
  const bt = (txt, pai, f, css = BT) => { const b = el('button', txt, pai, css); b.onclick = () => f(b); return b; };

  function pararReplay() {
    if (!rep) return;
    Globo.viewer.scene.preRender.removeEventListener(rep.tick); rep.barra.remove(); rep = null; voo = null;
  }

  async function replay(dados) {
    pararReplay(); carregando = true;
    try { await nascer(dados, dados.quadros[0]); } finally { carregando = false; }
    const q = dados.quadros, fim = q.length - 1;
    const barra = el('div', '', document.body, 'position:fixed;z-index:8;left:50%;translate:-50%;top:calc(110px + env(safe-area-inset-top));background:#0b1119dd;color:#fff;border-radius:10px;padding:6px;width:min(94vw,420px);text-align:center');
    const linha = el('input', '', barra, 'width:100%'); Object.assign(linha, { type: 'range', min: 0, max: fim, step: .01, value: 0 });
    const r = rep = { barra, pos: 0, vel: 1, rodando: true, antes: performance.now() };
    const play = bt('Pausar', barra, () => { r.rodando = !r.rodando; if (r.rodando && r.pos >= fim) r.pos = 0; play.textContent = r.rodando ? 'Pausar' : 'Tocar'; });
    bt('1×', barra, b => { r.vel = r.vel === 1 ? 4 : r.vel === 4 ? 16 : 1; b.textContent = r.vel + '×'; });
    bt('Assumir', barra, () => pararReplay()); bt('Fechar', barra, () => { pararReplay(); document.querySelector('#pl') && [...document.querySelectorAll('#cmd button')].find(b => b.textContent === 'Sair')?.click(); });
    linha.oninput = () => r.pos = +linha.value;
    r.tick = () => {
      const e = P.estado(); if (!e) return pararReplay();
      const t = performance.now(), dt = Math.min(.1, (t - r.antes) / 1000); r.antes = t;
      if (r.rodando) { r.pos = Math.min(fim, r.pos + dt * r.vel / PASSO); linha.value = r.pos; if (r.pos >= fim) { r.rodando = false; play.textContent = 'Tocar'; } }
      const i = Math.floor(r.pos); aplicar(e, q[i], q[Math.min(fim, i + 1)], r.pos - i);
    };
    Globo.viewer.scene.preRender.addEventListener(r.tick);
  }

  async function continuar(dados) {
    pararReplay(); carregando = true;
    try {
      const e = await nascer(dados, dados.quadros.at(-1));
      // entra em pausa para dar tempo de pegar os comandos
      [...document.querySelectorAll('#cmd button')].find(b => b.textContent === 'Pausa')?.click();
      voo = { ...dados, inicio: new Date().toISOString(), quadros: dados.quadros.slice() };
      aviso('Voo restaurado. Toque em Pausa para continuar.');
    } finally { carregando = false; }
  }

  function baixar(dados) {
    const a = el('a', '', document.body);
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
    a.download = `voo-HUKI-${dados.aviao}-${dados.inicio.slice(0, 19).replace(/[T:]/g, '-')}.json`;
    a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  function aviso(txt) {
    const o = el('output', txt, document.body, 'position:fixed;z-index:99;left:50%;translate:-50%;bottom:210px;background:#101d2d;color:#fff;border:1px solid #456;border-radius:8px;padding:8px 12px;font:13px system-ui;width:max-content;max-width:90vw');
    setTimeout(() => o.remove(), 6000);
  }

  const janela = el('dialog', '', document.body, 'color:#fff;background:#0b1119;border:1px solid #456;border-radius:12px;width:min(92vw,380px);max-height:80vh');
  function abrir() {
    janela.textContent = ''; el('h3', 'Voos salvos', janela);
    const msg = el('p', '');
    const tempo = d => { const s = Math.round(d.quadros.length * PASSO); return `${Math.floor(s / 60)} min ${s % 60} s`; };
    const opcoes = (titulo, d) => {
      el('p', `${titulo}: ${P.frota.find(a => a.id === d.aviao)?.nome || d.aviao}, ${tempo(d)}`, janela);
      const vai = f => async () => { janela.close(); try { await f(d); } catch (e) { alert(e.message); } };
      bt('Continuar daqui', janela, vai(continuar)); bt('Replay', janela, vai(replay)); bt('Baixar JSON', janela, () => baixar(d));
    };
    if (valido(voo) && voo.quadros.length > 4) opcoes('Voo atual', voo);
    const ultimo = ler('huki.voo.ultimo'); if (valido(ultimo)) opcoes('Último voo', ultimo);
    el('p', 'Abrir um arquivo de voo:', janela);
    const arq = el('input', '', janela, 'width:100%'); arq.type = 'file'; arq.accept = '.json,application/json';
    arq.onchange = async () => {
      try {
        const f = arq.files[0]; if (f.size > 5e6) throw 0;
        const d = JSON.parse(await f.text()); if (!valido(d)) throw 0;
        d.inicio = String(d.inicio || new Date().toISOString());
        opcoes('Arquivo', d); msg.textContent = 'Arquivo aberto.'; janela.append(msg);
      } catch { msg.textContent = 'Esse arquivo não é um voo HUKI válido.'; janela.append(msg); }
    };
    bt('Fechar', janela, () => janela.close()); janela.showModal();
  }

  for (const p of ['.hk-cartoes', '#itens']) { const alvo = document.querySelector(p); if (alvo) el('button', 'VOOS SALVOS', alvo).onclick = abrir; }
  window.HUKI_VOO = { abrir };
})();
