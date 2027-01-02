// HUKI: luzes de aeroporto e de aeronave, rastro dos motores e nuvens. Cada efeito pode ser desligado.
(() => {
  const C = () => Cesium, rad = Math.PI / 180;
  const cfg = { aeroporto: true, aviao: true, farois: true, rastro: true, nuvens: true, rastroSempre: false };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('huki.fx'))); } catch {}
  // Coordenadas do GLB (nariz em -X, +Z = esquerda), medidas em cada modelo
  const AV = {
    'b777.glb': { ponta: [12, 2, 32.2], cauda: [36.6, 1, 0], topo: 3.2, baixo: -3.2, motor: [-3.8, -2.8, 9.6], farol: [-7, -2.6, 4], taxi: [-31.3, -3.6, 0], logo: [30, 5, 2] },
    'b777-200.glb': { ponta: [9.8, 2.7, 30.4], cauda: [31.6, 1.5, 0], topo: 4.1, baixo: -2.6, motor: [-3.3, -2.2, 9.75], farol: [-8, -1.3, 3.5], taxi: [-25.4, -3.4, 0], logo: [27, 6, 1.5] },
    'legacy500.glb': { ponta: [2.8, -.5, 7.85], cauda: [10.4, 2.9, 0], topo: .65, baixo: -2.6, motor: [6.7, -.4, 1.8], farol: [-1.2, -2.1, 1.2], taxi: [-8, -2.4, 0], logo: [8, 1.6, .9] },
    '737-MAX-7.glb': { ponta: [6.9, .2, 18.1], cauda: [19.4, 2.2, 0], topo: 2.3, baixo: -1.9, motor: [.2, -1.4, 5.15], farol: [-3, -.9, 2.3], taxi: [-12.5, -1.8, 0], logo: [17, 3, 4] },
    '737-MAX-10.glb': { ponta: [6.9, .2, 18.1], cauda: [23.3, 2.2, 0], topo: 2.3, baixo: -1.9, motor: [.2, -1.4, 5.15], farol: [-3, -.9, 2.3], taxi: [-16.8, -1.8, 0], logo: [21, 3, 4] },
    'b767.glb': { ponta: [11.9, 1.25, 23.9], cauda: [28, 2, 0], topo: 3, baixo: -2.45, motor: [3, -3, 7.1], farol: [-4, -1.6, 3], taxi: [-13.4, -2.6, 0], logo: [23, 5, 5] },
    'e170.glb': { ponta: [4, 2.4, 12.8], cauda: [15, 1.5, 0], topo: 1.9, baixo: -1.5, motor: [-1, -1.05, 4.05], farol: [-3, -.7, 2], taxi: [-10.5, -1.3, 0], logo: [13, 2.5, 3] } };

  const espera = setInterval(() => { if (typeof Globo !== 'undefined' && Globo.viewer) { clearInterval(espera); iniciar(Globo.viewer); } }, 500);
  function iniciar(v) {
    const cena = v.scene, orig = Cesium.Model.fromGltfAsync; // anota qual GLB cada modelo usa
    Cesium.Model.fromGltfAsync = async function (o) { const m = await orig.call(this, o); m.hukiGlb = o.huki || o.url; return m; };
    const cor = s => Cesium.Color.fromCssColorString(s);
    const solEm = p => { const s = cena.context.uniformState.sunDirectionWC; return s ? Cesium.Cartesian3.dot(s, Cesium.Cartesian3.normalize(p, new Cesium.Cartesian3())) : 1; };
    const noite = () => Math.max(0, Math.min(1, (.1 - solEm(v.camera.positionWC)) / .18));

    // ---------- Aeroporto ----------
    const pista = cena.primitives.add(new Cesium.PointPrimitiveCollection());
    let cabeceiras = [], feito = '', ocupado = false;
    const escala = new Cesium.NearFarScalar(150, 1.5, 9000, .45);
    async function aeroporto() {
      const c = v.camera.positionCartographic; if (ocupado || !cfg.aeroporto || c.height > 9000) return;
      const cache = await caches.open('huki-infra'); let els, url;
      for (const r of await cache.keys()) { if (!r.url.includes('/osm/')) continue;
        const e = (await (await cache.match(r)).json()).elements, g = e.find(x => x.geometry)?.geometry[0];
        if (g && Math.hypot(g.lat - c.latitude / rad, g.lon - c.longitude / rad) < .08) { els = e; url = r.url; break; } }
      if (!els || url === feito) return; ocupado = true;
      try {
        const luzes = [], cabs = [];
        const add = (lon, lat, tom, tam, cab) => { if (luzes.length < 3500) luzes.push({ lon, lat, tom, tam, cab }); };
        for (const w of els) {
          const t = w.tags?.aeroway, g = w.geometry;
          if (w.type === 'node' && t === 'parking_position') add(w.lon, w.lat, '#ffd9a0', 4);
          if (!g || !/^(runway|taxiway|parking_position)$/.test(t)) continue;
          const larg = parseFloat(w.tags.width), k = 111320 * Math.cos(g[0].lat * rad);
          let feitoM = 0, total = 0;
          const seg = g.slice(1).map((b, i) => { const a = g[i], dx = (b.lon - a.lon) * k, dy = (b.lat - a.lat) * 111320, L = Math.hypot(dx, dy) || 1; total += L; return { a, b, dx: dx / L, dy: dy / L, L }; });
          const passo = t === 'runway' ? 60 : 30;
          let prox = 0;
          for (const s of seg) {
            for (; prox <= feitoM + s.L; prox += passo) {
              const f = (prox - feitoM) / s.L, lon = s.a.lon + (s.b.lon - s.a.lon) * f, lat = s.a.lat + (s.b.lat - s.a.lat) * f;
              const lado = m => add(lon + s.dy * m / k, lat - s.dx * m / 111320, t === 'runway' ? (total - prox < 600 || prox < 600 ? '#ffd23a' : '#ffffff') : '#2d6bff', t === 'runway' ? 5 : 3.5);
              if (larg && t !== 'parking_position') { lado(larg / 2); lado(-larg / 2); }
              else if (t === 'taxiway') add(lon, lat, '#39ff88', 3); // sem largura: só eixo
            }
            feitoM += s.L;
          }
          if (t === 'runway' && larg && total > 500) for (const [p, s, sinal] of [[g[0], seg[0], 1], [g.at(-1), seg.at(-1), -1]])
            for (let i = -4; i <= 4; i++) add(p.lon + s.dy * i * larg / 9 / k, p.lat - s.dx * i * larg / 9 / 111320, '#00ff66', 6, { p, dx: s.dx * sinal, dy: s.dy * sinal, k });
        }
        const alt = await Cesium.sampleTerrainMostDetailed(v.terrainProvider, luzes.map(l => Cesium.Cartographic.fromDegrees(l.lon, l.lat)));
        pista.removeAll(); cabeceiras = [];
        luzes.forEach((l, i) => { const p = pista.add({ position: Cesium.Cartesian3.fromDegrees(l.lon, l.lat, alt[i].height + .6), color: cor(l.tom), pixelSize: l.tam, scaleByDistance: escala }); if (l.cab) cabeceiras.push([p, l.cab]); });
        feito = url;
      } finally { ocupado = false; }
    }

    // ---------- Aeronave, rastro e faróis ----------
    const luzAv = cena.primitives.add(new Cesium.PointPrimitiveCollection()), linhas = cena.primitives.add(new Cesium.PolylineCollection());
    let modelo, pontos = {}, hist = [[], []], fios = [], farol = null;
    const local = ([x, y, z]) => Cesium.Matrix4.multiplyByPoint(modelo.modelMatrix, new Cesium.Cartesian3(x, -z, y), new Cesium.Cartesian3());
    const esp = ([x, y, z]) => [x, y, -z];
    function montar(a) {
      luzAv.removeAll(); linhas.removeAll(); hist = [[], []];
      const L = (nome, pos, tom, tam) => pontos[nome] = { pos, p: luzAv.add({ position: Cesium.Cartesian3.ZERO, color: cor(tom), pixelSize: tam, scaleByDistance: new Cesium.NearFarScalar(30, 1.4, 6000, .4) }) };
      pontos = {};
      L('navE', a.ponta, '#ff2a1a', 7); L('navD', esp(a.ponta), '#18ff5a', 7); L('cauda', a.cauda, '#ffffff', 5);
      L('strE', [a.ponta[0] + .4, a.ponta[1], a.ponta[2]], '#ffffff', 14); L('strD', [a.ponta[0] + .4, a.ponta[1], -a.ponta[2]], '#ffffff', 14);
      L('beaT', [0, a.topo, 0], '#ff1500', 11); L('beaB', [0, a.baixo, 0], '#ff1500', 11);
      L('farE', a.farol, '#fff6d8', 12); L('farD', esp(a.farol), '#fff6d8', 12); L('taxi', a.taxi, '#fff6d8', 9);
      L('logE', a.logo, '#ffe9bd', 4); L('logD', esp(a.logo), '#ffe9bd', 4);
      fios = [0, 1].map(() => [.55, .38, .22, .08].map(al => linhas.add({ show: false, width: 7, positions: [], material: Cesium.Material.fromType('PolylineGlow', { glowPower: .5, color: Cesium.Color.WHITE.withAlpha(al) }) })));
    }
    cena.preRender.addEventListener(() => {
      let m; for (let i = cena.primitives.length - 1; i >= 0; i--) { const p = cena.primitives.get(i); if (p.hukiGlb) { m = p; break; } }
      const a = m && AV[m.hukiGlb];
      if (m !== modelo) { modelo = a ? m : undefined; if (modelo) montar(a); else { luzAv.removeAll(); linhas.removeAll(); farol = null; } }
      if (!modelo) return;
      const t = performance.now() % 1400, n = noite(), pos = local([0, 0, 0]);
      const alt = Cesium.Cartographic.fromCartesian(pos)?.height || 0;
      for (const [nome, l] of Object.entries(pontos)) {
        l.p.position = local(l.pos);
        l.p.show = cfg.aviao && (nome.startsWith('str') ? t < 50 || (t > 150 && t < 200) : nome.startsWith('bea') ? t > 600 && t < 720
          : /far|taxi/.test(nome) ? cfg.farois : nome.startsWith('log') ? n > .3 && alt < 4000 : true);
      }
      const frente = Cesium.Cartesian3.normalize(Cesium.Cartesian3.subtract(local([-10, -1.6, 0]), pos, new Cesium.Cartesian3()), new Cesium.Cartesian3());
      farol = cfg.farois && n > .1 ? { pos: local(a.taxi), dir: frente, forca: n } : null;
    });
    setInterval(() => { // rastro: histórico do ponto de saída de cada motor
      if (!modelo) return;
      const a = AV[modelo.hukiGlb], agora = Date.now(), alt = Cesium.Cartographic.fromCartesian(local([0, 0, 0]))?.height || 0;
      [a.motor, esp(a.motor)].forEach((mot, i) => {
        const h = hist[i], p = local(mot), ult = h.at(-1);
        if (cfg.rastro && (cfg.rastroSempre || alt > 7600) && (!ult || Cesium.Cartesian3.distance(ult.p, p) > 25)) h.push({ p, t: agora });
        while (h.length && (agora - h[0].t > 40000 || h.length > 160)) h.shift();
        fios[i].forEach((fio, f) => { // 0 = trecho mais novo e opaco
          const fim = Math.ceil(h.length * (1 - f / 4)), ini = Math.max(0, Math.floor(h.length * (1 - (f + 1) / 4)));
          const trecho = h.slice(ini, fim + 1).map(x => x.p); if (!f && h.length) trecho.push(p);
          fio.show = cfg.rastro && trecho.length > 1; if (fio.show) { fio.positions = trecho; fio.width = 5 + f * 3; }
        });
      });
    }, 150);
    // Faróis que iluminam o chão e os prédios à frente (um passe de shader, só à noite)
    const ver = p => Cesium.Matrix4.multiplyByPoint(v.camera.viewMatrix, p, new Cesium.Cartesian3()), zero = new Cesium.Cartesian3(0, 0, -1);
    const luz = cena.postProcessStages.add(new Cesium.PostProcessStage({ fragmentShader: `
      uniform sampler2D colorTexture; uniform sampler2D depthTexture; uniform vec3 pos; uniform vec3 dir; uniform float forca; in vec2 v_textureCoordinates;
      void main() {
        vec4 c = texture(colorTexture, v_textureCoordinates);
        float d = czm_readDepth(depthTexture, v_textureCoordinates);
        if (d < 1.0) {
          vec4 e = czm_windowToEyeCoordinates(gl_FragCoord.xy, d); vec3 L = e.xyz / e.w - pos; float r = length(L);
          float cone = smoothstep(.88, .98, dot(L / r, dir)) * (1. - smoothstep(60., 320., r)) * smoothstep(6., 18., r);
          c.rgb += (c.rgb * 2.5 + .05) * vec3(1., .96, .86) * cone * forca;
        }
        out_FragColor = c;
      }`, uniforms: {
      pos: () => farol ? ver(farol.pos) : zero, forca: () => farol ? farol.forca : 0,
      dir: () => farol ? Cesium.Cartesian3.normalize(Cesium.Matrix4.multiplyByPointAsVector(v.camera.viewMatrix, farol.dir, new Cesium.Cartesian3()), new Cesium.Cartesian3()) : zero } }));

    // ---------- Nuvens: grupos de "tufos" (o CloudCollection do Cesium derruba a renderização) ----------
    const nuvens = cena.primitives.add(new Cesium.BillboardCollection());
    const tufo = document.createElement('canvas'); tufo.width = tufo.height = 128;
    { const x = tufo.getContext('2d'); for (let i = 0; i < 26; i++) {
        const a = i * 2.4, r = 6 + i * 1.3, px = 64 + Math.cos(a) * r, py = 66 + Math.sin(a) * r * .55, g = x.createRadialGradient(px, py - 4, 0, px, py, 26);
        g.addColorStop(0, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(205,215,228,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } }
    let celula = '';
    const acaso = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
    function ceu() {
      const c = v.camera.positionCartographic, P = .12, i0 = Math.floor(c.latitude / rad / P), j0 = Math.floor(c.longitude / rad / P);
      nuvens.show = cfg.nuvens && c.height < 40000; if (!nuvens.show) return;
      const tom = .25 + .75 * Math.max(0, Math.min(1, solEm(v.camera.positionWC) * 3 + .4));
      if (celula !== i0 + ',' + j0) { celula = i0 + ',' + j0; nuvens.removeAll();
        for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (let k = 0; k < 2; k++) {
          if (acaso(i, j, k) < .4) continue;
          const lat = (i + acaso(i, j, k + 1)) * P, lon = (j + acaso(i, j, k + 2)) * P, base = 1900 + acaso(i, j, k + 3) * 1600;
          for (let t = 0; t < 6; t++) {
            const larg = 500 + acaso(i, j, t + 20) * 700;
            nuvens.add({ image: tufo, sizeInMeters: true, width: larg, height: larg * .65,
              position: Cesium.Cartesian3.fromDegrees(lon + (acaso(i, t, k) - .5) * .012, lat + (acaso(t, j, k) - .5) * .012, base + acaso(i, t, j) * 220) });
          }
        } }
      for (let i = 0; i < nuvens.length; i++) nuvens.get(i).color = new Cesium.Color(tom, tom, tom * 1.03, .85);
    }
    setInterval(() => {
      const n = noite(), cam = v.camera.positionCartographic;
      pista.show = cfg.aeroporto && n > .05; pista.blendOption = Cesium.BlendOption.TRANSLUCENT;
      for (const [p, k] of cabeceiras) { // verde para quem se aproxima, vermelha para quem está na pista
        const fora = (cam.longitude / rad - k.p.lon) * k.k * k.dx + (cam.latitude / rad - k.p.lat) * 111320 * k.dy < 0;
        p.color = fora ? Cesium.Color.LIME : Cesium.Color.RED; }
      luz.enabled = !!farol;
    }, 500);
    setInterval(ceu, 2000);
    setInterval(() => aeroporto().catch(console.error), 4000);

    // ---------- Menu ----------
    const d = document.createElement('dialog'); d.style.cssText = 'color:#fff;background:#111;border:1px solid #555;border-radius:10px;width:min(90vw,320px)';
    for (const [k, n] of [['aeroporto', 'Luzes do aeroporto'], ['aviao', 'Luzes da aeronave'], ['farois', 'Faróis de pouso e táxi'], ['rastro', 'Rastro dos motores'], ['rastroSempre', 'Rastro em qualquer altitude'], ['nuvens', 'Nuvens']]) {
      const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.checked = cfg[k];
      i.onchange = () => { cfg[k] = i.checked; if (k === 'aeroporto') feito = ''; try { localStorage.setItem('huki.fx', JSON.stringify(cfg)); } catch {} };
      l.style.cssText = 'display:flex;gap:10px;padding:9px'; l.append(i, n); d.append(l); }
    const f = document.createElement('button'); f.textContent = 'Fechar'; f.onclick = () => d.close(); d.append(f); document.body.append(d);
    const b = document.createElement('button'); b.textContent = 'EFEITOS'; b.onclick = () => d.showModal(); document.querySelector('#itens')?.prepend(b);
  }
})();
