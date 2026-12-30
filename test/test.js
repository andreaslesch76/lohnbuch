/* Nur in der Testversion: Beispieldaten, Prüfliste und Fehlerbericht. Lädt vor daten.js, damit die Beispieldaten beim ersten Start schon da sind.
   Die Testversion hat keinen Zugang zur Datenbank (config.js ist leer) und rührt die Daten der echten Apps nicht an. */
{
const HOF = document.body.dataset.hof || '', DK = 'lohnbuch-testbetrieb', UK = 'lohnbuch-test-urteil', CHEF = document.body.dataset.app == 'chef', P = window.PRUEFEN;
const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d } catch { return d } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

/* ---------- Fehler mitschreiben ---------- */
const fehler = [];
const notiere = t => { if (fehler.length < 20) fehler.push(new Date().toLocaleTimeString('de-DE') + ' ' + t); zeichen() };
addEventListener('error', e => notiere((e.message || 'Fehler') + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')));
addEventListener('unhandledrejection', e => notiere(e.reason?.message || String(e.reason)));

/* ---------- Beispieldaten, alles erfunden ----------
   Die Grenzen sind beliebige Flächen aus den offenen Landesdaten (© GeoBasis-DE/LVermGeo SH/CC BY 4.0), Namen und Kunden dazu sind ausgedacht */
const SCHLAEGE = [
  ['k1', 'Mühlenfeld', 12.69, 'Am Südrand weicher Boden', [[54.1752,9.65322],[54.17522,9.65327],[54.17657,9.65114],[54.1768,9.64981],[54.17682,9.64982],[54.17769,9.64443],[54.17765,9.64441],[54.17592,9.6455],[54.17543,9.64666],[54.17366,9.65338],[54.17375,9.65454]], [[54.17765,9.64441],[54.17366,9.65338]]],
  ['k2', 'Am Deich', 5.54, '', [[54.19756,9.63976],[54.19746,9.64024],[54.19736,9.64104],[54.19732,9.64148],[54.19748,9.6414],[54.19764,9.6423],[54.1979,9.64357],[54.2,9.6421],[54.19971,9.64031],[54.19969,9.64032],[54.19849,9.63939],[54.19765,9.63911]], null],
  ['k3', 'Lange Wende', 3.22, '', [[54.20004,9.64753],[54.20069,9.64803],[54.20165,9.64528],[54.20059,9.64458],[54.19976,9.64396],[54.19963,9.64415],[54.19991,9.64595],[54.20002,9.6471]], null],
  ['k3', 'Kirchenacker', 3.29, '', [[54.1951,9.63179],[54.19571,9.63279],[54.19774,9.62884],[54.19784,9.62872],[54.19749,9.62849],[54.19644,9.62947],[54.19485,9.63091]], null],
  ['k4', 'Hauskoppel', 5, '', [[54.189,9.645],[54.189,9.64884],[54.1908,9.64884],[54.1908,9.645]], null]
];
function beispiel(h) {
  const S = { stamm: {}, einsaetze: {}, notizen: {}, auftraege: {}, mitglieder: { 'test-ma2': { user_id: 'test-ma2', name: 'Test Aushilfe', rolle: 'ma', aktiv: true } } };
  const p2 = n => String(n).padStart(2, '0'), tag = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) };
  const st = (id, art, data) => S.stamm[id] = { id, art, data, deleted: false, ts: 1 };
  st('firma', 'firma', { name: 'Lohnbetrieb Muster (TEST)' });
  SCHLAEGE.forEach(([kundeId, name, ha, notiz, ring, zu], i) => st('sl' + (i + 1), 'schlag', { kundeId, name, ha, notiz, g: [[ring]], zu }));
  st('k1', 'kunde', { name: 'Hof Musterfeld', ort: 'Düsternbrooker Weg 70, 24105 Kiel' /* public building (Landeshaus), so that the link to Google Maps finds something */, tel: '' }); 'Adlerhof,Birkenhof,Buchenhof,Eichenhof,Erlenhof,Fuchsbau,Heidehof,Kastanienhof,Lindenhof,Mühlenhof,Rosenhof,Sonnenhof,Tannenhof,Überlandhof,Wiesenhof,Ziegelhof'.split(',').forEach((name, i) => st('k' + (10 + i), 'kunde', { name, ort: '', tel: '' })); st('k2', 'kunde', { name: 'Hof Beispiel', ort: '', tel: '' }); st('k3', 'kunde', { name: 'Gut Probe', ort: '', tel: '' });
  for (const [id, name, typ] of [['f1', 'Mähdrescher', 'f'], ['f2', 'Fendt 818', 'f'], ['f3', 'Fendt 615', 'f'], ['g1', 'Grubber', 'g'], ['g2', 'Pflug', 'g'], ['g3', 'Kurzscheibenegge', 'g'], ['g4', 'Drainagespüler', 'g'], ['g5', 'Dücker', 'g'], ['g6', 'Güllefass', 'g'], ['g7', 'Kipper', 'g'], ['g8', 'Mulcher', 'g'], ['g9', 'Sämaschine', 'g'], ['g10', 'Walze', 'g']]) st(id, 'maschine', id == 'g10' ? { name, typ } : { name, typ, gbr: '' });
  st('gbr-t1', 'firma', { name: 'Muster GbR', hoefe: 'Lohnbetrieb Muster, Lohnbetrieb Nachbar' }); st('g11', 'maschine', { name: 'Spritze', typ: 'g', gbr: 'gbr-t1' }); st('g12', 'maschine', { name: 'Anhänger', typ: 'g', gbr: 'gbr-t1' }); st('a5', 'arbeit', { name: 'Getreide abfahren', fzId: 'f3', geId: 'g12' });
  for (const [id, name, fzId, geId] of [['a1', 'Dreschen', 'f1', ''], ['a2', 'Grubbern', 'f2', 'g1'], ['a3', 'Pflügen', 'f2', 'g2'], ['a4', 'Drainage spülen', 'f3', 'g4']]) st(id, 'arbeit', { name, fzId, geId });
  Object.assign(S.stamm.f1.data, { zst: 1480, zts: Date.now() - 40 * 864e5, wart: [{ was: 'Ölwechsel', alle: 250, art: 'h', bei: 1240 }, { was: 'Hauptuntersuchung', alle: 24, art: 'm', am: tag(-500) }] });
  Object.assign(S.stamm.f2.data, { zst: 3420, zts: Date.now() - 40 * 864e5, wart: [{ was: 'Ölwechsel', alle: 500, art: 'h', bei: 3100 }, { was: 'Abschmieren', alle: 50, art: 'h', bei: 3400 }] });
  const n = id => S.stamm[id]?.data.name || '';
  const daten = (k, a, schlag, flaeche) => { const { fzId, geId } = S.stamm[a].data; return { kundeId: k, kunde: n(k), arbeitId: a, arbeit: n(a), fzId, fahrzeug: n(fzId), geId, geraet: n(geId), schlag, flaeche } };
  let nr = 0;
  const e = (wer, t, von, bis, pause, d, x = {}) => { const id = 'e-t' + ++nr, at = z => new Date(tag(t) + 'T' + z).getTime(); S.einsaetze[id] = { id, user_id: wer, abgerechnet: x.abg || null, deleted: false, ts: 1, data: { ...d, datum: tag(t), von: at(von), bis: at(bis), pauseMs: pause * 6e4, pauseSeit: null, laeuft: false, notiz: '', ...x.data } } };
  const auf = (id, wer, t, zeit, d, notiz = '') => S.auftraege[id] = { id, user_id: wer, deleted: false, ts: 1, data: { ...d, datum: tag(t), zeit, notiz } };
  if (h) { /* second farm: own people, customers and machines. The machines g11 and g12 belong to the partnership and come from the first farm */
    const { g11, g12 } = S.stamm; S.stamm = { g11, g12 }; S.mitglieder = { 'test-chef': { user_id: 'test-chef', name: 'Nachbar Chef', rolle: 'chef', aktiv: true }, 'test-ma': { user_id: 'test-ma', name: 'Nachbar Mitarbeiter', rolle: 'ma', aktiv: true } };
    st('firma', 'firma', { name: 'Lohnbetrieb Nachbar (TEST)' });
    st('n1', 'kunde', { name: 'Hof Nordlicht', ort: '', tel: '' }); st('n2', 'kunde', { name: 'Gut Südwind', ort: '', tel: '' });
    st('m1', 'maschine', { name: 'Trecker Nachbar', typ: 'f', gbr: '' }); st('m2', 'maschine', { name: 'Grubber Nachbar', typ: 'g', gbr: '' });
    for (const [id, name, geId] of [['b1', 'Getreide abfahren', 'g12'], ['b2', 'Spritzen', 'g11'], ['b3', 'Grubbern', 'm2']]) st(id, 'arbeit', { name, fzId: 'm1', geId });
    e('test-ma', -1, '08:00', '12:00', 0, daten('n1', 'b3', 'Nordkamp', 6)); e('test-ma', -3, '09:00', '13:30', 30, daten('n1', 'b1', 'Nordkamp', null)); e('test-chef', -5, '07:00', '10:00', 0, daten('n2', 'b2', 'Hausfeld', 9.5));
    e('test-ma', -35, '08:00', '14:00', 0, daten('n2', 'b1', 'Hausfeld', null), { abg: tag(-20), data: { gbrAb: { g12: tag(-15) } } });
    auf('q-t1', 'test-ma', 0, '09:00', daten('n1', 'b3', 'Nordkamp', 6)); auf('q-t2', 'test-ma', 1, '09:00', daten('n2', 'b1', 'Hausfeld', null));
    delete S.stamm.g11; delete S.stamm.g12; return S;
  }
  e('test-ma', -1, '07:30', '12:00', 30, daten('k1', 'a1', 'Mühlenfeld', 12.5)); e('test-ma', -1, '13:00', '16:15', 0, daten('k2', 'a2', 'Am Deich', 8));
  e('test-ma2', -1, '08:00', '14:00', 45, daten('k3', 'a3', 'Lange Wende', 6.4)); e('test-chef', -2, '09:00', '11:30', 0, daten('k1', 'a4', '', null));
  e('test-ma', -3, '07:00', '15:00', 60, daten('k3', 'a1', 'Kirchenacker', 15), { data: { extra: [{ fzId: 'f3', fz: 'Fendt 615', geId: 'g3', ge: 'Kurzscheibenegge', min: 210 }] } });
  e('test-ma2', -5, '08:30', '12:30', 0, daten('k2', 'a2', 'Hinterm Hof', 5)); e('test-ma', -32, '08:00', '17:00', 60, daten('k1', 'a3', 'Mühlenfeld', 9), { abg: tag(-20) });
  /* older months, so that the year fills up */
  e('test-ma', -46, '08:00', '14:30', 30, daten('k2', 'a2', 'Am Deich', 5.54)); e('test-ma2', -47, '07:30', '16:00', 45, daten('k3', 'a3', 'Kirchenacker', 3.29), { abg: tag(-25) });
  e('test-ma', -76, '08:00', '17:00', 60, daten('k1', 'a3', 'Mühlenfeld', 12.69), { abg: tag(-50) }); e('test-chef', -78, '09:00', '15:00', 30, daten('k3', 'a4', 'Lange Wende', null), { abg: tag(-50) });
  e('test-ma', -106, '09:00', '20:00', 60, daten('k1', 'a1', 'Mühlenfeld', 12.69), { abg: tag(-80) }); e('test-ma2', -138, '10:00', '21:30', 60, daten('k2', 'a1', 'Am Deich', 5.54), { abg: tag(-110) }); e('test-ma', -139, '10:00', '20:00', 45, daten('k3', 'a1', 'Kirchenacker', 3.29), { abg: tag(-110) });
  e('test-ma', -260, '08:00', '16:00', 45, daten('k1', 'a2', 'Mühlenfeld', 12.69), { abg: tag(-230) }); e('test-ma', -420, '08:00', '15:00', 30, daten('k2', 'a3', 'Am Deich', 5.54), { abg: tag(-390) });
  /* the whole past year: [month, day, driver, from, to, break, customer, work, field, ha, billed]. February stays empty, some of November and December is still open */
  const vj = new Date().getFullYear() - 1, ab = (m, d) => Math.round((new Date(vj, m - 1, d, 12) - new Date().setHours(12, 0, 0, 0)) / 864e5);
  for (const [m, d, wer, von, bis, pause, k, a, schlag, ha, abg] of [
    [1, 14, 'ma', '08:00', '15:30', 45, 'k1', 'a4', 'Mühlenfeld', null, 1], [1, 21, 'ma2', '08:30', '14:00', 30, 'k3', 'a4', 'Lange Wende', null, 1],
    [3, 11, 'ma', '07:30', '16:30', 60, 'k1', 'a2', 'Mühlenfeld', 12.69, 1], [3, 18, 'chef', '09:00', '13:30', 0, 'k2', 'a2', 'Am Deich', 5.54, 1],
    [4, 8, 'ma', '08:00', '17:15', 60, 'k3', 'a3', 'Kirchenacker', 3.29, 1], [5, 20, 'ma2', '08:00', '12:15', 0, 'k2', 'a4', 'Am Deich', null, 1], [6, 17, 'ma', '09:00', '14:30', 30, 'k1', 'a4', '', null, 1],
    [7, 22, 'ma', '10:00', '21:00', 60, 'k1', 'a1', 'Mühlenfeld', 12.69, 1], [7, 24, 'ma2', '11:00', '20:30', 45, 'k2', 'a1', 'Am Deich', 5.54, 1],
    [8, 5, 'ma', '10:00', '22:00', 75, 'k3', 'a1', 'Kirchenacker', 3.29, 1], [8, 6, 'chef', '11:00', '19:00', 30, 'k3', 'a1', 'Lange Wende', 3.22, 1], [8, 26, 'ma2', '08:00', '16:00', 45, 'k1', 'a2', 'Mühlenfeld', 12.69, 1],
    [9, 16, 'ma', '07:30', '17:00', 60, 'k2', 'a3', 'Am Deich', 5.54, 1], [10, 7, 'ma', '08:00', '18:00', 60, 'k1', 'a3', 'Mühlenfeld', 12.69, 1], [10, 9, 'ma2', '08:00', '15:00', 30, 'k3', 'a3', 'Lange Wende', 3.22, 1],
    [11, 12, 'ma', '08:00', '15:45', 45, 'k3', 'a2', 'Kirchenacker', 3.29, 1], [11, 19, 'ma2', '08:30', '13:00', 0, 'k1', 'a4', 'Mühlenfeld', null, 0], [12, 9, 'ma', '08:00', '14:00', 30, 'k2', 'a4', 'Am Deich', null, 0]
  ]) e('test-' + wer, ab(m, d), von, bis, pause, daten(k, a, schlag, ha), abg ? { abg: tag(ab(m + 1, 5)) } : {});
  /* trailer of the partnership */
  e('test-ma', -4, '10:00', '15:00', 0, daten('k1', 'a5', 'Mühlenfeld', null)); e('test-ma2', -6, '09:00', '12:30', 0, daten('k2', 'a5', 'Am Deich', null));
  /* spraying on the own fields: one complete record with two products, one without details. Products and numbers are invented */
  st('k4', 'kunde', { name: 'Eigener Hof Muster', ort: '', tel: '', eigen: true }); st('a6', 'arbeit', { name: 'Spritzen', fzId: 'f3', geId: 'g11' });
  e('test-chef', -9, '18:00', '19:15', 0, daten('k4', 'a6', 'Hauskoppel', 5), { data: { psm: { zeit: new Date(tag(-9) + 'T19:20').toISOString(), an: { vor: 'Test', nach: 'Chef' }, kultur: { name: 'Winterweichweizen', eppo: 'TRZAW', von: '21', bis: '23' }, jahr: String(+tag(-9).slice(0, 4) + (+tag(-9).slice(5, 7) >= 8 ? 1 : 0)), ort: { b: 54.1899, l: 9.64692, ha: 5 }, mittel: [{ id: '3f1c2a4e-5b6d-4c7e-8f90-a1b2c3d4e5f6', name: 'Testmittel A', nr: '000000-01', menge: 1.5, einheit: 'l/ha' }, { id: '7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c0d', name: 'Testmittel B', nr: '000000-02', menge: 200, einheit: 'g/ha' }] } } });
  e('test-ma', -2, '17:00', '18:00', 0, daten('k4', 'a6', 'Hauskoppel', 5));
  auf('p-t1', 'test-ma', 0, '08:00', daten('k1', 'a2', 'Mühlenfeld', 12.69), 'Zufahrt von Norden'); auf('p-t2', 'test-ma', 0, '13:00', daten('k2', 'a1', 'Am Deich', 5.54)); auf('p-t3', 'test-ma', 1, '', daten('k3', 'a3', 'Kirchenacker', 3.29)); auf('p-t4', 'test-chef', 0, '10:00', daten('k3', 'a4', '', null));
  S.notizen['n-t1'] = { id: 'n-t1', user_id: 'test-ma', text: 'Messer am Schneidwerk wechseln', erledigt: false, deleted: false, ts: Date.now() };
  return S;
}
/* new samples of a later test version are added to existing test data once */
const STAND = '12', da = lies(DK, null); /* always the first farm, the second one needs its partnership */
if (!lies(DK + '2', null)) merke(DK + '2', beispiel('2')); if (da?.stamm['gbr-t1']?.data?.hoefe == 'Eigener Hof, Hof Beispiel, Gut Probe') da.stamm['gbr-t1'].data.hoefe = 'Lohnbetrieb Muster, Lohnbetrieb Nachbar';
if (!da) merke(DK, beispiel()); else if (localStorage.getItem('lohnbuch-test-stand') != STAND) { const b = beispiel(); da.stamm = { ...b.stamm, ...da.stamm }; if (da.stamm.k1.data.ort == 'Musterweg 1, Musterdorf') da.stamm.k1.data.ort = b.stamm.k1.data.ort; da.einsaetze = { ...b.einsaetze, ...da.einsaetze }; for (const id of ['f1', 'f2']) if (da.stamm[id].data && !da.stamm[id].data.wart) da.stamm[id].data = { ...b.stamm[id].data, ...da.stamm[id].data }; for (const [id, r] of Object.entries(b.stamm)) if (r.data.gbr === '' && da.stamm[id].data && da.stamm[id].data.gbr == null) da.stamm[id].data.gbr = ''; merke(DK, da) }
try { localStorage.setItem('lohnbuch-test-stand', STAND) } catch {}

/* ---------- Oberfläche ---------- */
const css = document.createElement('style');
css.textContent = `body .top{background:#5b2a86;color:#fff;align-items:center}.top #sync{display:none}#tw{min-height:40px;border-color:#fff;background:none;color:#fff;margin-left:auto}#tw.neu{background:#f4bf2c;color:#1d2114;border-color:#f4bf2c}
body[data-hof="2"] .top{background:#0b5563}#tdlg{padding:20px 18px}#tdlg h3{margin:22px 0 8px}#tdlg .punkt{border-top:1px solid var(--line);padding:12px 0}#tdlg .punkt .row{margin-top:8px}#tdlg .punkt textarea{margin-top:8px}#tdlg [aria-pressed=true]{background:var(--wheat);border-color:var(--wheat);color:var(--onwheat)}#tdlg [data-u=fehler][aria-pressed=true]{background:var(--red);border-color:var(--red);color:#fff}#tdlg pre{white-space:pre-wrap;font-size:14px;margin:0}`;
document.head.append(css);
let urteil = lies(UK, {}), knopf, dlg;
function zeichen() { if (knopf) { knopf.textContent = fehler.length ? 'Prüfen (Fehler)' : 'Prüfen'; knopf.classList.toggle('neu', !!fehler.length || P.punkte.some(p => !urteil[p.id]?.u)) } }
const bericht = () => ['Lohnbuch ' + P.fassung + ', ' + (CHEF ? 'Chef-App' : 'Mitarbeiter-App') + ', Betrieb ' + (HOF || 1) + ', ' + new Date().toLocaleString('de-DE'), 'Gerät: ' + navigator.userAgent, 'Fenster: ' + innerWidth + ' x ' + innerHeight, '',
  ...P.punkte.map(p => { const u = urteil[p.id] || {}; return '- ' + p.titel + ': ' + ({ geht: 'geht', fehler: 'FEHLER' }[u.u] || 'nicht geprüft') + (u.t ? ' (' + u.t + ')' : '') }),
  ...(urteil.sonst?.t ? ['', 'Wünsche und Fehler:', urteil.sonst.t] : []), ...(fehler.length ? ['', 'Fehlermeldungen:', ...fehler] : [])].join('\n');
function zeige() {
  dlg.innerHTML = `<h2>Testversion</h2><p><b>${esc(P.fassung)}</b>. ${esc(P.text)}</p><p class="mute">Alles hier ist erfunden und bleibt auf diesem Gerät. Die echten Stunden sind nicht betroffen.</p>
  <h3>Betrieb</h3><p>Du bist in Betrieb ${HOF || 1}, ${HOF ? 'dem Nachbarbetrieb. Er darf die GbR-Abrechnung nur ansehen.' : 'er verwaltet die GbR.'}</p><div class="row" style="margin-top:10px"><button type="button" data-tw="hof">Zu Betrieb ${HOF ? 1 : 2} wechseln</button></div>
  <h3>Bitte prüfen</h3>${P.punkte.map(p => { const u = urteil[p.id] || {}; return `<div class="punkt" data-p="${esc(p.id)}"><b>${esc(p.titel)}</b><p class="mute">${esc(p.wie)}</p><div class="row"><button type="button" data-u="geht" aria-pressed="${u.u == 'geht'}">Geht</button><button type="button" data-u="fehler" aria-pressed="${u.u == 'fehler'}">Fehler</button></div><textarea rows="2" aria-label="Was ist passiert?" placeholder="Was ist passiert?"${u.u == 'fehler' ? '' : ' hidden'}>${esc(u.t)}</textarea></div>` }).join('')}
  <div class="punkt" data-p="sonst"><b>Weitere Fehler oder Wünsche</b><textarea rows="3" aria-label="Weitere Fehler oder Wünsche">${esc(urteil.sonst?.t)}</textarea></div>
  ${fehler.length ? `<h3>Fehlermeldungen</h3><pre>${esc(fehler.join('\n'))}</pre>` : ''}
  <div class="row go"><button type="button" class="main" data-tw="bericht">${navigator.share ? 'Ergebnis teilen' : 'Ergebnis kopieren'}</button></div><p class="mute" data-meldung role="status" style="margin-top:8px"></p>
  <h3>Werkzeuge</h3><div class="row"><button type="button" data-tw="wechsel">Zur ${CHEF ? 'Mitarbeiter-App' : 'Chef-App'}</button><button type="button" data-tw="neu">Beispieldaten neu laden</button><button type="button" data-tw="leer">Ganz leer beginnen</button><button type="button" data-tw="neues">„Was ist neu“ wieder zeigen</button></div>
  <div class="row go"><button type="button" data-tw="zu">Schließen</button></div>`;
}
async function klick(e) {
  const b = e.target.closest('button'); if (!b) return; const sage = t => dlg.querySelector('[data-meldung]').textContent = t, id = b.closest('[data-p]')?.dataset.p;
  if (b.dataset.u) { const alt = urteil[id] || {}; urteil[id] = { ...alt, u: alt.u == b.dataset.u ? '' : b.dataset.u }; merke(UK, urteil); zeichen(); for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x.dataset.u == urteil[id].u); b.closest('[data-p]').querySelector('textarea').hidden = urteil[id].u != 'fehler'; return }
  const w = b.dataset.tw;
  if (w == 'zu') dlg.close();
  if (w == 'neues') { localStorage.removeItem('lohnbuch-neues-test-' + (CHEF ? 'chef' : 'ma') + HOF); location.reload() }
  if (w == 'hof') location.href = (CHEF ? 'chef' : 'index') + (HOF ? '' : '2') + '.html';
  if (w == 'wechsel') location.href = (CHEF ? 'index' : 'chef') + HOF + '.html';
  if (w == 'neu' || w == 'leer') {
    if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Testdaten ersetzen? Nochmal tippen'; return }
    merke(DK + HOF, w == 'neu' ? beispiel(HOF) : { stamm: {}, einsaetze: {}, notizen: {}, auftraege: {}, mitglieder: {} }); for (const u of ['test-chef', 'test-ma']) localStorage.removeItem('lohnbuch-pause-' + u + HOF); location.reload();
  }
  if (w == 'bericht') {
    const t = bericht(); if (navigator.share) try { await navigator.share({ text: t }); return } catch (x) { if (x.name == 'AbortError') return }
    try { await navigator.clipboard.writeText(t); sage('Kopiert. Füge den Text bei Claude ein.') } catch { sage('Kopieren ging nicht. Mach bitte ein Bildschirmfoto.') }
  }
}
addEventListener('DOMContentLoaded', () => {
  document.querySelector('.top h1').textContent += ' ' + P.fassung + (HOF ? ', Betrieb 2' : '');
  knopf = document.createElement('button'); knopf.id = 'tw'; knopf.type = 'button'; document.querySelector('.top').append(knopf); zeichen();
  dlg = document.createElement('dialog'); dlg.id = 'tdlg'; dlg.setAttribute('aria-label', 'Testversion'); document.body.append(dlg);
  knopf.onclick = () => { urteil = lies(UK, {}); zeige(); dlg.showModal(); dlg.scrollTop = 0 }; dlg.addEventListener('click', klick);
  dlg.addEventListener('input', e => { const id = e.target.closest('[data-p]')?.dataset.p; if (id) { urteil[id] = { ...urteil[id], t: e.target.value.trim() }; merke(UK, urteil) } });
});
}
