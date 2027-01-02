// Trocador de livery (777-300ER, 777-200ER e E170): guarda suas pinturas no aparelho e aplica no modelo
(() => {
  const $ = q => document.querySelector(q), el = (t, p, txt) => { const e = document.createElement(t); e.textContent = txt || ''; p?.append(e); return e; };
  // imagem: textura a trocar dentro do GLB (null = todas)
  const AVIOES = [
    { id: 'b777', rotulo: '777', titulo: '777-300ER', larg: 2048, alt: 2048, imagem: null, caixa: 'huki-liveries', chave: 'huki.livery777' },
    { id: 'b772', rotulo: '777-200', titulo: '777-200ER', larg: 2048, alt: 2048, imagem: null, caixa: 'huki-liveries-b772', chave: 'huki.livery.b772' },
    { id: 'e170', rotulo: 'E170', titulo: 'Embraer E170', larg: 2048, alt: 1024, imagem: 'blank.png', caixa: 'huki-liveries-e170', chave: 'huki.livery.e170' }
  ];
  /*GLB*/
  function montar(glb, cfg, uri) {
    const n = new DataView(glb).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, n)));
    if (!cfg.imagem) json.images = [{ uri }];
    else {
      const i = json.images.findIndex(x => x.name === cfg.imagem);
      if (i < 0) throw new Error('Textura não encontrada no GLB');
      json.images[i] = { name: cfg.imagem, uri };
    }
    const t = new TextEncoder().encode(JSON.stringify(json)), j = new Uint8Array(Math.ceil(t.length / 4) * 4).fill(32); j.set(t);
    const resto = new Uint8Array(glb, 20 + n), cab = new DataView(new ArrayBuffer(20));
    [0x46546C67, 2, 20 + j.length + resto.length, j.length, 0x4E4F534A].forEach((x, i) => cab.setUint32(i * 4, x, true));
    return [cab.buffer, j, resto];
  }
  /*FIM*/
  const aviao = c => window.HUKI_PILOTO?.frota.find(a => a.id === c.id);
  const url = n => 'https://huki.invalid/livery/' + encodeURIComponent(n);
  const atual = (c, v) => { try { if (v !== undefined) localStorage.setItem(c.chave, v); return localStorage.getItem(c.chave) || ''; } catch { return ''; } };
  async function aplicar(c, nome) {
    const a = aviao(c); if (!a) return;
    if (a.blob) { URL.revokeObjectURL(a.blob); delete a.blob; }
    if (!nome) return atual(c, '');
    const r = await (await caches.open(c.caixa)).match(url(nome)); if (!r) return atual(c, '');
    const glb = await (await fetch(a.glb)).arrayBuffer();
    a.blob = URL.createObjectURL(new Blob(montar(glb, c, await r.text()))); atual(c, nome);
  }
  async function importar(c, arquivo) {
    const img = new Image(); img.src = URL.createObjectURL(arquivo); await img.decode(); URL.revokeObjectURL(img.src);
    if (Math.abs(img.width / img.height - c.larg / c.alt) > .01) throw new Error(`A imagem precisa ter ${c.larg} × ${c.alt} (esta tem ${img.width} × ${img.height}).`);
    const tela = el('canvas'); tela.width = c.larg; tela.height = c.alt;
    tela.getContext('2d').drawImage(img, 0, 0, c.larg, c.alt);
    const nome = arquivo.name.replace(/\.\w+$/, '').slice(0, 30) || 'Pintura';
    await (await caches.open(c.caixa)).put(url(nome), new Response(tela.toDataURL('image/jpeg', .92)));
    await aplicar(c, nome);
  }
  const d = el('dialog', document.body); d.style.cssText = 'color:#fff;background:#0b1119;border:1px solid #456;border-radius:12px;width:min(92vw,360px)';
  async function abrir(c, aviso) {
    d.textContent = ''; el('h3', d, 'Livery do ' + c.titulo);
    const bt = (t, f, p = d) => { const b = el('button', p, t); b.style.cssText = 'width:100%;margin:4px 0;padding:11px;color:#fff;background:#182433;border:0;border-radius:8px;justify-content:center'; b.onclick = f; return b; };
    const msg = el('p', null, aviso || `Escolha uma pintura e toque em "Pilotar ${c.titulo}".`);
    const usar = async n => { await aplicar(c, n); await abrir(c); };
    bt((atual(c) ? '' : '✓ ') + 'Branco original', () => usar(''));
    const caixa = await caches.open(c.caixa);
    for (const r of await caixa.keys()) {
      const n = decodeURIComponent(r.url.split('/').pop());
      bt((n === atual(c) ? '✓ ' : '') + n, () => usar(n));
    }
    el('p', d, `Nova pintura (${c.larg} × ${c.alt}, feita sobre o guia):`);
    const i = el('input', d); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { msg.textContent = 'Aplicando…'; try { await importar(c, i.files[0]); await abrir(c, 'Pintura aplicada.'); } catch (e) { msg.textContent = e.message || 'Não consegui usar essa imagem.'; } };
    if (atual(c)) bt('Apagar a pintura selecionada', async () => { const n = atual(c); await aplicar(c, ''); await caixa.delete(url(n)); await abrir(c, 'Pintura apagada.'); });
    d.append(msg); bt('Fechar', () => d.close()); if (!d.open) d.showModal();
  }
  for (const c of AVIOES) {
    aplicar(c, atual(c)).catch(console.error);
    for (const p of ['.hk-cartoes', '#itens']) if ($(p)) el('button', $(p), 'Livery do ' + c.rotulo).onclick = () => abrir(c);
  }
})();
