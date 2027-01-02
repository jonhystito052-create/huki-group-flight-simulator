// Boeing 777-200ER, motores PW4090 (livery branca). Trem com sequência de portas, flaps Fowler discretos, spoilers e fans.
// Motor: sons SINTETIZADOS (pw4090-*.wav), não são gravação real. Flaps e trem: os do b777.
(() => {
  // p: pivô, e: eixo, a: ângulo máximo, d: deslocamento máximo (coordenadas do GLB)
  const PECAS = {"trem_nariz":{"p":[-25.3,-1.05,0.0],"e":[-0.0,0.0,1.0],"a":1.65806,"d":[-0.0,-0.4409,0.0],"tipo":"trem"},"trem_esq":{"p":[0.45,-1.0,5.13],"e":[-1.0,0.0,0.0],"a":1.48353,"d":[-0.0,-0.003,0.0],"tipo":"trem"},"trem_dir":{"p":[0.45,-1.0,-5.13],"e":[-1.0,0.0,0.0],"a":-1.48353,"d":[-0.0,-0.003,0.0],"tipo":"trem"},"porta_principal_esq":{"p":[2.74,-2.5065,0.75],"e":[-1.0,0.0,0.0],"a":-1.43117,"d":[-0.0,0.0,0.0],"tipo":"porta"},"porta_nariz_frente_esq":{"p":[-27.42,-1.7401,0.66],"e":[-0.96638,0.25713,0.0],"a":1.53589,"d":[-0.0,0.0,0.0],"tipo":"porta"},"porta_nariz_tras_esq":{"p":[-25.65,-2.0115,0.7],"e":[-0.98785,0.15544,0.0],"a":1.53589,"d":[-0.0,0.0,0.0],"tipo":"porta_fixa"},"porta_principal_dir":{"p":[2.74,-2.5065,-0.75],"e":[-1.0,0.0,0.0],"a":1.43117,"d":[-0.0,0.0,0.0],"tipo":"porta"},"porta_nariz_frente_dir":{"p":[-27.42,-1.7401,-0.66],"e":[-0.96638,0.25713,0.0],"a":-1.53589,"d":[-0.0,0.0,0.0],"tipo":"porta"},"porta_nariz_tras_dir":{"p":[-25.65,-2.0115,-0.7],"e":[-0.98785,0.15544,0.0],"a":-1.53589,"d":[-0.0,0.0,0.0],"tipo":"porta_fixa"},"spoiler_int_esq":{"p":[1.216,-0.564,4.7],"e":[0.00588,0.16169,0.98682],"a":0.66323,"d":[-0.0,0.02,0.0],"tipo":"spoiler"},"spoiler_ext_esq":{"p":[2.224,0.54,12.172],"e":[0.40138,0.10371,0.91002],"a":0.66323,"d":[-0.0,0.02,0.0],"tipo":"spoiler"},"spoiler_ext_dir":{"p":[2.224,0.54,-12.172],"e":[0.40138,0.10371,-0.91002],"a":-0.66323,"d":[-0.0,0.02,0.0],"tipo":"spoiler"},"spoiler_int_dir":{"p":[1.22,-0.564,-4.7],"e":[0.00392,0.1617,-0.98683],"a":-0.66323,"d":[-0.0,0.02,0.0],"tipo":"spoiler"},"flap_int_esq":{"p":[2.05,-1.0552,3.25],"e":[-0.0,0.16295,0.98663],"a":-0.43633,"d":[0.55,-0.1,0.0],"tipo":"flap"},"flap_ext_esq":{"p":[1.95,0.2112,11.0],"e":[0.40786,0.11023,0.90636],"a":-0.38397,"d":[0.4,-0.1,0.0],"tipo":"flap"},"flap_int_dir":{"p":[2.05,-1.0552,-3.25],"e":[-0.0,0.16295,-0.98663],"a":0.43633,"d":[0.55,-0.1,0.0],"tipo":"flap"},"flap_ext_dir":{"p":[1.95,0.2114,-11.0],"e":[0.40786,0.11024,-0.90636],"a":0.38397,"d":[0.4,-0.1,0.0],"tipo":"flap"},"fan_esq":{"p":[-10.246,-1.974,9.748],"e":[-1.0,0.0,0.0],"a":0.0,"d":[-0.0,0.0,0.0],"tipo":"fan"},"disco_esq":{"p":[-10.246,-1.974,9.748],"e":[-1.0,0.0,0.0],"a":0.0,"d":[-0.0,0.0,0.0],"tipo":"disco"},"fan_dir":{"p":[-10.246,-1.974,-9.748],"e":[-1.0,0.0,0.0],"a":0.0,"d":[-0.0,0.0,0.0],"tipo":"fan"},"disco_dir":{"p":[-10.246,-1.974,-9.748],"e":[-1.0,0.0,0.0],"a":0.0,"d":[-0.0,0.0,0.0],"tipo":"disco"}};
  const FLAPS = ['UP', '1', '5', '15', '20', '25', '30'], CURSO = [0, .08, .2, .45, .65, .82, 1];
  const suave = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  HUKI_PILOTO.registrar({
    id: 'b772', nome: '777-200ER', fabricante: 'Boeing', glb: 'b777-200.glb',
    // Valores aproximados, não certificados
    asa: 427.8, massa: 220000, empuxo: 800600, flaps: FLAPS, partida: true,
    altura: 5.32, cameras: [[125, 0, -10], [130, 90, -5], [300, 0, -35]], livre: 85,
    caixas: [[-32, 32, 3.2, -3, 3.4], [-14, 12, 33, -3, 3], [-32, -19, 11, 0, 13.5]],
    loops: ['motor1', 'motor2'], efeitos: ['flaps', 'landing-gear'], arquivo: n => (n.startsWith('motor') ? 'pw4090-' : 'b777-') + n + '.wav',
    som(set, s, ctl) { const mudo = !ctl.motor && s.n < .01; set('motor1', mudo ? 0 : .25 + s.n * .55, .6 + s.n * .55); set('motor2', mudo ? 0 : s.n * .8, .7 + s.n * .4); },
    animar(modelo, an) {
      // trem: portas abrem (0-20%), pernas descem (18-80%), portas grandes fecham (80-100%)
      const g = an.gear, i = an.flap * (CURSO.length - 1), k = Math.min(CURSO.length - 2, Math.floor(i));
      const f = { porta: suave(g / .2) - suave((g - .8) / .2), porta_fixa: suave(g / .2), trem: suave((g - .18) / .62),
        flap: CURSO[k] + (CURSO[k + 1] - CURSO[k]) * (i - k), spoiler: an.spo, fan: 0, disco: 0 };
      const rapido = an.fan - (this.fanAntes || 0) > .25; this.fanAntes = an.fan; // N1 alto: mostra o disco borrado
      for (const [nome, p] of Object.entries(PECAS)) {
        const no = modelo.getNode(nome); if (!no) continue;
        const v = f[p.tipo], ang = p.tipo === 'fan' || p.tipo === 'disco' ? an.fan : p.a * v;
        no.matrix = Cesium.Matrix4.fromTranslationQuaternionRotationScale(
          new Cesium.Cartesian3(p.p[0] + p.d[0] * v, p.p[1] + p.d[1] * v, p.p[2] + p.d[2] * v),
          Cesium.Quaternion.fromAxisAngle(new Cesium.Cartesian3(...p.e), ang), new Cesium.Cartesian3(1, 1, 1));
        no.show = p.tipo === 'disco' ? rapido : p.tipo === 'fan' ? !rapido : p.tipo !== 'trem' || g > .02;
      }
    }
  });
})();
