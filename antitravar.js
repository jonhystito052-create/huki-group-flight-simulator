// Anti-travamento: otimiza o globo, recupera erros do 3D e liga o Modo Leve depois de uma queda.
// Carregar logo depois do globo.js.
(() => {
  const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const gravar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

  // "vivo" só fica gravado enquanto o jogo está na tela. Se sobrou, a aba caiu.
  const caiu = ler('huki.vivo') === '1';
  gravar('huki.vivo', null);
  if (caiu) gravar('huki.leve', '1');
  const leve = ler('huki.leve') === '1';
  let voando3d = false;
  const vivo = () => gravar('huki.vivo', voando3d && !document.hidden ? '1' : null);
  document.addEventListener('visibilitychange', vivo);
  addEventListener('pagehide', () => gravar('huki.vivo', null));
  addEventListener('pageshow', vivo);

  // Depois de uma queda: desliga tráfego e carros (dá para religar no menu)
  if (caiu) gravar('huki.trafego', JSON.stringify({ max: 0, carros: false }));

  function aviso(texto) {
    const o = document.createElement('output');
    o.textContent = texto;
    o.style.cssText = 'position:fixed;left:50%;translate:-50%;top:calc(8px + env(safe-area-inset-top));z-index:99;background:#101d2d;color:#fff;border:1px solid #456;border-radius:8px;padding:8px 12px;font:13px system-ui;max-width:90vw';
    document.body.append(o); setTimeout(() => o.remove(), 6000);
  }

  function recarregar() {
    let n = 0; try { n = +sessionStorage.getItem('huki.recargas') || 0; sessionStorage.setItem('huki.recargas', n + 1); } catch { n = 9; }
    gravar('huki.leve', '1'); gravar('huki.vivo', null);
    if (n < 2) location.reload(); else aviso('O 3D falhou várias vezes. Feche os outros apps e abra o site de novo.');
  }

  function proteger(v) {
    const cena = v.scene, globo = cena.globe;
    cena.msaaSamples = 1;                 // o padrão (4x) gasta muita memória no celular
    globo.tileCacheSize = leve ? 30 : 50;

    if (leve) {
      // resolução no máximo 75%, mesmo que outro script tente subir
      const proto = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(v), 'resolutionScale');
      Object.defineProperty(v, 'resolutionScale', { configurable: true, get: () => proto.get.call(v), set: x => proto.set.call(v, Math.min(x, .75)) });
      v.resolutionScale = .75;
      // terreno com menos detalhe
      let erro = Math.max(globo.maximumScreenSpaceError, 4);
      Object.defineProperty(globo, 'maximumScreenSpaceError', { configurable: true, get: () => erro, set: x => { erro = Math.max(x, 4); } });
      // sem efeitos de tela (cor, vinheta, faróis)
      const add = cena.postProcessStages.add.bind(cena.postProcessStages);
      cena.postProcessStages.add = s => { add(s); Object.defineProperty(s, 'enabled', { configurable: true, get: () => false, set: () => {} }); return s; };
    }

    // Erro no 3D (o Cesium para o desenho): religa em vez de congelar na tela de erro
    let erros = [];
    v.cesiumWidget.showErrorPanel = (_, __, e) => {
      console.error(e);
      const agora = Date.now(); erros = erros.filter(t => agora - t < 30000); erros.push(agora);
      if (erros.length > 3) return recarregar();
      aviso('O 3D falhou. Recuperando…');
      setTimeout(() => { v.useDefaultRenderLoop = true; }, 800);
    };
    // O aparelho tirou a placa de vídeo do site (falta de memória)
    v.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); recarregar(); });

    voando3d = true; vivo();
    if (caiu) aviso('O jogo fechou da última vez. Modo Leve ligado.');
  }

  if (typeof Globo !== 'undefined') {
    const iniciar = Globo.iniciar;
    Globo.iniciar = async function (...args) {
      const r = await iniciar.apply(this, args);
      try { proteger(this.viewer); } catch (e) { console.error(e); }
      return r;
    };
  }

  addEventListener('load', () => {
    for (const p of ['.hk-cartoes', '#itens']) {
      const alvo = document.querySelector(p); if (!alvo) continue;
      const b = document.createElement('button');
      b.textContent = 'MODO LEVE: ' + (leve ? 'sim' : 'não');
      b.onclick = () => { gravar('huki.leve', leve ? '0' : '1'); gravar('huki.vivo', null); location.reload(); };
      alvo.append(b);
    }
  });
})();
