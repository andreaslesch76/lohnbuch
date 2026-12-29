/* Karte für die Schläge, ohne Bibliothek. Amtliche Quellen, frei nutzbar mit Quellenangabe (CC BY 4.0):
   Luftbild und Feldgrenzen Landesvermessung Schleswig-Holstein, Straßenkarte und Ortsliste BKG.
   Flächen: g = [Fläche, ...], Fläche = [Außenring, Loch, ...], Ring = [[Breite, Länge], ...] */
window.Karte = (() => {
  const M = 20037508.342789244, S = z => 256 * 2 ** z;
  const wx = lng => (lng + 180) / 360, wy = lat => { const s = Math.sin(lat * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
  const zlng = x => x * 360 - 180, zlat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
  const r6 = n => Math.round(n * 1e6) / 1e6;

  /* ---------- Rechnen ---------- */
  function ha(p) {
    const f = p[0][0][0] * Math.PI / 180, l0 = p[0][0][1], b0 = p[0][0][0];
    const my = 111132.954 - 559.822 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f), mx = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f) + .118 * Math.cos(5 * f);
    const ring = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][1] - l0) * (r[i][0] - b0) - (r[i][1] - l0) * (r[j][0] - b0); return Math.abs(a / 2) * my * mx / 1e4 };
    return p.reduce((a, r, i) => a + (i ? -ring(r) : ring(r)), 0);
  }
  const drin = (p, [b, l]) => { let c = false; for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > b) != (r[j][0] > b) && l < (r[j][1] - r[i][1]) * (b - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) c = !c; return c };
  const mitte = g => { const q = g.flatMap(p => p[0]), b = q.map(c => c[0]), l = q.map(c => c[1]); return q.length ? [r6((Math.min(...b) + Math.max(...b)) / 2), r6((Math.min(...l) + Math.max(...l)) / 2)] : null };
  function kreuzt(r) {
    const o = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])), n = r.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j == n - 1) continue; const a = r[i], b = r[i + 1], c = r[j], d = r[(j + 1) % n]; if (o(a, b, c) != o(a, b, d) && o(c, d, a) != o(c, d, b)) return true }
    return false;
  }

  /* ---------- Feldgrenzen, in Kacheln geladen und gemerkt ---------- */
  const FZ = 14, AB = 14.6, kacheln = new Map(), felder = new Map();
  async function ladeFelder(x, y) {
    const n = 2 ** FZ, X = i => (i / n * 2 - 1) * M, bb = [X(x), -X(y + 1), X(x + 1), -X(y)], crs = 'http://www.opengis.net/def/crs/EPSG/0/3857';
    const r = await fetch(`https://service.gdi-sh.de/SH_INSPIREDOWNLOAD_AIII_ELU_INVEKOS?service=WFS&version=2.0.0&request=GetFeature&typeNames=elu:ExistingLanduseObject&srsName=${crs}&bbox=${bb},${crs}&count=2000`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw Error(r.status);
    const d = new DOMParser().parseFromString(await r.text(), 'text/xml'), T = (e, t) => [...e.getElementsByTagNameNS('*', t)];
    if (!T(d, 'FeatureCollection').length) throw Error('Antwort');
    for (const o of T(d, 'ExistingLanduseObject')) T(o, 'Polygon').forEach((p, i) => {
      const id = o.getAttribute('gml:id') + '/' + i; if (felder.has(id)) return;
      const g = T(p, 'posList').map(l => { const v = l.textContent.trim().split(/\s+/).map(Number), q = []; for (let k = 0; k + 1 < v.length; k += 2) q.push([r6(zlat((1 - v[k + 1] / M) / 2)), r6(v[k] / M * 180)]); q.pop(); return q }).filter(q => q.length > 2);
      if (!g.length) return; const b = g[0].map(c => wx(c[1])), h = g[0].map(c => wy(c[0]));
      felder.set(id, { id, p: g, art: T(o, 'specificlanduse_title')[0]?.textContent || '', bb: [Math.min(...b), Math.min(...h), Math.max(...b), Math.max(...h)] });
    });
  }

  /* ---------- Bilder ---------- */
  const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`, CC = link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0');
  const SH = '© ' + link('https://www.schleswig-holstein.de/DE/landesregierung/ministerien-behoerden/LVERMGEOSH', 'GeoBasis-DE/LVermGeo SH') + '/' + CC;
  const EBENE = {
    luft: { px: 512, max: 20, url: (z, x, y) => { const n = 2 ** z, X = i => (i / n * 2 - 1) * M, w = devicePixelRatio > 1.2 ? 768 : 512; return `https://dienste.gdi-sh.de/WMS_SH_DOP20col_OpenGBD?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=sh_dop20_rgb&STYLES=&CRS=EPSG:3857&BBOX=${[X(x), -X(y + 1), X(x + 1), -X(y)]}&WIDTH=${w}&HEIGHT=${w}&FORMAT=image/jpeg` }, quelle: SH },
    karte: { px: 256, max: 18, url: (z, x, y) => `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_farbe/default/GLOBAL_WEBMERCATOR/${z}/${y}/${x}.png`, quelle: '© ' + link('https://www.bkg.bund.de', 'GeoBasis-DE / BKG') + ' (2026) ' + CC }
  };

  return Object.assign(function Karte(el, o = {}) {
    el.classList.add('karte');
    el.innerHTML = `<div class="k-pane"><div class="k-t"></div><svg></svg></div><p class="k-info" hidden></p>${o.fest ? '' : '<div class="k-zoom"><button type="button" data-z="1" aria-label="Näher heran">+</button><button type="button" data-z="-1" aria-label="Weiter weg">−</button></div><button type="button" class="k-eb"></button>'}<p class="k-q"></p>`;
    const q = s => el.querySelector(s), pane = q('.k-pane'), tp = q('.k-t'), svg = q('svg'), info = q('.k-info');
    let v = { x: wx(9.75), y: wy(54.2), z: 8 }, b = { ...v }, W = 0, H = 0, art = 'luft', passend = null, t, raf, weg = false;
    const bilder = new Map(), k = { wahl: [], andere: [], punkte: [], zu: [], felder: false };
    const P = ([bb, l]) => [(wx(l) - b.x) * S(b.z), (wy(bb) - b.y) * S(b.z)].map(n => n.toFixed(1)).join(' ');
    const ebene = () => art == 'luft' && v.z >= 12.5 ? 'luft' : 'karte';

    const zeichne = () => { raf = 0; const s = S(v.z); pane.style.transform = `translate(${W / 2 + (b.x - v.x) * s}px,${H / 2 + (b.y - v.y) * s}px) scale(${2 ** (v.z - b.z)})`; if (Math.abs(v.z - b.z) > .8 || Math.abs(v.x - b.x) * s > W / 2 || Math.abs(v.y - b.y) * s > H / 2) baue() };
    const bewegt = () => { raf ||= requestAnimationFrame(zeichne); clearTimeout(t); t = setTimeout(baue, 140) };
    function lege(i) { const n = 2 ** i.z, s = S(b.z), f = (a, m) => Math.round((a / n - m) * s), l = f(i.x, b.x), o = f(i.y, b.y); i.e.style.cssText = `left:${l}px;top:${o}px;width:${f(i.x + 1, b.x) - l}px;height:${f(i.y + 1, b.y) - o}px;z-index:${i.jetzt ? 2 : 1}` }
    function raeume() { if ([...bilder.values()].every(i => !i.jetzt || i.da)) for (const [n, i] of bilder) if (!i.jetzt) { i.e.remove(); bilder.delete(n) } }
    function baue() {
      clearTimeout(t); if (!W || !H || weg) return; b = { ...v };
      const eb = ebene(), E = EBENE[eb], z = Math.max(0, Math.min(E.max, Math.round(b.z - Math.log2(E.px / 256)))), n = 2 ** z, s = S(b.z);
      for (const i of bilder.values()) i.jetzt = false;
      const von = (m, d) => Math.floor((m - d / 2 / s) * n), bis = (m, d) => Math.floor((m + d / 2 / s) * n);
      for (let y = von(b.y, H); y <= bis(b.y, H); y++) for (let x = von(b.x, W); x <= bis(b.x, W); x++) {
        if (x < 0 || y < 0 || x >= n || y >= n) continue; const id = [eb, z, x, y].join('/'); let i = bilder.get(id);
        if (!i) { const e = new Image(); i = { e, z, x, y, da: false }; bilder.set(id, i); e.alt = ''; e.draggable = false; e.onload = () => { i.da = true; info.hidden = true; raeume() }; e.onerror = () => { e.remove(); bilder.delete(id); info.textContent = 'Das Kartenbild lädt nicht. Ist Netz da?'; info.hidden = false }; e.src = E.url(z, x, y); tp.append(e) }
        i.jetzt = true;
      }
      for (const i of bilder.values()) lege(i); raeume(); zeichne(); male();
      q('.k-q').innerHTML = eb == 'luft' ? E.quelle : E.quelle + (k.felder && b.z >= AB ? ', Felder ' + SH : ''); const kn = q('.k-eb'); if (kn) { kn.hidden = v.z < 12.5; kn.textContent = art == 'luft' ? 'Straßenkarte' : 'Luftbild' }
      if (k.felder) holeFelder();
    }
    function male() {
      const s = S(b.z), x0 = b.x - W / s, x1 = b.x + W / s, y0 = b.y - H / s, y1 = b.y + H / s, D = p => p.map(r => 'M' + r.map(P).join('L') + 'Z').join(''); let h = '';
      if (k.felder && b.z >= AB) h += `<path class="k-feld" d="${[...felder.values()].filter(f => f.bb[0] < x1 && f.bb[2] > x0 && f.bb[1] < y1 && f.bb[3] > y0).map(f => D(f.p)).join('')}"/>`;
      if (k.andere.length) h += `<path class="k-andere" d="${k.andere.map(D).join('')}"/>`;
      if (k.wahl.length) h += `<path class="k-wahl" d="${k.wahl.map(D).join('')}"/>`;
      if (k.punkte.length) h += `<path class="k-linie" d="M${k.punkte.map(P).join('L')}${k.punkte.length > 2 ? 'Z' : ''}"/>` + k.punkte.map(c => { const [x, y] = P(c).split(' '); return `<circle class="k-punkt" cx="${x}" cy="${y}" r="7"/>` }).join('');
      h += k.zu.map((c, i) => `<g transform="translate(${P(c)})"><path class="k-zu" d="M0 0C-4-10-14-15-14-26a14 14 0 1 1 28 0C14-15 4-10 0 0Z"/>${k.zu.length > 1 ? `<text class="k-nr" y="-20">${i + 1}</text>` : '<circle cy="-26" r="5" fill="#fff"/>'}</g>`).join('');
      svg.innerHTML = h;
    }
    function holeFelder() {
      if (b.z < AB) return o.stand?.('weit');
      const n = 2 ** FZ, s = S(b.z), offen = [];
      for (let y = Math.floor((b.y - H / 2 / s) * n); y <= Math.floor((b.y + H / 2 / s) * n); y++) for (let x = Math.floor((b.x - W / 2 / s) * n); x <= Math.floor((b.x + W / 2 / s) * n); x++) {
        const id = x + '/' + y; let c = kacheln.get(id);
        if (!c || c.nochmal < Date.now()) { c = { nochmal: Infinity, da: false }; c.p = ladeFelder(x, y).then(() => c.da = true, () => { c.nochmal = Date.now() + 30000; return false }); kacheln.set(id, c) } /* a failed tile rests 30 s, never ask the public service in a loop */
        offen.push(c);
      }
      if (offen.every(c => c.da)) return o.stand?.('da');
      const jetzt = b; o.stand?.('laedt');
      Promise.all(offen.map(c => c.p)).then(r => { if (weg) return; male(); if (b == jetzt) o.stand?.(r.every(Boolean) ? 'da' : 'fehler') });
    }
    const zoom = (dz, px = W / 2, py = H / 2, nx = px, ny = py) => { const x = v.x + (px - W / 2) / S(v.z), y = v.y + (py - H / 2) / S(v.z); v.z = Math.max(7, Math.min(20, v.z + dz)); v.x = x - (nx - W / 2) / S(v.z); v.y = y - (ny - H / 2) / S(v.z); bewegt() };

    if (!o.fest) {
      const F = new Map(); let anf = null, gezogen = false; el.tabIndex = 0;
      const ort = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } };
      el.addEventListener('pointerdown', e => { if (e.target.closest('button,a') || e.button > 0) return; el.setPointerCapture(e.pointerId); F.set(e.pointerId, ort(e)); if (F.size == 1) { anf = ort(e); gezogen = false } else gezogen = true });
      el.addEventListener('pointermove', e => {
        const alt = F.get(e.pointerId); if (!alt) return; const p = ort(e);
        if (F.size == 1) { if (!gezogen && Math.hypot(p.x - anf.x, p.y - anf.y) < 9) return; gezogen = true; v.x -= (p.x - alt.x) / S(v.z); v.y -= (p.y - alt.y) / S(v.z); F.set(e.pointerId, p); return bewegt() }
        const z = [...F.entries()].find(([i]) => i != e.pointerId)[1], d = (a, c) => Math.max(20, Math.hypot(a.x - c.x, a.y - c.y)); F.set(e.pointerId, p);
        zoom(Math.log2(d(p, z) / d(alt, z)), (alt.x + z.x) / 2, (alt.y + z.y) / 2, (p.x + z.x) / 2, (p.y + z.y) / 2);
      });
      const los = e => { if (!F.delete(e.pointerId) || F.size || gezogen || e.type == 'pointercancel') return; const p = ort(e); o.tippen?.([r6(zlat(v.y + (p.y - H / 2) / S(v.z))), r6(zlng(v.x + (p.x - W / 2) / S(v.z)))]) };
      el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los);
      el.addEventListener('wheel', e => { e.preventDefault(); const p = ort(e); zoom(Math.max(-1, Math.min(1, -e.deltaY * (e.deltaMode ? 30 : 1) / 300)), p.x, p.y) }, { passive: false });
      el.addEventListener('keydown', e => { if (e.target != el) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); v.x += d[0] * 80 / S(v.z); v.y += d[1] * 80 / S(v.z); bewegt() } if (e.key == '+') zoom(1); if (e.key == '-') zoom(-1) });
      el.querySelectorAll('[data-z]').forEach(x => x.onclick = () => zoom(+x.dataset.z)); q('.k-eb').onclick = () => { art = art == 'luft' ? 'karte' : 'luft'; baue() };
    }
    const messen = () => { if (W == el.clientWidth && H == el.clientHeight) return; W = el.clientWidth; H = el.clientHeight; if (!W || !H) return; if (passend) { const p = passend; passend = null; k.zeige(...p) } else baue() };
    const ro = new ResizeObserver(messen); ro.observe(el);
    Object.assign(k, {
      male, baue, nah: () => v.z >= AB,
      hin([bb, l], z = 15.3) { passend = null; v = { x: wx(l), y: wy(bb), z }; if (W) baue() },
      /* fit all points into view, waits until the map has a size */
      zeige(pkt, rand = .4) {
        if (!pkt.length) return; if (!W) { passend = [pkt, rand]; return } const x = pkt.map(c => wx(c[1])), y = pkt.map(c => wy(c[0])), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y);
        v = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(16.5, Math.log2(Math.min(W / 256 / Math.max(x1 - x0, 1e-9), H / 256 / Math.max(y1 - y0, 1e-9))) - rand) }; baue();
      },
      /* index of the pin under the finger, -1 if none */
      zuBei: c => k.zu.findLastIndex(p => { const x = (wx(c[1]) - wx(p[1])) * S(v.z), y = (wy(c[0]) - wy(p[0])) * S(v.z); return Math.abs(x) < 20 && y > -46 && y < 12 }),
      feldBei: c => [...felder.values()].find(f => drin(f.p, c)),
      weg() { weg = true; clearTimeout(t); ro.disconnect(); el.innerHTML = '' }
    });
    return k;
  }, { ha, drin, mitte, kreuzt });
})();
