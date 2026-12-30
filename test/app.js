/* Oberfläche für beide Apps. index.html = Mitarbeiter, chef.html = Chef (body data-app). */
{
const $ = i => document.getElementById(i), X = window.Daten, CHEF = document.body.dataset.app == 'chef';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const put = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const p2 = n => String(n).padStart(2, '0');
const day = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const hm = ms => { const d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()) };
const dDate = s => s.split('-').reverse().join('.');
const nf = (n, min = 0, max = 2) => n.toLocaleString('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });
const num = s => {
  s = String(s ?? '').trim().replace(/\s/g, ''); if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(s) ? +s : NaN;
};
const show = n => n == null ? '' : String(n).replace('.', ',');
const md = m => Math.floor(m / 60) + ':' + p2(m % 60), dez = m => nf(m / 60, 2, 2);
const same = (a, b) => (a || '').trim().toLowerCase() == (b || '').trim().toLowerCase();

/* ---------- Daten lesen ---------- */
const stamm = art => Object.values(X.S.stamm).filter(r => r.art == art && !r.deleted).map(r => ({ ...r.data, id: r.id })).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
const sname = (id, alt = '') => X.S.stamm[id]?.data?.name || alt || '';
const job = r => ({ ...r.data, id: r.id, user_id: r.user_id, abgerechnet: r.abgerechnet || '' });
const jobs = () => Object.values(X.S.einsaetze).filter(r => !r.deleted && r.data).map(job);
const done = () => jobs().filter(j => !j.laeuft).sort((a, b) => b.datum.localeCompare(a.datum) || b.von - a.von);
const running = () => jobs().filter(j => j.laeuft).sort((a, b) => b.von - a.von);
const active = () => running().find(j => j.user_id == X.id);
const wer = id => X.S.mitglieder[id]?.name || 'Unbekannt';
const team = () => Object.values(X.S.mitglieder).sort((a, b) => a.name.localeCompare(b.name, 'de'));
const kname = j => sname(j.kundeId, j.kunde) || 'Ohne Kunde', kkey = j => kname(j).trim().toLowerCase();
const mtxt = j => [sname(j.fzId, j.fahrzeug), sname(j.geId, j.geraet)].filter(Boolean).join(' + ');
const work = (j, now = Date.now()) => Math.max(0, (j.bis ?? (j.pauseSeit || now)) - j.von - (j.pauseMs || 0));
const mins = j => Math.round(work(j) / 6e4), sum = l => l.reduce((a, j) => a + mins(j), 0);
/* Machines the customer drives himself: own hours for the bill, never part of the wages. min null = same time as the job */
const xname = e => [sname(e.fzId, e.fz), sname(e.geId, e.ge)].filter(Boolean).join(' + ');
const extra = j => (j.extra || []).map(e => ({ name: xname(e), min: e.min ?? mins(j) }));
const xgr = l => gruppen(l.flatMap(extra), e => e.name).map(([n, x]) => [n, x.reduce((a, e) => a + e.min, 0)]);
const xtxt = j => extra(j).map(e => e.name + ' ohne Fahrer ' + md(e.min) + ' h').join(', '), xnam = j => (j.extra || []).map(e => xname(e) + ' ohne Fahrer').join(', ');
/* Planned orders live in their own table and only the chef writes them. An order counts as started once a job carries its id (auftragId). */
const plaene = () => Object.values(X.S.auftraege).filter(r => !r.deleted && r.data).map(r => ({ ...r.data, id: r.id, user_id: r.user_id })).sort((a, b) => a.datum.localeCompare(b.datum) || (a.zeit || '99').localeCompare(b.zeit || '99') || a.id.localeCompare(b.id));
const dazu = () => { const m = new Map(); for (const j of jobs()) if (j.auftragId) m.set(j.auftragId, [...(m.get(j.auftragId) || []), j]); return m };
/* the last job decides: "weiter" means the order is not finished and stays on the list */
const istOffen = x => !x || !x.some(j => j.laeuft) && x.reduce((a, j) => j.von > a.von ? j : a).weiter == true;
const offen = () => { const m = dazu(); return plaene().filter(p => p.user_id == X.id && istOffen(m.get(p.id))).map(p => ({ ...p, schon: m.get(p.id) })) };
const rest = p => { if (!p.schon || p.flaeche == null) return p.flaeche ?? null; const r = Math.round((p.flaeche - p.schon.reduce((a, j) => a + (j.flaeche || 0), 0)) * 100) / 100; return r > 0 ? r : null };
const tut = j => j.fahrtZu && j.arbeit == FAHRT ? 'Fahrt zu ' + kname(j) : (j.arbeit || '') + ' bei ' + kname(j), FAHRT = 'Fahrzeit';
const mitTxt = p => (p.psm?.mittel || []).map(m => m.name + (m.menge ? ' ' + show(m.menge) + ' ' + m.einheit : '')).join(' und ');
const ptxt = p => [p.schlag, p.flaeche != null ? nf(p.flaeche) + ' ha' : '', mtxt(p), xnam(p), mitTxt(p)].filter(Boolean).join(', ');
const tagN = d => { const [y, m, t] = d.split('-'); return new Date(+y, m - 1, +t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) };
/* break between two jobs: only a clock on this device, it is no working time and ends with the next start */
/* ---------- Maschinen: Auswertung, Doppelplanung, Wartung ---------- */
const mids = p => [p.fzId, p.geId, ...(p.extra || []).flatMap(e => [e.fzId, e.geId])].filter(Boolean);
/* owner of a machine: '' = own farm, id = partnership (stamm, art firma, id gbr-...), missing = not decided yet */
const gbrs = () => stamm('firma').filter(g => g.id.startsWith('gbr-'));
const besitz = m => gbrs().length ? m.gbr === '' ? 'Eigener Hof' : gbrs().find(g => g.id == m.gbr)?.name || 'Noch nicht zugeordnet' : '';
const gbrM = id => stamm('maschine').filter(m => m.gbr == id);
/* The customer gets one bill for the whole job, always. The use of a partnership's machine is settled apart from it, between the own farm and the partnership */
const gbrVon = id => { const i = X.S.stamm[id]?.data?.gbr, g = i && X.S.stamm[i]; return g && !g.deleted ? { ...g.data, id: i } : null };
const nutz = l => l.flatMap(j => { const t = mins(j); return [[j.fzId, t], [j.geId, t], ...(j.extra || []).flatMap(e => [[e.fzId, e.min ?? t], [e.geId, e.min ?? t]])].map(([id, min]) => { const g = gbrVon(id); return g && { j, id, g, min, datum: j.datum, name: sname(id), ab: j.gbrAb?.[id] || '' } }).filter(Boolean) });
/* use by the other farm: machine, date, work and time leave it, never field or driver. Only the manager of the partnership also sees the customer, on screen, not in PDF or report */
const fremdJ = () => Object.values(X.fremd?.einsaetze || {}).filter(r => !r.deleted && r.data).map(job), hofF = () => X.fremd?.stamm?.firma?.data?.name || 'Anderer Hof', hofE = () => firma() || 'Eigener Hof';
const fremdN = () => nutz(fremdJ().filter(j => !j.laeuft)).map(n => ({ ...n, hof: hofF(), bis: n.j.bis, j: { id: n.j.id, arbeit: n.j.arbeit, ...(X.gbrChef ? { kunde: X.fremd.stamm[n.j.kundeId]?.data?.name || n.j.kunde || '' } : {}) } }));
/* who needs a partnership's machine when: planned or running, own farm and the other one */
const belegt = (pl, js, hof) => { const m = new Map(gruppen(js.filter(j => j.auftragId), j => j.auftragId)); return [...pl.filter(p => istOffen(m.get(p.id))), ...js.filter(j => j.laeuft)].flatMap(p => [...new Set(mids(p))].filter(gbrVon).map(id => ({ id, datum: p.datum, zeit: p.zeit || '', laeuft: !!p.laeuft, hof }))) };
const fremdB = () => X.fremd ? belegt(Object.values(X.fremd.auftraege || {}).filter(r => !r.deleted && r.data).map(r => ({ ...r.data, id: r.id })), fremdJ(), hofF()) : [];
function belegung(d) {
  if (!X.fremd) return ''; const l = [...belegt(plaene(), jobs(), hofE()), ...fremdB()].filter(b => b.datum == d).sort((a, b) => sname(a.id).localeCompare(sname(b.id), 'de') || (a.zeit || '99').localeCompare(b.zeit || '99'));
  return '<h3>GbR-Maschinen an diesem Tag</h3>' + (l.map(b => `<div class="item"><b>${esc(sname(b.id))}</b><span class="r">${b.laeuft ? 'Läuft' : b.zeit ? b.zeit + ' Uhr' : 'Ohne Uhrzeit'}</span><span class="mute">${esc(b.hof)}</span></div>`).join('') || '<p class="mute">Noch von keinem Hof eingeplant.</p>');
}
const minS = l => l.reduce((a, n) => a + n.min, 0);
let gz = 'm';
const gzeit = () => gz == 'm' ? amon : gz == 'j' ? amon.slice(0, 4) : '', gzN = () => gz == 'm' ? monat(amon) : gz == 'j' ? 'Jahr ' + amon.slice(0, 4) : 'gesamte Zeit';
/* key: id of the partnership, with |f for the use by the other farm */
const gid = k => k.split('|')[0], gbrL = k => (k.endsWith('|f') ? fremdN() : nutz(done())).filter(n => n.datum.startsWith(gzeit()) && n.g.id == gid(k)).sort((a, b) => a.datum.localeCompare(b.datum)), gbrAlle = k => [...gbrL(gid(k)), ...gbrL(gid(k) + '|f')].sort((a, b) => a.datum.localeCompare(b.datum)), gbrR = id => { const l = gbrL(id), o = l.filter(n => !n.ab); return o.length ? o : l };
function gbrSetze(l, v) { if (!X.gbrChef) return; for (const [id, x] of gruppen(l, n => n.j.id)) { const f = x[0].hof, d = (f ? X.fremd : X.S).einsaetze[id].data, a = { ...d.gbrAb }; for (const n of x) { const w = v(n); w ? a[n.id] = w : delete a[n.id] } f ? X.setzeFremd(id, a) : X.setze('einsaetze', id, { data: { ...d, gbrAb: a } }) } }
/* the reminder inside the customer's bill */
function gbrHinweis(l) {
  if (!amPC()) return ''; /* everything about settling with a partnership stays on the PC */
  return gruppen(nutz(l), n => n.g.id).map(([id, x]) => {
    const o = x.filter(n => !n.ab), y = o.length ? o : x, m = esc([...new Set(y.map(n => n.name))].join(', ')), g = esc(y[0].g.name), h = md(minS(y)) + ' h';
    return `<div class="gbrh${o.length ? '' : ' abger'}"><p><b>${m}: gehört der ${g}</b></p><p>Die Nutzung bei diesem Kunden (${h}) ${X.gbrChef ? 'rechnest du extra mit der GbR ab' : 'berechnet dir die GbR extra. Der Kunde bekommt trotzdem eine Rechnung über den ganzen Einsatz'}. ${o.length ? 'Noch offen.' : 'Schon mit der GbR abgerechnet.'}</p><button data-wen="gbr:${esc(id)}">Zur GbR-Abrechnung</button></div>`;
  }).join('');
}
function gbrAbr() {
  if (!amPC() || !gbrs().length) return '';
  const lose = [...new Set(done().filter(j => j.datum.startsWith(gzeit())).flatMap(mids))].filter(id => X.S.stamm[id] && !X.S.stamm[id].deleted && besitz(X.S.stamm[id].data) == 'Noch nicht zugeordnet').map(id => sname(id));
  return `<h2 style="margin-top:40px">${X.gbrChef ? 'Mit der GbR abrechnen' : 'GbR-Abrechnung ansehen'}</h2><p class="mute" style="margin:6px 0 14px">${X.gbrChef ? 'Nutzung der GbR-Maschinen, getrennt von der Rechnung an den Kunden.' : 'Die Nutzung der GbR-Maschinen rechnet der Geschäftsführer der GbR ab. Du siehst hier alles, kannst aber nichts ändern.'}${!X.fremd ? '' : X.gbrChef ? ' Vom anderen Hof erscheinen nur Einsätze mit einer GbR-Maschine. Den Kunden siehst nur du als Geschäftsführer, in PDF und Bericht steht er nicht.' : ' Vom anderen Hof erscheinen nur Einsätze mit einer GbR-Maschine, ohne Kunde und Fahrer. Bei deinen eigenen sieht der Geschäftsführer auch den Kunden.'}</p><label style="max-width:340px;margin-bottom:18px">Zeitraum<select id="gbr-z">${[['m', monat(amon)], ['j', 'Jahr ' + amon.slice(0, 4)], ['a', 'Gesamte Zeit']].map(([w, t]) => `<option value="${w}"${w == gz ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` +
    (lose.length ? `<p class="miss" style="margin-bottom:14px">Noch keinem Besitzer zugeordnet: ${esc(lose.join(', '))}. Das änderst du unter Betrieb bei der Maschine.</p>` : '') +
    gbrs().flatMap(g => X.fremd ? [[g, g.id, hofE()], [g, g.id + '|f', hofF()]] : [[g, g.id, '']]).map(([g, id, hof]) => {
      const k = 'gbr:' + id, l = gbrL(id), ab = l.filter(n => n.ab), auf = wen == k, fertig = l.length && ab.length == l.length;
      return `<section class="kunde${auf ? ' auf' : ''}${fertig ? ' fertig' : ''}"><h3><button class="klapp" data-wen="${esc(k)}" aria-expanded="${auf}"><span class="kn">${esc(g.name + (hof ? ', ' + hof : ''))}<span class="mute">${!l.length ? 'Keine Nutzung in diesem Zeitraum' : l.length + (l.length > 1 ? ' Nutzungen' : ' Nutzung') + (fertig ? ', abgerechnet' : ab.length ? ', davon ' + ab.length + ' abgerechnet' : ', noch offen')}</span></span><span class="ks">${md(minS(l))} h</span></button></h3>${auf && l.length ? gbrAuf(id, l) : ''}</section>`;
    }).join('');
}
function gbrAuf(id, l) {
  const r = gbrR(id), offen = r.some(n => !n.ab), teils = r.length < l.length;
  return `<div class="posten">${l.map(n => `<${n.hof ? 'div' : 'button'} class="item${n.ab ? ' abger' : ''}"${n.hof ? '' : ` data-job="${esc(n.j.id)}"`}><b>${dDate(n.datum)}, ${esc(n.name)}</b><b class="r">${md(n.min)} h</b><span class="mute">${esc((n.hof ? [n.j.kunde && 'bei ' + n.j.kunde, n.j.arbeit] : ['bei ' + kname(n.j), n.j.arbeit, n.j.schlag, wer(n.j.user_id)]).filter(Boolean).join(', '))}</span>${n.ab ? `<span></span><span class="mute">Mit der GbR abgerechnet am ${dDate(n.ab)}</span>` : ''}</${n.hof ? 'div' : 'button'}>`).join('')}
    <div class="sum">${teils ? `<span>Schon abgerechnet</span><span>${md(minS(l) - minS(r))} h</span>` : ''}${gruppen(r, n => n.name).map(([t, x]) => `<span>${esc(t)}</span><span>${md(minS(x))} h</span>`).join('')}<b class="big">${teils ? 'Noch offen' : 'Summe'}</b><b class="big">${md(minS(r))} h</b><span>${offen ? 'Für die GbR' : 'Abgerechnet'}</span><b>${dez(minS(r))} Stunden</b></div>
    <div class="row go">${!X.gbrChef ? '' : offen ? '<button class="main" data-gmark>Mit der GbR abgerechnet</button>' : '<button data-gzur>Abrechnung zurücknehmen</button>'}<button data-gpdf>PDF für die GbR</button><button data-gber>Bericht für Teilhaber</button><button data-gcopy>Kopieren</button></div><p class="mute small" style="margin-top:10px">Der Bericht für Teilhaber zeigt alle Nutzungen im gewählten Zeitraum, aber keine Kunden, Schläge und Fahrer.</p></div>`;
}
const gbrTitel = (id, r) => `Nutzung der Maschinen der ${X.S.stamm[gid(id)].data.name}${r[0]?.hof ? ' durch ' + r[0].hof : ''}, ${gzN()}`;
const gbrText = (id, r) => [gbrTitel(id, r), ...(firma() && !r[0]?.hof ? ['Erfasst von: ' + firma()] : []), '', ...r.map(n => `${dDate(n.datum)}  ${n.name}${n.hof ? '' : ' bei ' + kname(n.j)}, ${n.j.arbeit}: ${md(n.min)} h`), '', ...gruppen(r, n => n.name).map(([t, x]) => `${t}: ${dez(minS(x))} Stunden`), `Summe: ${dez(minS(r))} Stunden`].join('\n');
function gbrPdf(id, r) { const f = r[0]?.hof; pdf(gbrTitel(id, r), r, n => n.name, [['Datum', 54, n => dDate(n.datum)], ['Maschine', 0, n => n.name], ...(f ? [] : [['Bei Kunde', 0, n => kname(n.j)]]), ['Arbeit', 0, n => n.j.arbeit], ...(f ? [] : [['Schlag', 0, n => n.j.schlag]]), ['Stunden', 46, n => dez(n.min), 1]]) }
/* for the other partners: what was used and whether it is settled, without customers, fields and drivers */
function gbrBericht(id) { pdf(`Bericht für die Teilhaber der ${X.S.stamm[gid(id)].data.name}, ${gzN()}`, gbrAlle(id), n => n.name, [['Datum', 54, n => dDate(n.datum)], ['Maschine', 0, n => n.name], ['Arbeit', 0, n => n.j.arbeit], ['Genutzt von', 0, n => n.hof || hofE()], ['Stand', 0, n => n.ab ? 'abgerechnet am ' + dDate(n.ab) : 'noch offen'], ['Stunden', 46, n => dez(n.min), 1]]) }
function gbrDaten(name, hoefe, id) {
  if (!name) throw Error('Bitte einen Namen für die GbR eintragen.');
  if (gbrs().some(g => g.id != id && same(g.name, name))) throw Error('Diese GbR gibt es schon.');
  return { name, hoefe };
}
const nurSehen = (titel, zeilen) => open({ kind: 'fest' }, `<h2>${esc(titel)}</h2>${zeilen.filter(Boolean).map(z => `<p>${esc(z)}</p>`).join('')}<p class="mute" style="margin-top:12px">Das verwaltet der Geschäftsführer der GbR. Du kannst es hier nur ansehen.</p>` + foot(false, '', ''));
function besitzFeld(m, alt) {
  if (!X.gbrChef) return '';
  const l = gbrs(), da = m.gbr === '' || l.some(g => g.id == m.gbr), offen = l.length && !da;
  return `<label class="full">Gehört<select id="x-gbr">${offen ? '<option value="?">Bitte wählen</option>' : ''}<option value="">Eigener Hof</option>${l.map(g => `<option value="${esc(g.id)}"${g.id == m.gbr ? ' selected' : ''}>${esc(g.name)}${g.hoefe ? ' (' + esc(g.hoefe) + ')' : ''}</option>`).join('')}<option value="neu">+ Neue GbR anlegen</option></select></label><div class="two full" id="x-gneu" hidden>${gbrFelder({})}</div>`;
}
const gbrFelder = g => f('x-gname', 'Name der GbR', g.name, 'full maxlength="60" placeholder="z. B. Muster GbR"') + f('x-ghoefe', 'Beteiligte Höfe', g.hoefe, 'full maxlength="120" placeholder="z. B. Hof A, Hof B, Hof C"');
function openGbr(id) {
  const l = id ? gbrM(id) : []; if (id && X.gemein(id)) return nurSehen(sname(id), [X.S.stamm[id].data.hoefe && 'Beteiligte Höfe: ' + X.S.stamm[id].data.hoefe, 'Maschinen: ' + (l.map(m => m.name).join(', ') || 'noch keine')]);
  open({ kind: 'gbr', id: id || 'gbr-' + uid() }, `<h2>${id ? 'GbR ändern' : 'Neue GbR'}</h2><div class="two">${gbrFelder(id ? X.S.stamm[id].data : {})}</div>${id ? `<p class="mute" style="margin-top:12px">${l.length ? 'Maschinen: ' + esc(l.map(m => m.name).join(', ')) : 'Noch keine Maschine zugeordnet. Das geht bei jeder Maschine im Feld „Gehört“.'}</p>` : ''}` + foot(id));
}
/* what each machine did: hours of the job, for machines without driver their own hours. The area belongs to the main machines only */
function leistung(l) {
  const m = new Map(), dazu = (id, alt, min, ha, j) => { const k = id || (alt || '').trim().toLowerCase(); if (!k) return; const e = m.get(k) || { id, name: sname(id, alt), min: 0, ha: 0, jobs: new Set() }; e.min += min; e.ha += ha; e.jobs.add(j.id); m.set(k, e) };
  for (const j of l) { const t = mins(j), ha = j.flaeche || 0; dazu(j.fzId, j.fahrzeug, t, ha, j); dazu(j.geId, j.geraet, t, ha, j); for (const e of j.extra || []) { dazu(e.fzId, e.fz, e.min ?? t, 0, j); dazu(e.geId, e.ge, e.min ?? t, 0, j) } }
  return [...m.values()].sort((a, b) => b.min - a.min);
}
/* one driver may use his machine at several customers a day. It clashes with another driver or at the same time */
function doppelt(neu, ohne = '') {
  const m = dazu(), da = [...plaene().filter(p => p.id != ohne && istOffen(m.get(p.id))), ...running().filter(j => !ohne || j.auftragId != ohne)], r = new Set();
  neu.forEach((p, i) => { for (const q of [...neu.slice(i + 1), ...da]) if (q.datum == p.datum && q.id !== p.id && (q.user_id != p.user_id || p.zeit && p.zeit == q.zeit)) { const x = mids(q), b = [...new Set(mids(p))].filter(id => x.includes(id)).map(id => sname(id)); if (b.length) r.add(`${b.join(' und ')} auch bei ${kname(q)} (${q.zeit ? q.zeit + ' Uhr, ' : ''}${wer(q.user_id)}).`) } });
  const fb = fremdB(); for (const p of neu) for (const q of fb) if (q.datum == p.datum && mids(p).includes(q.id)) r.add(`${sname(q.id)} auch bei ${q.hof} (${q.zeit ? q.zeit + ' Uhr' : q.laeuft ? 'läuft gerade' : 'ohne Uhrzeit'}).`);
  return r.size ? ['Doppelt verplant:', ...r] : [];
}
const stunden = s => num(String(s ?? '').replace(/\.(?=\d{3}(\D|$))/g, '')), std0 = n => nf(n, 0, 0);
/* counter: the last reading plus the hours recorded since then. Work outside the app is missing until the next reading */
const zaehler = m => (m.zst || 0) + done().filter(j => j.bis > (m.zts || 0)).reduce((a, j) => { const t = mins(j); return a + (j.fzId == m.id || j.geId == m.id ? t : 0) + (j.extra || []).reduce((b, e) => b + (e.fzId == m.id || e.geId == m.id ? e.min ?? t : 0), 0) }, 0) / 60 + (m.gbr && X.fremd ? minS(fremdN().filter(n => n.id == m.id && n.bis > (m.zts || 0))) / 60 : 0);
function plusMonate(s, n) { const [y, m, t] = s.split('-').map(Number), d = new Date(y, m - 1 + n, 1); d.setDate(Math.min(t, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return day(d) }
function faellig(m) {
  const jetzt = zaehler(m);
  return (m.wart || []).map((w, i) => {
    if (w.art == 'm') { const am = plusMonate(w.am, w.alle), t = Math.round((new Date(am + 'T12:00') - new Date(day() + 'T12:00')) / 864e5); return { ...w, i, m, rest: t / 30, bald: t <= 14, text: t < 0 ? 'seit ' + dDate(am) + ' fällig' : t ? 'fällig am ' + dDate(am) : 'heute fällig' } }
    const r = w.bei + w.alle - jetzt; return { ...w, i, m, rest: r / 50, bald: r <= w.alle / 10, text: r <= 0 ? r > -.5 ? 'jetzt fällig' : 'seit ' + std0(-r) + ' Std. fällig' : 'in ' + (r < 1 ? 'unter 1' : std0(r)) + ' Std.' };
  }).sort((a, b) => a.rest - b.rest);
}
const wrow = (w = {}) => { const n = ++xn, m = w.art == 'm'; return `<div class="two xr">${f('wa-' + n, 'Was ist zu tun?', w.was, 'full class="w-was" placeholder="z. B. Ölwechsel" maxlength="60"')}${f('wb-' + n, 'Alle', show(w.alle), 'class="w-alle" inputmode="numeric" placeholder="z. B. 250"')}<label>Einheit<select class="w-art" id="wc-${n}"><option value="h">Stunden</option><option value="m"${m ? ' selected' : ''}>Monate</option></select></label><label class="full" ${m ? 'hidden' : ''}>Zuletzt gemacht bei Stunde<input class="w-bei" id="wd-${n}" inputmode="decimal" autocomplete="off" placeholder="leer = gerade eben" value="${esc(w.bei == null ? '' : show(Math.round(w.bei * 10) / 10))}"></label><label class="full" ${m ? '' : 'hidden'}>Zuletzt gemacht am<input class="w-am" id="we-${n}" type="date" value="${esc(w.am || day())}"></label><button type="button" data-xweg>Entfernen</button></div>` };
function wartFeld(m) {
  return `${f('x-zst', 'Betriebsstunden jetzt (Zähler ablesen)', '', 'full inputmode="decimal" placeholder="' + (m.zts ? 'geschätzt ' + std0(zaehler(m)) : 'z. B. 3450') + '"')}<p class="mute small full">${m.zts ? 'Zuletzt abgelesen am ' + dDate(day(new Date(m.zts))) + ': ' + nf(m.zst, 0, 1) + '. Leer lassen, wenn du nicht neu abgelesen hast. ' : 'Ohne Zähler leer lassen. '}Die App zählt nur die hier erfassten Stunden dazu. Läuft die Maschine auch für den eigenen Hof, trag den Zähler ab und zu neu ein.</p>
  <div class="full"><h3 style="margin:4px 0 10px">Wartung</h3><div id="w-list">${(m.wart || []).map(wrow).join('')}</div><button type="button" data-wneu>+ Wartung</button></div>`;
}
function readWart(alt) {
  const z = stunden($('x-zst').value); if (Number.isNaN(z)) throw Error('Betriebsstunden: bitte eine Zahl eingeben, zum Beispiel 3450.');
  const n = { zst: z ?? alt.zst ?? 0, zts: z == null ? alt.zts || 0 : Date.now() }, jetzt = z ?? zaehler(alt);
  /* without any counter reading, counting starts today and not with the first job ever recorded */
  if (z == null && !alt.zts && $('w-list').children.length) n.zts = Date.now();
  const nun = n.zts == (alt.zts || 0) ? jetzt : n.zst;
  n.wart = [...$('w-list').children].map(r => {
    const q = c => r.querySelector('.w-' + c).value.trim(), was = q('was'), alle = stunden(q('alle')), art = q('art');
    if (!was) throw Error('Wartung: bitte eintragen, was zu tun ist.'); if (!(alle > 0)) throw Error(was + ': bitte eintragen, nach wie vielen Stunden oder Monaten.');
    if (art == 'm') { if (!Number.isInteger(alle) || alle > 240) throw Error(was + ': bitte ganze Monate eingeben.'); if (!q('am')) throw Error(was + ': bitte das Datum der letzten Wartung eintragen.'); return { was, alle, art, am: q('am') } }
    const bei = stunden(q('bei')); if (Number.isNaN(bei)) throw Error(was + ': bitte bei der letzten Wartung eine Zahl eingeben.');
    if (bei > nun + 1) throw Error(was + ': Die letzte Wartung liegt über dem Zählerstand von ' + std0(nun) + '.');
    return { was, alle, art, bei: bei ?? nun };
  });
  return n;
}

/* ---------- Füllhilfe: rechnet nur, speichert keine Einsätze ---------- */
const FK = 'lohnbuch-fuellhilfe';
function fuellAuf() {
  let g = {}; try { g = JSON.parse(localStorage.getItem(FK)) || {} } catch {}
  const ha = $('s-ha').value.trim() || show(active()?.flaeche ?? null), e = g.e == 'm³' ? 'm³' : 'l';
  open({ kind: 'fuell' }, `<h2>Füllhilfe</h2><div class="two">${f('g-ha', 'Fläche in ha', ha, 'inputmode="decimal" placeholder="z. B. 12,5"')}<label>Einheit<select id="g-e"><option value="l">Liter</option><option value="m³"${e == 'm³' ? ' selected' : ''}>Kubikmeter</option></select></label>${f('g-m', 'Menge je Hektar', g.m, 'inputmode="decimal" placeholder="z. B. 200"')}${f('g-f', 'Größe von Fass oder Tank', g.f, 'inputmode="decimal" placeholder="z. B. 3000"')}${f('g-r', 'Noch im Fass (freiwillig)', '', 'inputmode="decimal"')}${f('g-d', 'Mittel je Hektar (freiwillig)', '', 'inputmode="decimal" placeholder="z. B. 1,5"')}</div><div id="g-erg" role="status" style="margin-top:16px"></div><p class="err" id="d-err" role="alert"></p><div class="foot row"><button type="button" data-close>Schließen</button></div>`);
}
function fuellRechne() {
  const v = i => $('g-' + i).value, e = v('e'), ha = num(v('ha')), m = stunden(v('m')), fass = stunden(v('f')), rest = stunden(v('r')), mit = num(v('d')), aus = $('g-erg'), z = n => nf(n, 0, e == 'l' ? 0 : 1) + ' ' + e, w = n => nf(n, 0, 2);
  $('d-err').textContent = [ha, m, fass, rest, mit].some(Number.isNaN) ? 'Bitte nur Zahlen eingeben, zum Beispiel 4,5.' : '';
  try { localStorage.setItem(FK, JSON.stringify({ e, m: v('m'), f: v('f') })) } catch {}
  if (!(ha > 0 && m > 0 && fass > 0) || Number.isNaN(rest) || Number.isNaN(mit)) return aus.innerHTML = '<p class="mute">Trag Fläche, Menge je Hektar und Größe ein, dann rechnet die App.</p>';
  const ges = ha * m, neu = Math.max(0, ges - (rest || 0)), n = Math.ceil(neu / fass - 1e-9), letzte = neu - (n - 1) * fass, voll = n > 1 && letzte > fass - 1e-6 ? n : n - 1;
  const zeile = (t, r, u = '') => `<div class="item"><b>${t}</b><b class="r">${r}</b>${u ? `<span class="mute full">${u}</span>` : ''}</div>`, mittel = x => mit ? 'Mittel dazu: ' + w(x / m * mit) : '';
  aus.innerHTML = zeile('Gesamt', z(ges), mit ? 'Mittel für die ganze Fläche: ' + w(ha * mit) : '') + (!n ? zeile('Füllungen', 'keine', 'Was noch im Fass ist, reicht.') :
    zeile('Füllungen', n, rest ? 'Neu gebraucht werden ' + z(neu) + '.' : '') + (voll > 0 ? zeile(voll == 1 ? '1 volle Füllung' : voll + ' volle Füllungen', z(fass), [`Reicht je für ${w(fass / m)} ha`, mittel(fass)].filter(Boolean).join('. ')) : '') +
    (voll < n ? zeile(n == 1 ? 'Einfüllen' : 'Letzte Füllung', z(letzte), [`Reicht für ${w(letzte / m)} ha`, mittel(letzte)].filter(Boolean).join('. ')) : '') +
    (voll > 0 && voll < n ? zeile('Oder gleichmäßig', n + ' mal ' + z(neu / n), mittel(neu / n)) : ''));
}

/* ---------- Datensicherung ---------- */
const SICH = ['stamm', 'einsaetze', 'auftraege', 'notizen'];
const letzteS = () => { const d = X.S.stamm.sicherung?.data?.am; return /^\d{4}-\d\d-\d\d$/.test(d) ? d : '' };
const sichFaellig = () => { const d = letzteS(); return d ? plusMonate(d, 1) <= day() : jobs().length > 0 };
async function sichern() {
  if (!X.DEMO) await X.abgleich();
  const alles = X.DEMO || X.zustand == 'ok', b = { app: 'lohnbuch-sicherung', fassung: FASSUNG, erstellt: new Date().toISOString(), mitglieder: Object.values(X.S.mitglieder), ...Object.fromEntries(SICH.map(t => [t, Object.values(X.S[t])])) };
  lade(JSON.stringify(b), 'application/json', 'Lohnbuch Sicherung ' + day(), 'json');
  if (!alles) return toast('Keine Verbindung: Gesichert ist nur der Stand auf diesem Gerät. Bitte später wiederholen.');
  X.setze('stamm', 'sicherung', { art: 'firma', deleted: false, data: { am: day() } }); merkeU({}); toast('Sicherung liegt bei deinen Downloads');
}
/* Work done on the PC: ask once whether to back it up, when billing is left or nothing happened for two minutes. "Später" rests for two hours */
const UK = 'lohnbuch-ungesichert' + (X.DEMO ? '-test' : '') + X.HOF; let zuletztG = Date.now(), abrNeu = false;
const ungesichert = () => { try { return JSON.parse(localStorage.getItem(UK)) || {} } catch { return {} } }, merkeU = v => { try { localStorage.setItem(UK, JSON.stringify(v)) } catch {} };
if (CHEF) {
  const setze = X.setze; X.setze = (...a) => { if (amPC() && a[1] != 'sicherung') { merkeU({ ...ungesichert(), neu: true }); abrNeu ||= tab == 'abr' } return setze(...a) };
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, () => zuletztG = Date.now(), true);
  setInterval(() => { if (Date.now() - zuletztG > 12e4) sichFrage() }, 10000);
}
function sichFrage() {
  const u = ungesichert(); if (!u.neu || Date.now() < (u.ruhe || 0) || !amPC() || document.hidden || $('app').hidden || document.querySelector('dialog[open]')) return;
  abrNeu = false; merkeU({ ...u, ruhe: Date.now() + 72e5 });
  open({ kind: 'frage', ja: () => { merkeU({ neu: true }); sichern() } }, `<h2>Daten jetzt sichern?</h2><p>Du hast seit der letzten Sicherung etwas geändert. Die Datei landet bei deinen Downloads.</p><p class="mute" style="margin-top:10px">${letzteS() ? 'Letzte Sicherung: ' + dDate(letzteS()) : 'Es gibt noch keine Sicherung.'}</p><p class="err" id="d-err" role="alert"></p><div class="foot row"><button class="main" type="submit">Jetzt sichern</button><button type="button" data-close>Später</button></div>`);
}
/* brings back what is missing altogether, never changes or revives an existing row */
async function zurueckholen(file) {
  let b; try { b = JSON.parse(await file.text()); if (b.app != 'lohnbuch-sicherung' || SICH.some(t => !Array.isArray(b[t]))) throw 0 } catch { return toast('Das ist keine Sicherung vom Lohnbuch') }
  if (!X.DEMO) { await X.abgleich(); if (X.zustand != 'ok') return toast('Dafür braucht die App eine Verbindung') }
  const l = []; let fremd = 0;
  for (const t of SICH) for (const r of b[t]) {
    if (!r || r.deleted || !/^[\w-]{1,60}$/.test(r.id) || X.S[t][r.id] || (t == 'notizen' ? typeof r.text != 'string' : !r.data || typeof r.data != 'object') || r.data?.laeuft || t == 'stamm' && !ART[r.art] && r.art != 'firma') continue;
    if (t != 'stamm' && !X.S.mitglieder[r.user_id]) { fremd++; continue }
    l.push([t, r.id, t == 'stamm' ? { art: r.art, data: r.data } : t == 'notizen' ? { user_id: r.user_id, text: r.text.slice(0, 2000), erledigt: !!r.erledigt } : t == 'einsaetze' ? { user_id: r.user_id, data: r.data, abgerechnet: /^\d{4}-\d\d-\d\d$/.test(r.abgerechnet) ? r.abgerechnet : null } : { user_id: r.user_id, data: r.data }]);
  }
  const vom = dDate(String(b.erstellt).slice(0, 10)), ohne = fremd ? ` Nicht zurückgeholt wird, was zu Mitarbeitern gehört, die es hier nicht gibt (${fremd}).` : '';
  if (!l.length) return toast('Es fehlt nichts aus dieser Sicherung.' + ohne);
  const z = t => l.filter(x => x[0] == t).length;
  open({ kind: 'frage', ja: () => { for (const [t, id, w] of l) X.setze(t, id, { ...w, deleted: false }); toast(l.length + (l.length > 1 ? ' Einträge' : ' Eintrag') + ' zurückgeholt') } }, `<h2>Fehlendes zurückholen?</h2><p>In der Sicherung vom ${esc(vom)} stehen Einträge, die hier fehlen:</p><p style="margin:10px 0"><b>${[[z('einsaetze'), 'Einsätze'], [z('auftraege'), 'Aufträge'], [z('stamm'), 'Kunden, Maschinen, Arbeiten und Schläge'], [z('notizen'), 'Notizen']].filter(x => x[0]).map(x => x[1] + ': ' + x[0]).join('<br>')}</b></p><p>Vorhandenes bleibt unverändert. Was du gelöscht hast, bleibt gelöscht.${ohne}</p><p class="err" id="d-err" role="alert"></p><div class="foot row"><button class="main" type="submit">Ja, zurückholen</button><button type="button" data-close>Abbrechen</button></div>`);
}

const PK = () => 'lohnbuch-pause-' + X.id + X.HOF;
const zwi = () => { let t = 0; try { t = +localStorage.getItem(PK()) } catch {} return t && Date.now() - t < 12 * 36e5 && !jobs().some(j => j.user_id == X.id && (j.laeuft || j.bis > t)) ? t : 0 };
const setZwi = t => { try { t ? localStorage.setItem(PK(), t) : localStorage.removeItem(PK()) } catch {} };
const gruppen = (l, f) => { const g = new Map(); for (const j of l) { const k = f(j); g.has(k) ? g.get(k).push(j) : g.set(k, [j]) } return [...g] };
const firma = () => X.S.stamm.firma?.data?.name || '';
const bild = () => { const r = X.S.stamm.titel, b = r && !r.deleted && r.data?.bild; return typeof b == 'string' && b.startsWith('data:image/jpeg;base64,') ? b : '' };
/* the photo lives in the database, so only members of the business can see it */
function titel() { const b = bild(), i = $('titel'); if (i._b !== b) { i._b = b; b ? i.src = b : i.removeAttribute('src'); i.hidden = !b; $('hero').querySelector('.scene').style.display = b ? 'none' : '' } }
async function klein(file) {
  const url = URL.createObjectURL(file);
  try {
    const i = new Image(); i.src = url; await i.decode();
    const s = Math.min(1, 1280 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s);
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    for (const q of [.8, .6, .4]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 5e5 || q == .4) return d }
  } finally { URL.revokeObjectURL(url) }
}
const live = (id, art) => stamm(art).some(m => m.id == id) ? id : '';
const saveJob = (id, j) => { const { id: _, user_id, abgerechnet, ...data } = j; X.setze('einsaetze', id, { user_id: user_id || X.id, abgerechnet: abgerechnet || null, data, deleted: false }) };

/* ---------- Schläge ----------
   stamm art 'schlag': name, kundeId, ha, notiz, g (Flächen, siehe karte.js), zu (Zufahrten [[Breite, Länge], ...], früher nur eine als [Breite, Länge]). Name und ha stehen zusätzlich im Einsatz, freier Text bleibt möglich */
const sfind = (kid, name) => kid && name ? stamm('schlag').find(s => s.kundeId == kid && same(s.name, name))?.id || '' : '';
const feld = o => { if (!o?.schlag) return; const r = X.S.stamm[o.schlagId], i = r && !r.deleted ? r.id : sfind(o.kundeId, o.schlag); return i ? { ...X.S.stamm[i].data, id: i } : undefined };
const zuf = s => !s?.zu?.length ? [] : Array.isArray(s.zu[0]) ? s.zu : [s.zu];
const hatKarte = s => !!s && (s.g?.length > 0 || zuf(s).length > 0);
const hinA = s => { const l = zuf(s), m = !l.length && Karte.mitte(s.g || []); return (m ? [m] : l).map((z, i) => `<a class="knopf" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&amp;destination=${+z[0]},${+z[1]}">${l.length > 1 ? 'Zur Zufahrt ' + (i + 1) : 'Hinfahren'}</a>`).join('') };
/* ---------- Pflanzenschutz ----------
   Record of spraying, kept with the job (einsatz.data.psm). The file for the authority follows the JSON standard of the Julius Kühn-Institut, version 1.0.0:
   https://dipage.julius-kuehn.de/de/downloads  One record per product and field. Crop names and EPPO codes from the crop list of the BVL, January 2026 */
const KULTUREN = Object.entries({ TRZAW: 'Winterweichweizen', TRZAS: 'Sommerweichweizen', TRZSP: 'Dinkel', TRZDU: 'Hartweizen', HORVW: 'Wintergerste', HORVS: 'Sommergerste', SECCW: 'Winterroggen', TTLWI: 'Wintertriticale', AVESA: 'Sommerhafer', AVESW: 'Winterhafer', BRSNW: 'Winterraps', BRSNS: 'Sommerraps', ZEAMX: 'Mais', VICFM: 'Ackerbohne', PIBSA: 'Futtererbse', GLXMA: 'Sojabohne', LUPAN: 'Blaue Lupine', SOLTU: 'Kartoffel', BEAVA: 'Zuckerrübe', BEAVC: 'Futterrübe', BRSOL: 'Weißkohl', BRSOR: 'Rotkohl', DAUCS: 'Möhre', ALLCE: 'Speisezwiebel', NNNFW: 'Wiesen, Weiden', NNKGS: 'Kleegras', NNNLK: 'Klee-Arten', MEDSA: 'Luzerne', LOLPE: 'Deutsches Weidelgras', LOLMU: 'Welsches Weidelgras', PHCTA: 'Phacelia', SINAL: 'Senf', RAPSO: 'Oelrettich', HELAN: 'Sonnenblume', LIUUT: 'Lein', YSTEG: 'Getreidestoppel', YSTBN: 'Rapsstoppel', YSTZE: 'Maisstoppel', YSTIL: 'Stilllegungsflächen' });
const WINTER = ['TRZAW', 'TRZSP', 'HORVW', 'SECCW', 'TTLWI', 'AVESW', 'BRSNW'], EINHEIT = ['l/ha', 'ml/ha', 'kg/ha', 'g/ha'];
const eigen = j => !!X.S.stamm[j.kundeId]?.data?.eigen, spritzt = n => /spritz|pflanzenschutz/i.test(n || ''), spritzJ = j => spritzt(j.arbeit) || spritzt(sname(j.geId, j.geraet));
const abrJobs = () => done().filter(j => !eigen(j)); /* work for the own farm is never billed */
/* year of the harvest: winter crops sown in autumn belong to the next year */
const ernte = (eppo, d) => d ? String(+d.slice(0, 4) + (WINTER.includes(eppo) && +d.slice(5, 7) >= 8 ? 1 : 0)) : '';
const psmOrt = j => { const s = feld(j), m = s?.g?.length && Karte.mitte(s.g); return m ? { b: m[0], l: m[1], ha: s.ha ?? null } : null };
const ortVon = j => j.psm?.ort || psmOrt(j);
function psmFehlt(j) {
  const p = j.psm; if (!p) return ['alle Angaben zum Mittel']; if (p.plan) return ['Bestätigung nach dem Spritzen']; /* still what the chef planned */
  const m = p.mittel || [], wie = (l, t) => l.length ? [t + (m.length > 1 ? ' bei ' + l.map(x => x.name || 'Mittel').join(', ') : '')] : [];
  return [...(p.kultur?.eppo && p.kultur.name ? [] : ['Kultur']), ...(m.length ? [] : ['Mittel']), ...wie(m.filter(x => !x.name), 'Name des Mittels'), ...wie(m.filter(x => !x.nr), 'Zulassungsnummer'), ...wie(m.filter(x => !(x.menge > 0)), 'Menge'),
    ...(p.an?.vor && p.an.nach ? [] : ['Name des Anwenders']), ...(j.flaeche > 0 ? [] : ['Fläche']), ...(ortVon(j) ? [] : [j.schlag ? 'Schlag auf der Karte' : 'Schlag'])];
}
/* everything with a record, plus spraying on the own fields where it was forgotten */
const psmJobs = () => done().filter(j => j.psm || eigen(j) && spritzJ(j));
const psmMittel = () => { const r = new Map(); for (const j of [...done(), ...plaene()]) for (const m of j.psm?.mittel || []) if (m.name && !r.has(m.name.toLowerCase())) r.set(m.name.toLowerCase(), m); return [...r.values()] };
const psmName = id => { const p = done().find(j => j.user_id == id && j.psm?.an?.nach)?.psm.an; if (p) return p; const t = wer(id).trim().split(/\s+/); return t.length > 1 ? { vor: t.slice(0, -1).join(' '), nach: t.at(-1) } : { vor: '', nach: t[0] } };
const psmRow = (m = {}) => { const n = ++xn; return `<div class="two xr" data-id="${esc(m.id || '')}">${f('pm-' + n, 'Mittel', m.name, 'full class="m-name" list="ps-l" maxlength="120" placeholder="Name wie auf der Packung"')}${f('pn-' + n, 'Zulassungsnummer', m.nr, 'full class="m-nr" maxlength="30" autocapitalize="characters" placeholder="z. B. 012345-00"')}${f('pq-' + n, 'Menge je Hektar', show(m.menge), 'class="m-menge" inputmode="decimal" placeholder="z. B. 1,5"')}<label>Einheit<select class="m-ein" id="pe-${n}">${EINHEIT.map(e => `<option${e == m.einheit ? ' selected' : ''}>${e}</option>`).join('')}</select></label><button type="button" data-xweg>Entfernen</button></div>` };
/* the crop last recorded on this field, only a suggestion */
const psmKultur = (kid, schlag, datum) => done().find(j => j.psm?.kultur?.eppo && j.kundeId == kid && same(j.schlag, schlag) && j.datum <= datum && ernte(j.psm.kultur.eppo, datum) == j.psm.jahr && +new Date(datum) - new Date(j.datum) < 2e10)?.psm.kultur.eppo || '';
/* pl: form of an order, neu: work that was just finished or is added later. The chef plans the products, the record itself is made by the driver */
function psmFeld(j, pl, neu) {
  const p = j.psm || {}, k = p.kultur || {}, eppo = k.eppo || (j.schlag ? psmKultur(j.kundeId, j.schlag, j.datum) : ''), fest = KULTUREN.some(([c, n]) => c == eppo && (!k.name || n == k.name)), an = p.an || psmName(j.user_id), auf = !!j.psm || (pl || neu || eigen(j)) && spritzJ(j);
  return `<label class="chk full"><input type="checkbox" id="j-psm"${auf ? ' checked' : ''}>Pflanzenschutzmittel ${pl ? 'einplanen' : 'ausgebracht'}</label><div class="full" id="ps-box"${auf ? '' : ' hidden'}><h3 style="margin:4px 0 6px">Pflanzenschutz</h3><p class="mute small" style="margin-bottom:12px">${pl ? 'Der Fahrer sieht die Mittel im Auftrag und bestätigt sie nach dem Spritzen. Was noch nicht feststeht, lässt du leer.' : (p.plan ? '<b>Vom Chef geplant.</b> Ändere, was anders war, und speichere nach dem Spritzen. ' : '') + 'Fehlt noch etwas, speichere trotzdem und trag es bald nach. Als behandelt zählt die Fläche von oben.'}</p><div class="two">
  <label class="full">Kultur<select id="ps-k"><option value="">Bitte wählen</option>${KULTUREN.map(([c, n]) => `<option value="${c}"${fest && c == eppo ? ' selected' : ''}>${n}</option>`).join('')}<option value="?"${eppo && !fest ? ' selected' : ''}>Andere Kultur</option></select></label>
  <div class="two full" id="ps-frei"${eppo && !fest ? '' : ' hidden'}>${f('ps-kn', 'Name der Kultur', fest ? '' : k.name, 'maxlength="80"')}${f('ps-kc', 'EPPO-Code', fest ? '' : k.eppo, 'maxlength="5" autocapitalize="characters" placeholder="fünf Zeichen"')}</div>
  ${f('ps-j', 'Erntejahr', p.jahr || ernte(eppo, j.datum), 'inputmode="numeric" maxlength="4"')}<span></span>${f('ps-v', 'BBCH von', k.von, 'inputmode="numeric" maxlength="2" placeholder="z. B. 31"')}${f('ps-b', 'BBCH bis', k.bis, 'inputmode="numeric" maxlength="2" placeholder="z. B. 32"')}</div>
  <div id="ps-list" style="margin-top:14px">${(p.mittel?.length ? p.mittel : [{}]).map(psmRow).join('')}</div><datalist id="ps-l">${psmMittel().map(m => `<option value="${esc(m.name)}">`).join('')}</datalist><button type="button" data-psneu>+ Weiteres Mittel</button>
  <div class="two" style="margin-top:14px"${pl ? ' hidden' : ''}>${f('ps-av', 'Anwender Vorname', an.vor, 'maxlength="60"')}${f('ps-an', 'Anwender Nachname', an.nach, 'maxlength="60"')}</div></div>`;
}
function psmLies(j, pl) {
  if (!$('j-psm')?.checked) return undefined;
  const w = i => $(i).value.trim(), alt = j.psm || {}, k = w('ps-k'), von = w('ps-v'), bis = w('ps-b'), code = w('ps-kc').toUpperCase(), jahr = w('ps-j');
  if (k == '?' && code && !/^[0-9A-Z]{5}$/.test(code)) throw Error('Der EPPO-Code hat fünf Zeichen, zum Beispiel ZEAMX für Mais.');
  for (const x of [von, bis]) if (x && !/^\d{1,2}$/.test(x)) throw Error('BBCH: bitte eine Zahl von 0 bis 99 eingeben.');
  if (von && bis && +bis < +von) throw Error('BBCH: Der zweite Wert ist kleiner als der erste.');
  if (jahr && !/^20\d\d$/.test(jahr)) throw Error('Erntejahr: bitte vier Ziffern eingeben, zum Beispiel ' + day().slice(0, 4) + '.');
  const mittel = [...$('ps-list').children].map(r => {
    const q = c => r.querySelector('.m-' + c).value.trim(), menge = num(q('menge')), name = q('name');
    if (Number.isNaN(menge) || menge === 0) throw Error((name || 'Mittel') + ': bitte die Menge je Hektar als Zahl eingeben, zum Beispiel 1,5.');
    return name || q('nr') || menge ? { id: r.dataset.id || crypto.randomUUID(), name, nr: q('nr').toUpperCase(), menge, einheit: q('ein') } : null;
  }).filter(Boolean);
  const eppo = k == '?' ? code : k, zz = x => x && x.padStart(2, '0'), datum = w(pl ? 'a-datum' : 'j-datum');
  /* the section opened by itself and nobody filled it in: only the own fields need a record then */
  if (!mittel.length && (pl || !D.psHand && !j.psm && !stamm('kunde').find(x => same(x.name, w('j-kunde')))?.eigen)) return undefined;
  return { ...(pl ? {} : { zeit: alt.zeit || new Date().toISOString(), an: { vor: w('ps-av'), nach: w('ps-an') } }), kultur: { name: k == '?' ? w('ps-kn') : KULTUREN.find(([c]) => c == k)?.[1] || '', eppo, von: zz(von), bis: zz(bis) }, jahr: jahr || ernte(eppo, datum), mittel };
}
/* keeps suggestions in step with the form until somebody changes them by hand */
function psmForm(e) {
  if (!$('j-psm')) return; const id = e.target.id, v = i => $(i).value, a = D.kind == 'plan' ? 'a' : 'j', alt = (D.j || D.p).psm, von = l => l.some(x => id == a + '-' + x);
  if (id == 'j-psm') D.psHand = true;
  else if (!D.psHand && !alt && von(['arbeit', 'ge'])) $('j-psm').checked = spritzt(sname(v(a + '-arbeit'))) || spritzt(sname(v(a + '-ge')));
  $('ps-box').hidden = !$('j-psm').checked;
  if (von(['schlag', 'kunde']) && !v('ps-k') && v(a + '-schlag')) { const kd = stamm('kunde').find(k => same(k.name, v(a + '-kunde'))), c = kd && psmKultur(kd.id, v(a + '-schlag'), v(a + '-datum')); if (KULTUREN.some(x => x[0] == c)) $('ps-k').value = c }
  $('ps-frei').hidden = v('ps-k') != '?';
  if (id == 'ps-j') D.jaHand = true;
  else if (!D.jaHand && !alt?.jahr && (id == 'ps-k' || id == 'ps-kc' || von(['datum', 'schlag', 'kunde']))) $('ps-j').value = ernte(v('ps-k') == '?' ? v('ps-kc').toUpperCase() : v('ps-k'), v(a + '-datum'));
  if (id == 'j-wer' && e.type == 'change') { const a = psmName(D.psWer || D.j.user_id), n = psmName(v('j-wer')); if (v('ps-av') == a.vor && v('ps-an') == a.nach) { $('ps-av').value = n.vor; $('ps-an').value = n.nach } D.psWer = v('j-wer') }
  if (e.target.classList.contains('m-name')) { const m = psmMittel().find(m => same(m.name, e.target.value)), r = e.target.closest('.xr'); if (m && e.type == 'change') e.target.value = m.name; if (m && !r.querySelector('.m-nr').value) { r.querySelector('.m-nr').value = m.nr; r.querySelector('.m-ein').value = m.einheit } }
}
function psmDaten(j) {
  const p = j.psm, o = ortVon(j), ha = n => ({ einheit_wert: n, einheit_kode: 'ha' }), k = p.kultur, name = String(j.schlag).slice(0, 50);
  return p.mittel.map(m => ({
    datensatz_id: m.id, datensatz_erstellung_zeitpunkt: p.zeit, datensatz_format_version: '1.0.0', anwender: [{ nachname: p.an.nach, vorname: p.an.vor }],
    pflanzenschutzmittel: { handelsname: m.name, zulassungsnummer: m.nr }, aufwandmenge: { einheit_wert: m.menge, einheit_kode: m.einheit }, anwendung_zeitpunkt: { datum: j.datum, uhrzeit: hm(j.von) + ':00' },
    kulturart: { name: k.name, eppo_code: k.eppo, ...(k.von || k.bis ? { bbch: { von: k.von || k.bis, bis: k.bis || k.von } } : {}) }, jahr: p.jahr, art_der_verwendung: { bereich: 'freiland', art: 'kulturland' },
    behandeltes_objekt: { typ: 'behandelte_flaeche', groesse_einheit: ha(j.flaeche), beschreibung: name },
    behandlungsort: [{ standort_kennung_art: 'standort_koordinaten', standort_kennung_wert: { breitengrad: o.b, laengengrad: o.l }, standort_groesse_art: 'flaeche', standort_groesse_einheit: ha(o.ha || j.flaeche), bezeichnung: name }]
  }));
}
let psz = '';
const psmL = () => psmJobs().filter(j => j.datum.startsWith(psz)), psmGut = () => psmL().filter(j => !psmFehlt(j).length).reverse();
function psmListe() {
  const alle = psmJobs(), js = [...new Set([day().slice(0, 4), ...alle.map(j => j.datum.slice(0, 4))])].sort().reverse(); if (!js.includes(psz)) psz = alle[0]?.datum.slice(0, 4) || js[0];
  put($('ps-z'), js.map(y => `<option>${y}</option>`).join('')); $('ps-z').value = psz;
  const l = psmL(), gut = psmGut().length, offen = l.length - gut, n = alle.filter(j => psmFehlt(j).length).length;
  $('ps-n').textContent = n && !aufgeklappt.includes('ps') ? n + (n > 1 ? ' Einträge sind' : ' Eintrag ist') + ' unvollständig' : '';
  put($('ps-e'), l.map(j => { const x = psmFehlt(j), p = j.psm; return `<button class="item" data-job="${esc(j.id)}"><b>${dDate(j.datum)}, ${esc(j.schlag || 'ohne Schlag')}</b><b class="r">${j.flaeche != null ? nf(j.flaeche) + ' ha' : ''}</b><span class="mute">${esc([p?.kultur?.name, ...(p?.mittel || []).map(m => m.name + (m.menge ? ' ' + show(m.menge) + ' ' + m.einheit : '')), eigen(j) ? '' : 'bei ' + kname(j)].filter(Boolean).join(', '))}</span><span class="r mute">${esc(wer(j.user_id))}</span>${x.length ? `<span class="miss full">Es fehlt: ${esc(x.join(', '))}</span>` : ''}</button>` }).join('') || '<p class="mute">In diesem Jahr ist noch nichts eingetragen. Setz beim Eintrag der Arbeit das Häkchen „Pflanzenschutzmittel ausgebracht“.</p>');
  put($('ps-x'), !amPC() ? '<p class="mute small">Die Datei für die Behörde und die PDF gibt es in der Chef-App am PC.</p>' : gut ? `<div class="row go"><button class="main" data-psdatei>Datei für die Behörde</button><button data-pspdf>PDF zum Nachsehen</button></div>${offen ? `<p class="miss small" style="margin-top:10px">${offen > 1 ? offen + ' unvollständige Einträge sind' : 'Ein unvollständiger Eintrag ist'} nicht dabei.</p>` : ''}` : '');
}
const psmDatei = () => { const l = psmGut().flatMap(psmDaten); lade(JSON.stringify(l, null, 2), 'application/json', 'Pflanzenschutz ' + psz, 'json'); toast(l.length + (l.length > 1 ? ' Anwendungen' : ' Anwendung') + ' gespeichert') };
const psmPdf = () => pdf('Pflanzenschutz ' + psz, psmGut().flatMap(j => j.psm.mittel.map(m => ({ j, m }))), null, [['Datum', 54, ({ j }) => dDate(j.datum)], ['Zeit', 34, ({ j }) => hm(j.von)], ['Schlag', 0, ({ j }) => j.schlag], ['Lage', 62, ({ j }) => { const o = ortVon(j); return o.b.toFixed(5) + ' ' + o.l.toFixed(5) }], ['ha', 40, ({ j }) => nf(j.flaeche), 1], ['Kultur', 0, ({ j }) => { const k = j.psm.kultur; return k.name + ' (' + k.eppo + ')' + (k.von || k.bis ? ', BBCH ' + [...new Set([k.von, k.bis].filter(Boolean))].join(' bis ') : '') }], ['Mittel', 0, ({ m }) => m.name], ['Zulassung', 66, ({ m }) => m.nr], ['Menge', 60, ({ m }) => show(m.menge) + ' ' + m.einheit, 1], ['Anwender', 0, ({ j }) => j.psm.an.vor + ' ' + j.psm.an.nach]], 'Nur vollständige Einträge. Diese PDF ist zum Nachsehen gedacht, für die Behörde ist die Datei aus der App bestimmt.');

/* the field is a list only if the customer has Schläge, otherwise plain text as before */
function schlagFeld(p) {
  const e = $(p + '-schlag'), k = $(p + '-kunde'); if (!e || !k) return;
  const kd = stamm('kunde').find(x => same(x.name, k.value)), l = kd ? stamm('schlag').filter(s => s.kundeId == kd.id) : [], key = k.value.trim().toLowerCase(), ha = $(p + '-ha');
  if (e._k != null && e._k != key && e._s && same(e.value, e._s.name)) { if (ha.value == show(e._s.ha)) ha.value = ''; e.value = '' }
  e._k = key; e._l = l; e._s = l.find(s => same(s.name, e.value));
  if (!!l.length == !!e.dataset.pick) return;
  e.readOnly = !!l.length; e.placeholder = l.length ? 'Schlag wählen' : 'z. B. Mühlenfeld';
  if (l.length) { e.dataset.pick = 'schlag'; e.setAttribute('role', 'combobox'); e.setAttribute('aria-haspopup', 'dialog'); e.setAttribute('aria-expanded', 'false') } else for (const a of ['data-pick', 'role', 'aria-haspopup', 'aria-expanded']) e.removeAttribute(a);
}

/* ---------- Seiten ---------- */
const IC = { plan: '<path d="M4 5h16v16H4zM4 10h16M8 2v5M16 2v5M8 15l3 3 5-5"/>', erf: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', std: '<path d="M4 5h16v15H4zM4 10h16M8 2v5M16 2v5"/>', abr: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', betr: '<path d="M3 21V10l9-6 9 6v11zM9 21v-7h6v7"/>', ueb: '<path d="M3 12l9-8 9 8M6 10v10h12V10"/><circle cx="12" cy="14" r="2"/>', not: '<path d="M5 3h14v14l-4 4H5zM9 8h6M9 12h6"/>', kto: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>' };
const klapp = (id, t) => `<h2><button type="button" class="klapp" data-klapp="${id}" aria-expanded="false" aria-controls="${id}"><span>${t}</span> <span class="zahl"></span></button></h2>`;
const TABS = CHEF ? [['ueb', 'Übersicht'], ['plan', 'Planung'], ['erf', 'Erfassen'], ['std', 'Stunden'], ['abr', 'Abrechnen'], ['betr', 'Betrieb']] : [['erf', 'Erfassen'], ['std', 'Stunden'], ['not', 'Notizen'], ['kto', 'Konto']];
const SCENE = `<svg class="scene" viewBox="0 0 800 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 122Q140 88 300 114T620 100T800 116V200H0Z" class="hill"/><path d="M0 146H800V200H0Z" class="stub"/><path d="M500 118Q650 112 800 116V200H500Z" class="corn"/><g id="ears"></g><ellipse cx="385" cy="181" rx="142" ry="8" fill="#0004"/><g class="bob"><path d="M262 84H420V142H284Q262 136 262 112Z" fill="#c92a1c"/><path d="M262 112Q262 136 284 142H420V124H262Z" fill="#8e1a10"/><path d="M284 84 296 62H398L406 84Z" fill="#a72115"/><path d="M414 142V70Q414 60 424 60H452Q462 60 466 70L476 116V142Z" fill="#23271c"/><path d="M422 70H450Q456 70 458 76L466 114H422Z" class="glas"/><path d="M408 54H464V62H408Z" fill="#c92a1c"/><path d="M300 72 238 52 234 60 296 82Z" fill="#c9c9bd"/><path d="M280 96H396V103H280Z" fill="#fff"/><path d="M462 128 520 154 514 168 456 144Z" fill="#6d1209"/><path d="M508 142H524L530 176H502Z" fill="#c92a1c"/></g><g class="spin"><circle cx="536" cy="142" r="27" fill="none" stroke="#23271c" stroke-width="4"/><path d="M536 115V169M509 142H563M517 123 555 161M517 161 555 123" stroke="#23271c" stroke-width="3"/></g><circle cx="436" cy="146" r="35" fill="#1b1d17"/><g class="spin"><circle cx="436" cy="146" r="19" fill="#f4e9c8"/><path d="M436 130V162M420 146H452" stroke="#1b1d17" stroke-width="4"/></g><circle cx="300" cy="159" r="22" fill="#1b1d17"/><g class="spin"><circle cx="300" cy="159" r="11" fill="#f4e9c8"/><path d="M300 150V168M291 159H309" stroke="#1b1d17" stroke-width="3"/></g></svg>`;
const pickA = art => `data-pick="${art}" readonly role="combobox" aria-haspopup="dialog" aria-expanded="false" autocomplete="off"`;
const SEITEN = {
  erf: `<div class="hero" id="hero"><div class="wrap"><div id="clock">0:00</div><p id="what"></p><p id="where"></p><p id="hint"></p><p id="map"></p><div id="ctl" class="row"></div></div>${SCENE}<img id="titel" alt="" hidden>${CHEF ? '<button type="button" id="b-bild" aria-label="Titelbild ändern" title="Titelbild ändern"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg></button>' : ''}</div>
  <div class="wrap"><div id="geplant"></div><h2 id="sthead">Neue Arbeit starten</h2><div id="leer"></div><div class="two wahl">${CHEF ? '<label class="full" hidden>Fahrer<select id="s-wer"></select></label>' : ''}<label class="full">Arbeit<input id="s-arbeit" ${pickA('arbeit')}></label><label>Fahrzeug<input id="s-fz" ${pickA('f')}></label><label>Gerät<input id="s-ge" ${pickA('g')}></label><label class="full">Kunde (Betrieb)<input id="s-kunde" ${pickA('kunde')} placeholder="Kunden wählen oder neu eintragen"></label>
  <label>Schlag<input id="s-schlag" autocomplete="off" placeholder="z. B. Mühlenfeld"></label><label>Fläche in ha<input id="s-ha" inputmode="decimal" autocomplete="off" placeholder="z. B. 4,5"></label>
  <div class="full"><div id="s-list"></div><button type="button" data-sneu>${CHEF ? '+ Weitere Maschine' : '+ Maschine ohne Fahrer'}</button><p class="mute small" style="margin-top:6px">${CHEF ? 'Mit Fahrer: Der Mitarbeiter bekommt den Auftrag in seine App und startet selbst. Ohne Fahrer, zum Beispiel wenn der Kunde fährt, zählt nur die Maschine, kein Lohn.' : 'Zum Beispiel, wenn der Kunde sie selbst fährt. Es zählt nur die Maschine, kein Lohn.'}</p></div>
  <label class="full">Beginn (leer = jetzt)<input id="s-von" type="time" autocomplete="off"></label></div>
  <p class="err" id="s-err" role="alert"></p><p id="s-ok" role="status"></p><div class="row go"><button class="red" id="b-start">Arbeit starten</button><button data-nach>Nachtragen</button><button data-fuell>Füllhilfe</button></div></div>`,
  std: `<div class="wrap"><div class="month"><button id="m-prev" aria-label="Vorheriger Monat">‹</button><h2 id="m-name"></h2><button id="m-next" aria-label="Nächster Monat">›</button></div>
  <div class="stats" id="m-stats"></div>${CHEF ? '<label>Mitarbeiter<select id="m-ma"></select></label><div id="lohn"></div>' : ''}
  <div class="row go"><button data-nach>Eintrag nachtragen</button><button id="b-mpdf">PDF erstellen</button><button id="b-mcsv">CSV für Excel</button></div><div id="list"></div></div>`,
  plan: `<div class="wrap"><div class="month"><button id="p-prev" aria-label="Vorheriger Tag">‹</button><h2 id="p-name"></h2><button id="p-next" aria-label="Nächster Tag">›</button></div>
  <div class="row go"><button class="main" id="b-plan">Auftrag planen</button><button id="b-heute">Heute</button></div><div id="plist"></div></div>`,
  abr: '<div class="wrap" id="abr"></div>',
  ueb: '<div class="wrap"><h2 id="u-head"></h2><div id="uebersicht"></div></div>',
  not: `<div class="wrap"><h2>Notiz an den Chef</h2><form id="nform"><label for="n-text" class="mute">Was wird gebraucht oder ist aufgefallen?</label><textarea id="n-text" rows="3" maxlength="2000" placeholder="z. B. Messer am Schneidwerk wechseln"></textarea><p class="err" id="n-err" role="alert"></p><div class="row go"><button class="main">Notiz senden</button></div></form><div id="nlist"></div></div>`,
  kto: '<div class="wrap" data-konto></div>',
  betr: `<div class="wrap"><div class="block"><div class="head">${klapp('tl', 'Mitarbeiter')}<button id="b-ein">Einladen</button></div><p class="mute" id="tl-n"></p><div id="tl" hidden></div></div>
  <div class="block"><div class="head">${klapp('kl', 'Kunden')}<button data-neu="kunde">Neuer Kunde</button></div><p class="mute" id="kl-n"></p><div id="kl" hidden></div></div>
  <div class="block"><div class="head">${klapp('sl', 'Schläge')}<button data-neu="schlag">Neuer Schlag</button></div><div id="sl" hidden></div></div>
  <div class="block"><div class="head">${klapp('ml', 'Maschinen')}<button data-neu="maschine">Neue Maschine</button></div><div id="ml" hidden></div></div>
  <div class="block"><div class="head">${klapp('gl', 'Gemeinschaften (GbR)')}${X.gbrChef ? '<button data-gneu>Neue GbR</button>' : ''}</div><div id="gl" hidden></div></div>
  <div class="block"><div class="head">${klapp('al', 'Arbeiten')}<button data-neu="arbeit">Neue Arbeit</button></div><div id="al" hidden></div></div>
  <div class="block"><div class="head">${klapp('mw', 'Auswertung je Maschine')}</div><div id="mw" hidden><label>Zeitraum<select id="mw-z"></select></label><div id="mw-l" style="margin-top:14px"></div></div></div>
  <div class="block"><div class="head">${klapp('ps', 'Pflanzenschutz')}</div><p class="mute" id="ps-n"></p><div id="ps" hidden><p class="mute" style="margin-bottom:12px">Aufzeichnung für deine eigenen Felder. Die App prüft nicht, ob ein Mittel für die Kultur zugelassen ist.</p><label>Jahr<select id="ps-z"></select></label><div id="ps-e" style="margin-top:14px"></div><div id="ps-x"></div></div></div>
  <div class="block"><h2>Datensicherung</h2><p id="si-am" style="margin:8px 0"></p><p class="mute" style="margin-bottom:12px">Die Datei enthält alle Stunden, Kunden, Maschinen und Namen. Bewahre sie so auf, dass kein Fremder darankommt, am besten zusätzlich auf einem USB-Stick.</p><div id="si-pc"><button class="main" data-sichern>Sicherung speichern</button><label style="margin-top:14px">Fehlendes aus einer Sicherung zurückholen<input id="i-sich" type="file" accept=".json,application/json"></label></div><p id="si-handy" class="mute">Speichern geht in der Chef-App am PC.</p></div>
  <div class="block"><h2>Betrieb</h2><div class="two" style="margin-top:12px"><label class="full">Name für PDF-Dateien<input id="c-firma" autocomplete="organization" placeholder="z. B. Lohnunternehmen Muster"></label><label class="full">Kunden, Maschinen und Arbeiten aus Datei einlesen<input id="i-start" type="file" accept=".json,application/json"></label></div></div>
  <div class="block" data-konto></div></div>`
};
const FASSUNG = 11; /* installed version, same number as in sw.js of the real apps */
$('root').innerHTML = `<header class="top"><h1>${CHEF ? 'Lohnbuch Chef' : 'Lohnbuch'}</h1><p class="stand"><span id="sync" role="status"></span> <span class="fassung" title="Installierte Fassung">v${FASSUNG}</span></p></header>
<main id="login" hidden><div class="wrap schmal"></div></main>
<div id="app" hidden>${TABS.map(([t]) => `<section id="t-${t}" hidden>${SEITEN[t]}</section>`).join('')}
<nav aria-label="Bereiche"><div style="--n:${TABS.length}">${TABS.map(([t, n]) => `<button data-t="${t}"><svg viewBox="0 0 24 24">${IC[t]}</svg>${n}</button>`).join('')}</div></nav></div>
<dialog id="dlg"><form id="form" novalidate></form></dialog>
<dialog id="pick" aria-labelledby="q-titel"><div class="head"><h2 id="q-titel" tabindex="-1" autofocus></h2><button type="button" id="q-zu">Schließen</button></div><input id="q-text" type="search" autocomplete="off" autocapitalize="words" enterkeyhint="done"><div id="q-abc" role="group" aria-label="Anfangsbuchstabe"></div><div id="q-list"></div><button type="button" id="q-neu"></button></dialog>
<dialog id="kdlg" aria-labelledby="k-titel"><div class="head"><h2 id="k-titel"></h2><button type="button" id="k-schl">Schließen</button></div><div id="k-such"><input id="k-ort" type="search" autocomplete="off" placeholder="Ort suchen" aria-label="Ort suchen"><div id="k-orte"></div></div><div id="k-karte" aria-label="Karte"></div><div id="k-modus" class="row" role="group" aria-label="Was machst du auf der Karte?"><button type="button" data-modus="feld">Feld antippen</button><button type="button" data-modus="zeichnen">Selbst zeichnen</button><button type="button" data-modus="zufahrt">Zufahrten setzen</button></div><div id="k-text" role="status"></div><div id="k-foot" class="row"></div></dialog><div id="toast" role="status" hidden></div>`;
{ let e = ''; for (let x = 572; x < 800; x += 11) { const h = 108 + (x * 7 % 13); e += `M${x} 176V${h}M${x} ${h + 12}l-4 -7M${x} ${h + 12}l4 -7M${x} ${h + 20}l-4 -6M${x} ${h + 20}l4 -6` } $('ears').innerHTML = `<path d="${e}"/>` }
const KONTO = `<h2>Mein Konto</h2><p class="mute" data-wer style="margin:6px 0 14px"></p><div class="row"><button data-sync>Jetzt übertragen</button><button data-pw>Passwort ändern</button><button data-neues>Was ist neu?</button><button class="del" data-ab>Abmelden</button></div>`;
for (const el of document.querySelectorAll('[data-konto]')) el.innerHTML = KONTO;

/* ---------- Anzeige ---------- */
/* a reload stays on the open tab, a fresh start begins at the first one */
const KT = 'lohnbuch-reiter-' + (CHEF ? 'chef' : 'ma') + X.HOF; let tab = TABS[0][0]; try { const t = sessionStorage.getItem(KT); if (TABS.some(x => x[0] == t)) tab = t } catch {}
let sel = '', fz = '', ge = '', mon = day().slice(0, 7), mf = '', wen = null, D = null, einl = [], loginArt = '', pday = day(), pwer = '', losUm = 0;
function pick(id) { sel = id; const w = stamm('arbeit').find(w => w.id == id), l = done().find(j => j.user_id == X.id && j.arbeitId == id) || w || {}; fz = live(l.fzId, 'maschine'); ge = live(l.geId, 'maschine') }
function tick() {
  if (!X.me) return; const j = active();
  if (j) { const s = Math.floor(work(j) / 1000); $('clock').textContent = Math.floor(s / 3600) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60) }
  else if (zwi()) { const s = Math.floor((Date.now() - zwi()) / 1000); $('clock').textContent = Math.floor(s / 3600) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60) }
  else $('clock').textContent = md(sum(done().filter(x => x.user_id == X.id && x.datum == day())));
}
const syncText = () => { const n = X.offen, z = X.zustand; return z == 'test' ? 'Testbetrieb, nur auf diesem Gerät' : z == 'speicher' ? 'Speichern auf dem Gerät nicht möglich' : z == 'abgelehnt' ? 'Einträge vom Server abgelehnt' : z == 'start' ? 'Verbinde' : z == 'anmelden' ? (n ? n + ' nicht übertragen' : '') : n ? n + (n > 1 ? ' Änderungen warten' : ' Änderung wartet') + ' auf Netz' : z == 'netz' ? 'Kein Netz' : 'Alles übertragen' };
function item(j, mitKunde = true) {
  return `<button class="item${j.abgerechnet ? ' abger' : ''}" data-job="${esc(j.id)}"><b>${esc(j.arbeit)}</b><b class="r">${md(mins(j))} h</b><span class="mute">${esc([mitKunde ? kname(j) : dDate(j.datum), CHEF ? wer(j.user_id) : '', j.schlag, mtxt(j), xtxt(j)].filter(Boolean).join(', '))}</span><span class="r mute">${j.flaeche != null ? nf(j.flaeche) + ' ha / ' : ''}${hm(j.von)} bis ${hm(j.bis)}</span>${j.psm?.plan ? '<span class="miss full">Spritzmittel noch bestätigen</span>' : ''}${j.abgerechnet && mitKunde ? `<span class="mute">Abgerechnet am ${esc(dDate(j.abgerechnet))}</span>` : ''}</button>`;
}
/* PC view of the chef app: lists of work become tables, see also the wide rules in app.css */
const BREIT = matchMedia('(min-width:1080px)'), breit = () => CHEF && BREIT.matches;
BREIT.addEventListener('change', () => render());
/* billing itself only on a PC (wide or with a mouse), the phone shows the same figures to look things up */
const MAUS = matchMedia('(hover:hover) and (pointer:fine)'), amPC = () => CHEF && (BREIT.matches || MAUS.matches);
MAUS.addEventListener('change', () => render());
function tabelle(l, { kunde = true, person = true, abg = kunde } = {}) {
  return `<div class="tab"><table><thead><tr><th>Datum</th>${person ? '<th>Mitarbeiter</th>' : ''}${kunde ? '<th>Kunde</th>' : ''}<th>Arbeit</th><th>Maschine</th><th>Schlag</th><th class="r">ha</th><th>Zeit</th><th class="r">Pause</th><th class="r">Stunden</th>${abg ? '<th>Abgerechnet</th>' : ''}</tr></thead><tbody>${l.map(j => `<tr${j.abgerechnet ? ' class="abger"' : ''} data-job="${esc(j.id)}"><td><button data-job="${esc(j.id)}" aria-label="Eintrag vom ${dDate(j.datum)} ändern">${dDate(j.datum)}</button></td>${person ? `<td>${esc(wer(j.user_id))}</td>` : ''}${kunde ? `<td>${esc(kname(j))}</td>` : ''}<td>${esc(j.arbeit)}${j.notiz ? `<span class="mute">${esc(j.notiz)}</span>` : ''}</td><td>${esc(mtxt(j))}${j.extra?.length ? `<span class="mute">${esc(xtxt(j))}</span>` : ''}</td><td>${esc(j.schlag)}</td><td class="r">${j.flaeche != null ? nf(j.flaeche) : ''}</td><td class="z">${hm(j.von)} bis ${hm(j.bis)}</td><td class="r z">${pmin(j) ? pmin(j) + ' min' : ''}</td><td class="r"><b>${md(mins(j))}</b></td>${abg ? `<td>${j.abgerechnet ? dDate(j.abgerechnet) : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
function render() {
  $('sync').textContent = syncText();
  const drin = X.me?.aktiv && (!CHEF || X.me.rolle == 'chef') && X.zustand != 'anmelden';
  $('app').hidden = !drin; $('login').hidden = drin; document.body.classList.toggle('drin', !!drin);
  if (!drin) return login();
  loginArt = '';
  for (const [t] of TABS) $('t-' + t).hidden = t != tab;
  try { sessionStorage.setItem(KT, tab) } catch {}
  for (const b of document.querySelectorAll('nav button')) b.dataset.t == tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  for (const e of document.querySelectorAll('[data-wer]')) e.textContent = X.me.name + ', ' + X.email;

  tick(); ({ erf, std, abr, ueb, plan, not, betr, kto() {} })[tab]();
}
const mapA = (q, t) => `<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(q)}">${t}</a>`;

function erf() {
  const j = active(), l = offen(), next = l.find(p => p.datum <= day()), ziel = j?.fahrtZu && l.find(p => p.id == j.fahrtZu), pau = !j && zwi(); titel();
  $('hero').classList.toggle('on', !!j && !j.pauseSeit);
  $('what').textContent = j ? tut(j) + (j.pauseSeit ? ' (Pause)' : '') : pau ? 'Pause seit ' + hm(pau) + ' Uhr' : 'Stunden heute';
  $('where').textContent = j ? [mtxt(j), xnam(j), j.schlag, j.flaeche != null ? nf(j.flaeche) + ' ha' : '', mitTxt(j), 'seit ' + hm(j.von) + ' Uhr'].filter(Boolean).join(', ') : next ? 'Als Nächstes: ' + tut(next) + (next.zeit ? ', ' + next.zeit + ' Uhr' : '') : '';
  const hin = j && X.S.auftraege[j.auftragId || j.fahrtZu]; $('hint').textContent = hin?.data?.notiz ? 'Hinweis: ' + hin.data.notiz : '';
  const ort = j && X.S.stamm[j.kundeId]?.data?.ort, sf = j && (feld(j) || feld(hin?.data)); if (sf?.notiz) $('hint').textContent += ($('hint').textContent ? '. ' : 'Hinweis: ') + sf.notiz;
  put($('map'), (hatKarte(sf) ? `<button data-karte="${esc(sf.id)}">Schlag auf der Karte</button>${hinA(sf)}` : '') + (ort ? mapA(ort, 'Hof in Google Maps öffnen') : '') || (j?.fahrtZu ? `<p>Für ${esc(kname(j))} fehlt noch die Anschrift, darum gibt es keinen Weg in Google Maps.${CHEF ? '' : ' Dein Chef kann sie eintragen.'}</p>${CHEF && X.S.stamm[j.kundeId] ? `<button data-st="${esc(j.kundeId)}">Anschrift eintragen</button>` : ''}` : ''));
  const weg = pau ? '<button data-zwi="0">Pause beenden</button>' : '<button data-zwi="1">Pause</button>';
  put($('ctl'), !j ? (next ? `<button class="red" data-los="${esc(next.id)}">${next.schon ? 'Weiterführen' : 'Starten'}</button><button data-fahrt="${esc(next.id)}">Fahrt dorthin</button>${weg}` : pau ? weg : '') : `${ziel ? `<button class="red" data-los="${esc(ziel.id)}">Arbeit starten</button>` : ''}<button ${ziel ? '' : 'class="red" '}data-act="stop">${j.fahrtZu ? 'Fahrt beenden' : 'Fertig'}</button><button data-act="pause">${j.pauseSeit ? 'Weiter' : 'Pause'}</button><button data-act="edit">Ändern</button>`);
  put($('geplant'), l.length ? `<h2>Geplant</h2>${j ? '<p class="mute">Mit Starten oder Fahrt dorthin endet die laufende Arbeit.</p>' : ''}` + gruppen(l, p => p.datum <= day() ? '' : p.datum).map(([d, x]) => (d ? `<p class="day">${tagN(d)}</p>` : '') + x.map(p => `<div class="item"><b>${esc(tut(p))}</b><span class="r mute">${p.datum < day() ? 'vom ' + dDate(p.datum) : p.zeit ? p.zeit + ' Uhr' : ''}</span>${ptxt(p) || p.schon ? `<span class="mute full">${esc([ptxt(p), p.schon ? 'schon ' + md(sum(p.schon)) + ' h gearbeitet' : ''].filter(Boolean).join(', '))}</span>` : ''}${p.notiz ? `<span class="full txt">${esc(p.notiz)}</span>` : ''}<span class="row full">${`<button ${d ? '' : 'class="main" '}data-los="${esc(p.id)}">${p.schon ? 'Weiterführen' : 'Starten'}</button>`}${d ? '' : ziel?.id == p.id ? '<span>Unterwegs</span>' : `<button data-fahrt="${esc(p.id)}">Fahrt dorthin</button>`}${hatKarte(feld(p)) ? `<button data-karte="${esc(feld(p).id)}">Karte</button>` : ''}</span></div>`).join('')).join('') : '');
  $('sthead').textContent = l.length ? 'Andere Arbeit starten' : j ? 'Nächste Arbeit' : 'Neue Arbeit starten';
  if (CHEF) { const v = $('s-wer').value, l = fahrer(); put($('s-wer'), '<option value="">Ich selbst</option>' + l); $('s-wer').value = v; if ($('s-wer').selectedIndex < 0) $('s-wer').value = ''; $('s-wer').parentElement.hidden = !l }
  startText();
  const use = {}; for (const x of done()) if (x.user_id == X.id) use[x.arbeitId] = (use[x.arbeitId] || 0) + 1;
  const ws = stamm('arbeit').sort((a, b) => (use[b.id] || 0) - (use[a.id] || 0));
  if (!ws.some(w => w.id == sel)) pick(ws[0]?.id || '');
  put($('leer'), ws.length ? '' : `<div class="empty"><p>${CHEF ? 'Lege unter Betrieb zuerst Arbeiten und Maschinen an.' : 'Dein Chef hat noch keine Arbeiten angelegt.'}</p></div>`);
  fz = live(fz, 'maschine'); ge = live(ge, 'maschine');
  $('s-arbeit').value = sname(sel) || 'Noch keine Arbeit'; $('s-fz').value = sname(fz) || PICK.f.ohne; $('s-ge').value = sname(ge) || PICK.g.ohne; schlagFeld('s');
}

/* ---------- Auswahlliste: Suche, Anfangsbuchstaben, neu eintragen ---------- */
const PICK = {
  kunde: { titel: 'Kunde', feld: 'kundeId', neu: 'Neuen Kunden anlegen', art: 'kunde' }, arbeit: { titel: 'Arbeit', feld: 'arbeitId', neu: 'Neue Arbeit anlegen', art: 'arbeit' },
  f: { titel: 'Fahrzeug', feld: 'fzId', neu: 'Neues Fahrzeug anlegen', art: 'maschine', ohne: 'Ohne Fahrzeug' }, g: { titel: 'Gerät', feld: 'geId', neu: 'Neues Gerät anlegen', art: 'maschine', ohne: 'Ohne Gerät' }, schlag: { titel: 'Schlag', feld: 'schlagId', neu: 'Neuen Schlag anlegen', art: 'schlag', ohne: 'Ohne Schlag' }
};
let L = null;
const glatt = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const anfang = n => { const c = glatt(n)[0] || '#'; return /[a-z]/.test(c) ? c.toUpperCase() : '#' };
function pickAuf(el, start = '') {
  const art = el.dataset.pick, p = PICK[art], alle = art == 'schlag' ? el._l : stamm(p.art).filter(m => p.art != 'maschine' || m.typ == art);
  const zuletzt = [...new Set(done().filter(j => j.user_id == X.id).map(j => j[p.feld]))].map(i => alle.find(a => a.id == i)).filter(Boolean).slice(0, 4);
  L = { el, art, p, alle, zuletzt, lang: alle.length > 8 };
  $('q-titel').textContent = p.titel + ' wählen'; $('q-text').value = start; $('q-text').placeholder = art == 'kunde' || art == 'schlag' ? 'Suchen oder neuer Name' : 'Suchen'; $('q-text').setAttribute('aria-label', $('q-text').placeholder);
  pickZeige(); el.setAttribute('aria-expanded', 'true'); $('pick').showModal(); $('q-list').scrollTop = 0;
  if (start || matchMedia('(hover:hover) and (pointer:fine)').matches) $('q-text').focus(); /* on a phone the keyboard stays closed until the search field is tapped */
}
function pickZeige() {
  const { art, p, alle, zuletzt, lang, el } = L, q = glatt($('q-text').value), roh = $('q-text').value.trim();
  const z = (a, x = '') => `<button type="button" class="item" data-q="${esc(a.id)}"${x}${same(a.name, el.value) ? ' aria-current="true"' : ''}><b>${esc(a.name)}</b>${a.ha != null ? `<span class="r">${nf(a.ha)} ha</span>` : ''}${a.gbr && p.art == 'maschine' ? `<span class="mute">${esc(besitz(a))}</span>` : ''}</button>`;
  const l = q ? alle.filter(a => glatt(a.name).includes(q)).sort((a, b) => glatt(b.name).startsWith(q) - glatt(a.name).startsWith(q)) : [...alle].sort((a, b) => (anfang(a.name) == '#') - (anfang(b.name) == '#')); let bu = '';
  $('q-list').innerHTML = (!q && p.ohne ? z({ id: '', name: p.ohne }) : '') + (!q && lang && zuletzt.length ? '<p class="day">Zuletzt</p>' + zuletzt.map(a => z(a)).join('') + '<p class="day">Alle</p>' : '') +
    (l.map(a => { const b = anfang(a.name), neu = !q && b != bu; bu = b; return z(a, neu ? ` data-abc="${b}"` : '') }).join('') || `<p class="mute" style="padding:12px 0">${q ? 'Nichts gefunden.' : 'Noch nichts angelegt.'}</p>`);
  $('q-abc').hidden = !!q || !lang; $('q-abc').innerHTML = [...new Set(l.map(a => anfang(a.name)))].map(b => `<button type="button" data-abc="${b}">${b}</button>`).join('');
  const frei = (art == 'kunde' || art == 'schlag') && roh && !alle.some(a => same(a.name, roh));
  $('q-neu').textContent = frei ? '+ „' + roh + '“ ' + (art == 'kunde' ? 'neu ' : '') + 'eintragen' : '+ ' + p.neu; $('q-neu').hidden = !(frei || (art == 'kunde' ? !q : art == 'schlag' ? CHEF && !q && el.id[0] == 's' : CHEF)); $('q-neu')._frei = frei ? roh : '';
}
function pickNimm(id, name) {
  const { el, art } = L; $('pick').close();
  if (art == 'schlag') { const n = L.alle.find(a => a.id == id && id), h = $(el.id[0] + '-ha'); if (n) { if (n.ha != null) h.value = show(n.ha) } else if (el._s && h.value == show(el._s.ha)) h.value = '' }
  if (art == 'kunde' || art == 'schlag') { el.value = name; el.dispatchEvent(new Event('input', { bubbles: true })) } else if (art == 'arbeit') pick(id); else if (art == 'f') fz = id; else ge = id;
  $('s-err').textContent = ''; render();
}
const pickId = id => pickNimm(id, id ? sname(id) : '');
$('pick').addEventListener('close', () => { L?.el.setAttribute('aria-expanded', 'false') });
$('pick').addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target == $('pick') || b?.id == 'q-zu') return $('pick').close(); if (!b) return;
  if (b.parentElement.id == 'q-abc') return $('q-list').querySelector(`[data-abc="${b.dataset.abc}"]`).scrollIntoView({ block: 'start' });
  if ('q' in b.dataset) return pickId(b.dataset.q);
  if (b.id == 'q-neu') {
    const { el, art, p } = L, roh = $('q-text').value.trim();
    if (b._frei) return pickNimm('', b._frei);
    if (!CHEF || el.id[1] != '-' || el.id[0] != 's') { $('q-text').placeholder = 'Name des neuen Kunden'; return $('q-text').focus() }
    $('pick').close(); openSt(p.art, null, true, art); $('x-name').value = roh; $('x-name').focus();
  }
});
$('q-text').oninput = () => { pickZeige(); $('q-list').scrollTop = 0 };
$('pick').addEventListener('keydown', e => {
  const l = [...$('q-list').querySelectorAll('[data-q]')], i = l.indexOf(document.activeElement);
  if (e.key == 'ArrowDown' || e.key == 'ArrowUp') { e.preventDefault(); const n = i + (e.key == 'ArrowDown' ? 1 : -1); n < 0 ? $('q-text').focus() : l[Math.min(n, l.length - 1)]?.focus() }
  if (e.key == 'Enter' && e.target.id == 'q-text') { e.preventDefault(); const r = $('q-text').value.trim(); if (!r) return; const g = L.alle.find(a => same(a.name, r)); g ? pickId(g.id) : l.length ? pickId(l[0].dataset.q) : $('q-neu').hidden || $('q-neu').click() }
});
document.addEventListener('click', e => { if (e.target.dataset?.pick) pickAuf(e.target) });
document.addEventListener('keydown', e => {
  if (!e.target.dataset?.pick || e.ctrlKey || e.altKey || e.metaKey) return; const zeichen = e.key.length == 1 && e.key != ' ';
  if (zeichen || ['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); pickAuf(e.target, zeichen ? e.key : '') }
});
const monL = () => done().filter(j => j.datum.startsWith(mon) && (CHEF ? !mf || j.user_id == mf : j.user_id == X.id));
const monN = () => new Date(+mon.slice(0, 4), +mon.slice(5) - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
const tage = l => new Set(l.map(j => j.user_id + j.datum)).size;
function std() {
  const l = monL(); $('m-name').textContent = monN();
  put($('m-stats'), [[md(sum(l)), 'Stunden'], [tage(l), 'Arbeitstage'], [nf(l.reduce((a, j) => a + (j.flaeche || 0), 0), 0, 1), 'Hektar']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join(''));
  if (CHEF) {
    if (document.activeElement != $('m-ma')) { put($('m-ma'), '<option value="">Alle</option>' + team().map(m => `<option value="${esc(m.user_id)}">${esc(m.name)}</option>`).join('')); $('m-ma').value = mf }
    put($('lohn'), !mf && l.length ? '<h3 style="margin-top:20px">Für den Lohn</h3>' + gruppen(l, j => j.user_id).map(([u, x]) => `<button class="item" data-mf="${esc(u)}"><b>${esc(wer(u))}</b><b class="r">${md(sum(x))} h</b><span class="mute">${tage(x)} ${tage(x) > 1 ? 'Arbeitstage' : 'Arbeitstag'}</span><span class="r mute">${dez(sum(x))} Stunden</span></button>`).join('') : '');
  }
  $('b-mpdf').hidden = $('b-mcsv').hidden = !l.length;
  put($('list'), l.length && breit() ? tabelle(l, { person: !mf }) : gruppen(l, j => j.datum).map(([d, x]) => `<p class="day">${tagN(d)}, ${md(sum(x))} h</p>` + x.map(j => item(j)).join('')).join('') || '<div class="empty"><h3>Keine Einträge in diesem Monat</h3><p>Starte eine Arbeit unter Erfassen oder trage sie hier nach.</p></div>');
}
/* billing works month by month like the time book: nothing disappears, what is billed turns red */
let amon = day().slice(0, 7);
const abrL = k => abrJobs().filter(j => j.datum.startsWith(amon) && kkey(j) == k).reverse(), openL = k => abrL(k).filter(j => !j.abgerechnet);
const rechL = k => { const o = openL(k); return o.length ? o : abrL(k) }; /* for the bill: what is still open, otherwise the whole month */
const monat = (m, o = { month: 'long', year: 'numeric' }) => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('de-DE', o);
const offenM = l => sum(l.filter(j => !j.abgerechnet));
function abr() {
  const alle = abrJobs(), jahr = amon.slice(0, 4), l = alle.filter(j => j.datum.startsWith(amon)), ges = sum(l), off = offenM(l);
  const g = gruppen(l, kkey).map(([k, l]) => ({ k, l, s: sum(l) })).sort((a, b) => b.s - a.s);
  if (wen && !g.some(x => x.k == wen) && !(amPC() && wen.startsWith('gbr:') && gbrs().some(x => x.id == gid(wen.slice(4))))) wen = null;
  const felder = Array.from({ length: 12 }, (_, i) => {
    const m = jahr + '-' + p2(i + 1), x = alle.filter(j => j.datum.startsWith(m)), s = sum(x), o = offenM(x), rot = s ? Math.round((s - o) / s * 100) : x.length && x.every(j => j.abgerechnet) ? 100 : 0;
    return `<button class="mo${x.length ? ' voll' : ''}" data-amon="${m}" style="--p:${rot}%"${m == amon ? ' aria-current="true"' : ''} aria-label="${monat(m)}, ${x.length ? md(s) + ' Stunden, ' + (o ? md(o) + ' offen' : 'abgerechnet') : 'keine Einträge'}"><b>${monat(m, { month: 'short' }).replace('.', '')}</b><span>${x.length ? md(s) + ' h' : ''}</span></button>`;
  }).join('');
  const rest = gruppen(alle.filter(j => !j.abgerechnet && j.datum.slice(0, 4) != jahr), j => j.datum.slice(0, 4));
  put($('abr'), `<div class="month"><button data-ajahr="-1" aria-label="Vorheriges Jahr">‹</button><h2>${jahr}</h2><button data-ajahr="1" aria-label="Nächstes Jahr">›</button></div>
    <div class="jahr">${felder}</div><p class="mute legende"><span><i class="gelb"></i>Offen</span><span><i></i>Abgerechnet</span></p>` +
    rest.map(([j, x]) => `<button class="rest" data-amon="${x[0].datum.slice(0, 7)}">Noch offen aus ${j}: ${md(sum(x))} h</button>`).join('') +
    `<h2>${monat(amon)}</h2><p class="mute" style="margin:6px 0 16px">${!l.length ? 'Keine Einträge in diesem Monat.' : md(ges) + ' h, ' + (l.some(j => !j.abgerechnet) ? 'davon ' + md(off) + ' h offen' : 'alles abgerechnet') + '. Kunde antippen für die Einträge.'}</p>` + g.map(x => {
      const auf = x.k == wen, z = xgr(x.l), n = x.l.length, ab = x.l.filter(j => j.abgerechnet), tage = [...new Set(ab.map(j => j.abgerechnet))], fertig = ab.length == n;
      return `<section class="kunde${auf ? ' auf' : ''}${fertig ? ' fertig' : ''}"><h3><button class="klapp" data-wen="${esc(x.k)}" aria-expanded="${auf}"><span class="kn">${esc(kname(x.l[0]))}<span class="mute">${n} ${n > 1 ? 'Einträge' : 'Eintrag'}${fertig ? ', abgerechnet' + (tage.length == 1 ? ' am ' + dDate(tage[0]) : '') : ab.length ? ', davon ' + ab.length + ' abgerechnet' : ''}${z.length ? ', dazu Maschinen ohne Fahrer ' + md(z.reduce((a, e) => a + e[1], 0)) + ' h' : ''}</span></span><span class="ks">${md(x.s)} h</span></button></h3>${auf ? aufstellung(x.k) : ''}</section>`;
    }).join('') + gbrAbr());
}
/* one line per job like in the time book: date, driver, work, machine, field, times, hours */
const posten = j => `<button class="item${j.abgerechnet ? ' abger' : ''}" data-job="${esc(j.id)}"><b>${dDate(j.datum)}, ${esc(j.arbeit)}</b><b class="r">${md(mins(j))} h</b><span class="mute">${esc([wer(j.user_id), mtxt(j), j.schlag, j.flaeche != null ? nf(j.flaeche) + ' ha' : ''].filter(Boolean).join(', '))}</span><span></span><span class="mute">${hm(j.von)} bis ${hm(j.bis)} Uhr${pmin(j) ? ', Pause ' + pmin(j) + ' min' : ''}</span>${[j.extra?.length ? xtxt(j) : '', j.notiz, j.abgerechnet ? 'Abgerechnet am ' + dDate(j.abgerechnet) : ''].filter(Boolean).map(t => `<span></span><span class="mute">${esc(t)}</span>`).join('')}</button>`;
function aufstellung(w) {
  const l = abrL(w), r = rechL(w), offen = r.some(j => !j.abgerechnet), teils = r.length < l.length, s = sum(r);
  const k = X.S.stamm[l.find(j => j.kundeId)?.kundeId]?.data || {}, ort = [k.ort, k.tel].filter(Boolean).join(', ');
  return `<div class="posten">${ort ? `<p class="mute">${esc(ort)}</p>` : ''}${breit() ? tabelle(l, { kunde: false, abg: l.some(j => j.abgerechnet) }) : l.map(posten).join('')}
    <div class="sum">${teils ? `<span>Schon abgerechnet</span><span>${md(sum(l) - s)} h</span>` : ''}${gruppen(r, j => j.arbeit).map(([n, x]) => `<span>${esc(n)}</span><span>${md(sum(x))} h</span>`).join('')}<b class="big">${teils ? 'Noch offen' : 'Summe'}</b><b class="big">${md(s)} h</b><span>${offen ? 'Für die Rechnung' : 'Abgerechnet'}</span><b>${dez(s)} Stunden</b>${xgr(r).map(([n, m]) => `<span>${esc(n)} ohne Fahrer</span><b>${dez(m)} Stunden</b>`).join('')}</div>${gbrHinweis(r)}
    <div class="row go">${!amPC() ? '<button data-copy>Kopieren</button>' : (offen ? '<button class="main" data-mark>Als abgerechnet markieren</button>' : '<button data-zuruecknehmen>Abrechnung zurücknehmen</button>') + '<button data-pdf>PDF erstellen</button><button data-copy>Kopieren</button><button data-csv>CSV für Excel</button>'}</div>${amPC() ? '' : '<p class="mute small" style="margin-top:10px">Als abgerechnet markieren, PDF und CSV gibt es in der Chef-App am PC.</p>'}</div>`;
}
const notizen = () => Object.values(X.S.notizen).filter(n => !n.deleted).sort((a, b) => b.ts - a.ts);
function ueb() {
  const ps = psmJobs().filter(j => psmFehlt(j).length).length, r = running(), t = done().filter(j => j.datum == day()), n = notizen().filter(n => !n.erledigt);
  $('u-head').textContent = r.length ? (r.length > 1 ? r.length + ' Arbeiten laufen' : 'Eine Arbeit läuft') : 'Gerade läuft keine Arbeit';
  const w = stamm('maschine').filter(m => !X.gemein(m.id)).flatMap(faellig).filter(w => w.bald).sort((a, b) => a.rest - b.rest);
  put($('uebersicht'), (sichFaellig() ? `<div class="item"><b>Datensicherung ist fällig</b>${amPC() ? '<button data-sichern>Jetzt sichern</button>' : '<span></span>'}<span class="mute full">${letzteS() ? 'Letzte Sicherung am ' + dDate(letzteS()) : 'Es gibt noch keine Sicherung'}${amPC() ? '' : '. Bitte am PC speichern'}</span></div>` : '') + r.map(j => `<button class="item" data-job="${esc(j.id)}"><b>${esc(wer(j.user_id))}</b><b class="r">${j.pauseSeit ? 'Pause' : 'seit ' + hm(j.von)}</b><span class="mute">${esc([tut(j), j.schlag, mtxt(j)].filter(Boolean).join(', '))}</span><span class="r mute">${j.datum != day() ? 'vom ' + dDate(j.datum) : ''}</span></button>`).join('') +
    `<h3>Heute fertig: ${md(sum(t))} h</h3>` + (gruppen(t, j => j.user_id).map(([u, x]) => `<button class="item" data-heute="${esc(u)}"><b>${esc(wer(u))}</b><b class="r">${md(sum(x))} h</b><span class="mute">${esc([...new Set(x.map(kname))].join(', '))}</span></button>`).join('') || '<p class="mute">Heute ist noch nichts eingetragen.</p>') +
    (ps ? `<h3>Pflanzenschutz</h3><button class="item" data-psauf><b>${ps > 1 ? ps + ' Einträge sind' : 'Ein Eintrag ist'} unvollständig</b><span class="r mute">Ansehen</span></button>` : '') +
    (w.length ? '<h3>Wartung</h3>' + w.map(w => `<div class="item"><b>${esc(w.m.name)}: ${esc(w.was)}</b><button data-wfertig="${esc(w.m.id)}" data-wi="${w.i}">Erledigt</button><span class="${w.rest <= 0 ? 'miss' : 'mute'}">${w.text}</span></div>`).join('') : '') +
    `<h3>Offene Notizen</h3>` + (n.map(n => `<div class="item"><b class="txt">${esc(n.text)}</b><button data-erl="${esc(n.id)}">Erledigt</button><span class="mute">${esc(wer(n.user_id))}, ${new Date(n.ts).toLocaleDateString('de-DE')}</span></div>`).join('') || '<p class="mute">Keine offenen Notizen.</p>'));
}
function plan() {
  const m = dazu(), alle = plaene(), l = alle.filter(p => p.datum == pday), alt = pday == day() ? alle.filter(p => p.datum < pday && istOffen(m.get(p.id))) : [], fahrt = new Set(running().map(j => j.fahrtZu));
  const stand = p => { const x = m.get(p.id); return !x ? (fahrt.has(p.id) ? 'Unterwegs' : 'Geplant') : x.some(j => j.laeuft) ? 'Läuft' : fahrt.has(p.id) ? 'Unterwegs' : (istOffen(x) ? 'Angefangen, ' : 'Fertig, ') + md(sum(x)) + ' h' };
  const klar = p => { const x = istOffen(m.get(p.id)) ? doppelt([p], p.id) : []; return x.length ? `<span class="miss full">${esc(x.join(' '))}</span>` : '' };
  const z = (p, spaet) => `<button class="item" data-plan="${esc(p.id)}"><b>${p.zeit ? p.zeit + ' Uhr, ' : ''}${esc(tut(p))}</b><b class="r">${stand(p)}</b><span class="mute">${esc([spaet ? wer(p.user_id) : '', ptxt(p), p.notiz].filter(Boolean).join(', '))}</span><span class="r mute">${spaet ? 'vom ' + dDate(p.datum) : ''}</span>${klar(p)}</button>`;
  $('p-name').textContent = tagN(pday); $('b-heute').hidden = pday == day();
  put($('plist'), (gruppen(l, p => p.user_id).map(([u, x]) => `<h3>${esc(wer(u))}</h3>` + x.map(p => z(p)).join('')).join('') || '<div class="empty"><h3>Noch nichts geplant</h3><p>Lege fest, wer mit welcher Maschine zu welchem Kunden fährt. Der Fahrer tippt dann unter Erfassen nur noch auf Starten.</p></div>') +
    (alt.length ? '<h3>Von früheren Tagen noch offen</h3>' + alt.map(p => z(p, true)).join('') : '') + belegung(pday));
}
function not() {
  put($('nlist'), notizen().filter(n => n.user_id == X.id).slice(0, 50).map(n => `<div class="item"><b class="txt">${esc(n.text)}</b>${n.erledigt ? '<span class="r mute">Erledigt</span>' : `<button class="del" data-ndel="${esc(n.id)}">Löschen</button>`}</div>`).join(''));
}
/* which lists under Betrieb are open, a reload keeps them */
const KO = 'lohnbuch-offen' + X.HOF; let aufgeklappt = []; try { aufgeklappt = JSON.parse(sessionStorage.getItem(KO)) || [] } catch {}
let mwz = '';
const klappe = (id, auf) => { aufgeklappt = aufgeklappt.filter(x => x != id); if (auf) aufgeklappt.push(id); try { sessionStorage.setItem(KO, JSON.stringify(aufgeklappt)) } catch {} };
function betr() {
  const fertig = done(), ms = [...new Set(fertig.map(j => j.datum.slice(0, 7)))], js = [...new Set(ms.map(m => m.slice(0, 4)))];
  if (!mwz) mwz = js[0] || day().slice(0, 4);
  put($('mw-z'), (js.length ? js : [mwz]).map(y => `<option value="${y}">Jahr ${y}</option>` + ms.filter(m => m.startsWith(y)).map(m => `<option value="${m}">${monat(m)}</option>`).join('')).join('')); $('mw-z').value = mwz; if ($('mw-z').selectedIndex < 0) $('mw-z').value = mwz = js[0] || day().slice(0, 4);
  const lei = leistung(fertig.filter(j => j.datum.startsWith(mwz)));
  put($('mw-l'), lei.map(e => `<div class="item"><b>${esc(e.name)}</b><b class="r">${md(e.min)} h</b><span class="mute">${[X.S.stamm[e.id] ? esc(besitz(X.S.stamm[e.id].data)) : '', e.jobs.size + (e.jobs.size == 1 ? ' Einsatz' : ' Einsätze')].filter(Boolean).join(', ')}</span><span class="r mute">${e.ha ? nf(e.ha) + ' ha' : ''}</span></div>`).join('') || '<p class="mute">In diesem Zeitraum ist nichts erfasst.</p>');
  $('si-am').textContent = letzteS() ? 'Letzte Sicherung: ' + dDate(letzteS()) : 'Es gibt noch keine Sicherung.'; $('si-pc').hidden = !amPC(); $('si-handy').hidden = amPC();
  psmListe(); const zahl = { ps: psmL().length, mw: lei.length, tl: team().length, kl: stamm('kunde').length, sl: stamm('schlag').length, ml: stamm('maschine').length, gl: gbrs().length, al: stamm('arbeit').length };
  for (const b of document.querySelectorAll('[data-klapp]')) { const id = b.dataset.klapp, auf = aufgeklappt.includes(id); b.setAttribute('aria-expanded', auf); b.querySelector('.zahl').textContent = zahl[id]; $(id).hidden = !auf }
  const z = (r, unter, rechts = 'Ändern') => `<button class="item" data-st="${esc(r.id)}"><b>${esc(r.name)}</b><span class="r mute">${rechts}</span><span class="mute">${esc(unter)}</span></button>`;
  put($('tl'), team().map(m => `<button class="item" data-ma="${esc(m.user_id)}"><b>${esc(m.name)}</b><span class="r ${m.aktiv ? 'mute' : 'miss'}">${m.aktiv ? 'Ändern' : 'Gesperrt'}</span><span class="mute">${m.rolle == 'chef' ? 'Chef' : 'Mitarbeiter'}</span></button>`).join('') +
    einl.map(e => `<div class="item"><b>${esc(e.name)}</b><button data-code="${esc(e.code)}">Code zeigen</button><span class="mute">Eingeladen, noch nicht angemeldet</span></div>`).join(''));
  const fremd = [...new Map(jobs().filter(j => j.kunde && !stamm('kunde').some(k => k.id == j.kundeId || same(k.name, j.kunde))).map(j => [j.kunde.toLowerCase(), j.kunde])).values()];
  /* what needs the boss stays visible while the list is closed */
  $('tl-n').textContent = einl.length && !aufgeklappt.includes('tl') ? einl.length + ' eingeladen, noch nicht angemeldet' : '';
  $('kl-n').textContent = fremd.length && !aufgeklappt.includes('kl') ? fremd.length + ' von Mitarbeitern eingetragen, noch nicht übernommen' : '';
  put($('kl'), fremd.map(n => `<div class="item"><b>${esc(n)}</b><button data-uek="${esc(n)}">Übernehmen</button><span class="mute">Von einem Mitarbeiter eingetragen</span></div>`).join('') + (stamm('kunde').map(k => z(k, [k.eigen ? 'Eigener Hof' : '', k.ort, k.tel].filter(Boolean).join(', '))).join('') || '<p class="mute">Noch keine Kunden angelegt.</p>'));
  put($('sl'), gruppen(stamm('schlag').map(s => ({ ...s, k: sname(s.kundeId) || 'Ohne Kunde' })).sort((a, b) => a.k.localeCompare(b.k, 'de')), s => s.k).map(([k, l]) => `<p class="day">${esc(k)}</p>` + l.map(s => z(s, [s.ha != null ? nf(s.ha) + ' ha' : '', hatKarte(s) ? '' : 'noch ohne Karte', s.notiz].filter(Boolean).join(', '))).join('')).join('') || '<p class="mute">Noch keine Schläge angelegt. Du kannst sie auf dem Luftbild antippen, die Fläche rechnet die App aus.</p>');
  put($('ml'), [['f', 'Fahrzeuge'], ['g', 'Geräte']].map(([a, t]) => `<p class="day">${t}</p>` + (stamm('maschine').filter(m => m.typ == a).map(m => { const w = faellig(m)[0]; return z(m, [besitz(m), m.zts && m.zst ? 'Zähler etwa ' + std0(zaehler(m)) : '', w ? w.was + ' ' + w.text : ''].filter(Boolean).join(', '), X.gemein(m.id) ? 'Ansehen' : 'Ändern') }).join('') || '<p class="mute">Noch nichts angelegt.</p>')).join(''));
  put($('gl'), gbrs().map(g => `<button class="item" data-gst="${esc(g.id)}"><b>${esc(g.name)}</b><span class="r mute">${X.gemein(g.id) ? 'Ansehen' : 'Ändern'}</span><span class="mute">${esc([g.hoefe, gbrM(g.id).length == 1 ? '1 Maschine' : gbrM(g.id).length + ' Maschinen'].filter(Boolean).join(', '))}</span></button>`).join('') || '<p class="mute">Noch keine GbR angelegt. Gehört eine Maschine mehreren Höfen zusammen, legst du die GbR hier an und wählst sie dann bei der Maschine aus.</p>');
  put($('al'), stamm('arbeit').map(w => z(w, mtxt(w))).join('') || '<p class="mute">Noch keine Arbeiten angelegt.</p>');
  if (document.activeElement != $('c-firma')) $('c-firma').value = firma();
}
async function ladeEinl() { if (!CHEF || X.DEMO) return; try { einl = await X.rest('einladungen?select=code,name&benutzt_am=is.null&gueltig_bis=gt.' + encodeURIComponent(new Date().toISOString())); render() } catch {} }

/* ---------- Auge am Passwortfeld ---------- */
const AUGE = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="zu" d="M4 4l16 16"/></svg>';
function augen(wo) {
  wo.querySelectorAll('input[type=password]').forEach(i => {
    const s = document.createElement('span'), b = document.createElement('button');
    s.className = 'pw'; b.type = 'button'; b.className = 'auge'; b.innerHTML = AUGE; b.setAttribute('aria-label', 'Passwort anzeigen'); b.setAttribute('aria-pressed', 'false');
    i.setAttribute('autocapitalize', 'none'); i.setAttribute('spellcheck', 'false');
    i.replaceWith(s); s.append(i, b);
    b.onclick = e => { e.preventDefault(); const an = i.type == 'password'; i.type = an ? 'text' : 'password'; b.setAttribute('aria-pressed', an) };
  });
}

/* ---------- Anmelden ---------- */
let CODE = new URLSearchParams(location.hash.slice(1)).get('einladung') || '';
let regArt = !!CODE;
function login() {
  const z = X.zustand, art = z == 'start' ? 'warten' : z == 'anmelden' || !X.id ? (regArt && !CHEF ? 'neu' : 'an') : !X.me ? (z == 'netz' ? 'netz' : 'code') : !X.me.aktiv ? 'zu' : 'falsch';
  if (loginArt == art) return; loginArt = art;
  const ab = '<button type="button" data-ab>Abmelden</button>', mail = '<label>E-Mail<input id="l-mail" type="email" autocomplete="username"></label>', err = '<p class="err" id="l-err" role="alert"></p>';
  $('login').firstElementChild.innerHTML = {
    warten: '<h2>Verbinde</h2>',
    an: `<h2>Anmelden</h2><form id="lform">${mail}<label>Passwort<input id="l-pw" type="password" autocomplete="current-password"></label>${err}<div class="row go"><button class="main">Anmelden</button><button type="button" data-verg>Passwort vergessen</button></div></form>${CHEF ? '' : '<p style="margin-top:22px"><button data-reg>Ich habe einen Einladungscode</button></p>'}`,
    neu: `<h2>Willkommen</h2><p class="mute">Mit dem Code von deinem Chef legst du dein Konto an.</p><form id="lform"><label>Einladungscode<input id="l-code" autocomplete="off" autocapitalize="characters" value="${esc(CODE)}"></label>${mail}<label>Passwort (mindestens 8 Zeichen)<input id="l-pw" type="password" autocomplete="new-password"></label>${err}<div class="row go"><button class="main">Konto anlegen</button><button type="button" data-reg>Ich habe schon ein Konto</button></div></form>`,
    code: CHEF ? `<h2>Kein Chef-Konto</h2><p>Dieses Konto ist noch nicht als Chef freigeschaltet.</p><div class="row go">${ab}</div>` : `<h2>Einladungscode</h2><p class="mute">Dein Konto gehört noch zu keinem Betrieb. Gib den Code von deinem Chef ein.</p><form id="lform"><label>Einladungscode<input id="l-code" autocomplete="off" value="${esc(CODE)}"></label>${err}<div class="row go"><button class="main">Weiter</button>${ab}</div></form>`,
    netz: `<h2>Keine Verbindung</h2><p>Für die erste Anmeldung brauchst du Netz.</p><div class="row go"><button class="main" data-sync>Nochmal versuchen</button>${ab}</div>`,
    zu: `<h2>Zugang gesperrt</h2><p>Dein Zugang wurde gesperrt. Bitte wende dich an deinen Chef.</p><div class="row go">${ab}</div>`,
    falsch: `<h2>Das ist die Chef-App</h2><p>Dein Konto ist ein Mitarbeiter-Konto.</p><div class="row go"><a href="index.html">Zur Mitarbeiter-App</a>${ab}</div>`
  }[art];
  augen($('login'));
}
$('login').addEventListener('submit', async e => {
  e.preventDefault(); const art = loginArt, say = t => { if ($('l-err')) $('l-err').textContent = t }, b = e.target.querySelector('.main'), v = i => $(i)?.value || '';
  if (art != 'code' && (!v('l-mail').trim() || !v('l-pw'))) return say('Bitte E-Mail und Passwort eingeben.');
  if (art != 'an' && !v('l-code').trim()) return say('Bitte den Einladungscode eingeben.');
  if (art == 'neu' && v('l-pw').length < 8) return say('Das Passwort braucht mindestens 8 Zeichen.');
  b.disabled = true; say('');
  try {
    const code = v('l-code');
    if (art == 'an') await X.anmelden(v('l-mail'), v('l-pw'));
    else {
      if (art == 'neu') { CODE = code; await X.registrieren(v('l-mail'), v('l-pw')); regArt = false }
      try { await X.rpc('einladung_einloesen', { p_code: code }) } catch (x) { await X.laden(); render(); say(x.message); return }
      history.replaceState(null, '', location.pathname); await X.laden();
    }
    ladeEinl();
  } catch (x) {
    /* account exists, mail not confirmed yet: go on to the sign-in form, the code stays filled in for later */
    if (x.bestaetigen) { const m = v('l-mail'); regArt = false; login(); $('l-mail').value = m }
    say(x.message);
  } finally { b.disabled = false }
});

/* ---------- Was ist neu ----------
   Newest first. nr = number in sw.js, nur: 'chef' or 'ma' for lines of one app. Shown once after an update, later under "Was ist neu?" */
const NEUES = [
  { nr: 11, datum: '2026-12-30', punkte: [
    { t: 'Pflanzenschutz', x: 'Beim Eintrag einer Arbeit hältst du mit einem Häkchen fest, welches Mittel auf welchem Schlag ausgebracht wurde.' + (CHEF ? ' Alle Einträge stehen unter Betrieb bei „Pflanzenschutz“, am PC auch als Datei für die Behörde.' : '') },
    { t: 'Spritzmittel planen', x: CHEF ? 'Wählst du in der Planung die Spritze oder die Arbeit „Spritzen“, trägst du Kultur, Mittel und Menge gleich mit ein. Der Fahrer sieht sie im Auftrag und bestätigt sie nach dem Spritzen.' : 'Hat der Chef Spritzmittel eingeplant, stehen sie mit Menge im Auftrag. Nach dem Spritzen prüfst du sie und speicherst.' },
    { t: 'Eigener Hof', x: 'Beim Kunden gibt es das Häkchen „Das ist der eigene Hof“. Diese Arbeiten erscheinen dann nicht mehr unter Abrechnen.', nur: 'chef' },
    { t: 'Füllhilfe', x: 'Unter Erfassen rechnet die Füllhilfe aus Fläche, Menge je Hektar und Fassgröße aus, wie viele Füllungen du brauchst und was in die letzte kommt.' },
    { t: 'Maschinen beim Nachtragen', x: 'Wählst du beim Nachtragen eine Arbeit, trägt die App das übliche Fahrzeug und Gerät gleich mit ein.' },
    { t: 'Wem gehört die Maschine?', x: 'Bei jeder Maschine wählst du unter „Gehört“ den eigenen Hof oder eine GbR. Die GbR mit ihren Höfen legst du unter Betrieb an.', nur: 'chef' },
    { t: 'Mit der GbR abrechnen', x: 'Der Kunde bekommt weiter eine Rechnung über den ganzen Einsatz. Lief eine GbR-Maschine mit, erinnert dich die App, die Nutzung extra mit der GbR abzurechnen. Unter Abrechnen stehen unten die Nutzungen je GbR, mit eigenem Haken, eigener PDF und einem Bericht für die anderen Teilhaber. Das alles gibt es nur am PC.', nur: 'chef' },
    { t: 'Datensicherung', x: 'Unter Betrieb speicherst du am PC alle Daten als Datei. Hast du am PC etwas geändert oder abgerechnet, fragt die App danach, ob du sichern möchtest. Die Übersicht erinnert dich zusätzlich einmal im Monat. Fehlt einmal etwas, holst du es aus der Datei zurück.', nur: 'chef' },
    { t: 'Auswertung je Maschine', x: 'Unter Betrieb siehst du Stunden, Hektar und Einsätze jeder Maschine, für einen Monat oder das ganze Jahr.', nur: 'chef' },
    { t: 'Wartung', x: 'Bei jeder Maschine legst du eigene Abstände fest, nach Betriebsstunden oder Monaten, auch mehrere. Was fällig wird, steht in der Übersicht.', nur: 'chef' },
    { t: 'Doppelt verplant', x: 'Die Planung warnt, wenn eine Maschine am selben Tag schon bei einem anderen Fahrer oder zur gleichen Uhrzeit eingeplant ist.', nur: 'chef' },
    { t: 'Titelbild', x: 'Das Titelbild änderst du jetzt über die kleine Kamera direkt am Bild unter Erfassen. Unter Betrieb steht es nicht mehr.', nur: 'chef' }
  ] },
  { nr: 10, datum: '2026-12-29', punkte: [
    { t: 'Weitere Maschinen beim Starten', x: 'Unter Erfassen fügst du mit „+ Maschine ohne Fahrer“ schon beim Starten oder Nachtragen weitere Maschinen hinzu. Läuft die Arbeit schon, geht es über „Ändern“.', nur: 'ma' },
    { t: 'Spontan mit Fahrer', x: 'Unter Erfassen wählst du oben, wer fährt. Bei einem Mitarbeiter geht der Auftrag nach einer Nachfrage in seine App, wie bei der Planung. Er tippt dort auf „Starten“.', nur: 'chef' },
    { t: 'Weitere Maschinen beim Starten', x: 'Mit „+ Weitere Maschine“ fügst du schon beim Starten Maschinen hinzu. Mit Fahrer bekommt der Mitarbeiter seinen eigenen Auftrag, ohne Fahrer zählt nur die Maschine.', nur: 'chef' }
  ] },
  { nr: 9, datum: '2026-12-29', punkte: [
    { t: 'Schläge mit Karte', x: 'Unter Betrieb legst du Schläge für deine Kunden an. Feld auf dem Luftbild antippen, die App übernimmt Grenze und Hektar.', nur: 'chef' },
    { t: 'Schlag wählen', x: 'Hat der Kunde Schläge, wählst du sie aus einer Liste und die Hektar stehen schon da. Ein anderer Name lässt sich weiter eintippen.' },
    { t: 'Karte und Hinfahren', x: 'Bei geplanten und laufenden Arbeiten zeigt die App das Feld auf der Karte. „Hinfahren“ öffnet Google Maps.' },
    { t: 'Mehrere Zufahrten', x: 'Ein Schlag kann mehrere Zufahrten haben. Auf der Karte sind sie nummeriert, und jede hat einen eigenen Knopf für Google Maps.' },
    { t: 'Fahrt ohne Anschrift', x: 'Fehlt bei „Fahrt dorthin“ das Ziel für Google Maps, sagt die App das. ' + (CHEF ? 'Mit „Anschrift eintragen“ holst du es gleich nach.' : 'Dein Chef kann die Anschrift eintragen.') },
    { t: 'Was ist neu', x: 'Nach einer Änderung zeigt die App einmal dieses Fenster. Später findest du es unter ' + (CHEF ? 'Betrieb' : 'Konto') + ' bei „Was ist neu?“.' },
    { t: 'Auswahllisten', x: 'Kunde, Arbeit, Fahrzeug und Gerät wählst du unter Erfassen aus einer Liste. Mit einem Anfangsbuchstaben oder der Suche findest du schnell das Richtige.' },
    { t: 'Neuer Kunde', x: 'In der Kundenliste den Namen eintippen und auf „neu eintragen“ tippen.' },
    { t: 'Neues anlegen', x: 'Neue Arbeiten, Fahrzeuge und Geräte legst du unter Erfassen direkt in der Liste an, ganz unten.', nur: 'chef' },
    { t: 'Abrechnen', x: 'Oben steht das Jahr, darunter die Kunden des gewählten Monats. Kunde antippen, dann siehst du jeden Eintrag mit Datum, Fahrer, Maschine, Schlag und Zeiten. Abgerechnetes bleibt stehen und wird rot. Am Handy kannst du alles nachsehen, abgerechnet wird am PC.', nur: 'chef' },
    { t: 'Abgerechnet', x: 'Abgerechnete Einträge sind auch unter Stunden hellrot hinterlegt.' },
    { t: 'Listen aufklappen', x: 'Unter Betrieb sind Mitarbeiter, Kunden, Schläge, Maschinen und Arbeiten eingeklappt. Zum Öffnen auf den Namen tippen.', nur: 'chef' },
    { t: 'Neue Fassungen', x: 'Die App lädt Änderungen jetzt von selbst. Oben rechts steht, welche Fassung installiert ist.' },
    { t: 'Aktualisieren', x: 'Der Reiter, der gerade offen ist, bleibt offen.' }] },
  { nr: 7, datum: '2026-12-28', punkte: [
    { t: 'Planung', x: 'Aufträge mit Fahrer, Tag, Kunde, Arbeit und Maschine vorausplanen.', nur: 'chef' },
    { t: 'Aufträge starten', x: 'Geplante Aufträge stehen unter Erfassen. „Starten“ oder „Fahrt dorthin“ antippen. Die Reihenfolge ist frei, Unfertiges lässt sich später weiterführen.' },
    { t: 'Maschine ohne Fahrer', x: 'Fährt der Kunde selbst, zählt nur die Maschine, kein Lohn.' },
    { t: 'PDF erstellen', x: 'Die Stunden werden direkt als PDF heruntergeladen.' }] }
];
const NK = 'lohnbuch-neues-' + (X.DEMO ? 'test-' : '') + (CHEF ? 'chef' : 'ma') + X.HOF;
let neuAuf = false, neuDa = false;
const gelesen = () => { try { return +localStorage.getItem(NK) || 0 } catch { return NEUES[0].nr } }; /* without storage it would pop up at every start */
const fuerMich = v => v.punkte.some(p => !p.nur || p.nur == (CHEF ? 'chef' : 'ma'));
function neuesDlg(l) {
  l = l.filter(fuerMich); neuAuf = true;
  open({ kind: 'neues' }, `<h2>Was ist neu?</h2>${l.map(v => `<p class="day">${dDate(v.datum)}</p><ul class="neues">${v.punkte.filter(p => !p.nur || p.nur == (CHEF ? 'chef' : 'ma')).map(p => `<li><b>${esc(p.t)}:</b> ${esc(p.x)}</li>`).join('')}</ul>`).join('')}<div class="foot row"><button type="button" class="main" data-close>Verstanden</button></div>`);
}
/* waits until nobody is typing; who never saw one gets the two newest entries */
function neuesZeigen() {
  if (neuDa || !X.me || $('app').hidden || document.hidden || document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  neuDa = true; const g = gelesen(), da = NEUES.filter(fuerMich), l = g ? da.filter(v => v.nr > g) : da.slice(0, 2); if (l.length) neuesDlg(l);
}
$('dlg').addEventListener('close', () => { if (neuAuf) { neuAuf = false; try { localStorage.setItem(NK, NEUES[0].nr) } catch {} } });

/* ---------- Dialoge ---------- */
const f = (id, l, v, x = '') => `<label ${x.includes('full') ? 'class="full"' : ''}>${l}<input id="${id}" value="${esc(v)}" ${x.replace('full', '')} autocomplete="off"></label>`;
const msel = (id, l, typ, v, alt) => { const o = stamm('maschine').filter(m => m.typ == typ); if (v && !o.some(m => m.id == v)) o.push({ id: v, name: sname(v, alt) }); return `<label>${l}<select id="${id}"><option value="">Ohne</option>${o.map(m => `<option value="${esc(m.id)}"${m.id == v ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` };
const vals = () => Object.fromEntries([...$('form').querySelectorAll('input,select,textarea')].map(e => [e.id, e.type == 'checkbox' ? e.checked : e.value]));
const foot = (del, x = '', ok = 'Speichern') => `<p class="err" id="d-err" role="alert"></p><div class="foot row">${ok ? `<button class="main" type="submit">${ok}</button>` : ''}${x}<button type="button" data-close>Schließen</button>${del ? '<button type="button" class="del" data-del>Löschen</button>' : ''}</div>`;
function open(d, h) { D = d; $('form').innerHTML = h; augen($('form')); if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; calc(); schlagFeld('j'); schlagFeld('a') }
let xn = 0;
const fahrer = () => team().filter(m => m.aktiv && m.user_id != X.id).map(m => `<option value="${esc(m.user_id)}">${esc(m.name)}</option>`).join('');
const xrow = (e, std, mit) => { const n = ++xn; return `<div class="two xr">${msel('xf-' + n, mit ? 'Fahrzeug' : 'Fahrzeug ohne Fahrer', 'f', e.fzId, e.fz)}${msel('xg-' + n, 'Gerät dazu', 'g', e.geId, e.ge)}${std ? f('xh-' + n, 'Stunden (leer = wie Arbeitszeit)', e.min == null ? '' : show(Math.round(e.min / .6) / 100), 'inputmode="decimal" placeholder="z. B. 3,5"') : ''}${mit ? `<label>Fahrer<select class="xw"><option value="">Ohne Fahrer</option>${mit}</select></label><label hidden>Arbeit<select class="xa"><option value="">Wie oben</option>${stamm('arbeit').map(w => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label>` : ''}<button type="button" data-xweg>Entfernen</button></div>` };
const xfeld = (l, std) => `<div class="full"><div id="x-list">${(l || []).map(e => xrow(e, std)).join('')}</div><button type="button" data-xneu="${std ? 1 : ''}">+ Maschine ohne Fahrer</button><p class="mute small" style="margin-top:6px">Zum Beispiel, wenn der Kunde sie selbst fährt. Es zählt nur die Maschine, kein Lohn.</p></div>`;
const xread = (list = 'x-list') => [...$(list).children].filter(r => !r.querySelector('.xw')?.value).map(r => {
  const [a, b] = r.querySelectorAll('select'), h = r.querySelector('input'), z = h?.value.trim().match(/^(\d+):([0-5]\d)$/), st = z ? +z[1] + z[2] / 60 : num(h?.value);
  if (Number.isNaN(st)) throw Error('Stunden ohne Fahrer: bitte eine Zahl eingeben, zum Beispiel 3,5.');
  return { fzId: a.value, fz: a.value && sname(a.value), geId: b.value, ge: b.value && sname(b.value), min: st == null ? null : Math.round(st * 60) };
}).filter(e => e.fzId || e.geId);
function openJob(id, o = {}) {
  const j = o.j || (X.S.einsaetze[id] && job(X.S.einsaetze[id])); if (!j) return;
  if ((j.abgerechnet || Object.keys(j.gbrAb || {}).length) && !CHEF) return open({ kind: 'fest' }, `<h2>${esc(j.arbeit)}</h2><p>${esc(kname(j))}, ${dDate(j.datum)}, ${md(mins(j))} h</p><p class="mute">Schon abgerechnet und deshalb nicht mehr änderbar. Stimmt etwas nicht, sprich bitte mit deinem Chef.</p>` + foot(false, '', ''));
  if (!X.gbrChef && Object.keys(j.gbrAb || {}).length) return open({ kind: 'fest' }, `<h2>${esc(j.arbeit)}</h2><p>${esc(kname(j))}, ${dDate(j.datum)}, ${md(mins(j))} h</p><p class="mute">Die Nutzung der GbR-Maschine ist schon abgerechnet und der Eintrag deshalb nicht mehr änderbar. Stimmt etwas nicht, sprich bitte mit dem Geschäftsführer der GbR.</p>` + foot(false, '', ''));
  const ws = stamm('arbeit'); if (!ws.some(w => w.id == j.arbeitId)) ws.unshift({ id: j.arbeitId || '', name: j.arbeit });
  open({ kind: 'job', id, j, prev: o.prev, neu: !!o.j }, `<h2>${o.prev ? 'Arbeit beendet' : o.j ? 'Arbeit nachtragen' : 'Eintrag ändern'}</h2><div class="two">
  ${CHEF ? `<label class="full">Mitarbeiter<select id="j-wer">${team().filter(m => m.aktiv || m.user_id == j.user_id).map(m => `<option value="${esc(m.user_id)}"${m.user_id == j.user_id ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : ''}
  ${f('j-datum', 'Datum', j.datum, 'type="date"')}${f('j-von', 'Beginn', j.von == null ? '' : hm(j.von), 'type="time"')}
  ${f('j-bis', j.laeuft ? 'Ende (leer = läuft noch)' : 'Ende', j.bis == null ? '' : hm(j.bis), 'type="time"')}${j.pauseSeit ? '' : f('j-pause', 'Pause in Minuten', Math.round((j.pauseMs || 0) / 6e4) || '', 'inputmode="numeric"')}<p class="calc full" id="j-calc"></p>
  <label class="full">Arbeit<select id="j-arbeit">${ws.map(w => `<option value="${esc(w.id)}"${w.id == (j.arbeitId || '') ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>${f('j-kunde', 'Kunde', j.kundeId ? kname(j) : j.kunde, 'full ' + pickA('kunde'))}
  ${f('j-schlag', 'Schlag', j.schlag)}${f('j-ha', 'Fläche in ha', show(j.flaeche), 'inputmode="decimal"')}${msel('j-fz', 'Fahrzeug', 'f', j.fzId, j.fahrzeug)}${msel('j-ge', 'Gerät', 'g', j.geId, j.geraet)}
  ${xfeld(j.extra, true)}${psmFeld(j, false, !!(o.prev || o.j))}${j.auftragId && !j.laeuft ? `<label class="chk full"><input type="checkbox" id="j-weiter"${j.weiter ? ' checked' : ''}>Noch nicht fertig, ich führe den Auftrag später weiter</label>` : ''}<label class="full">Notiz<textarea id="j-notiz" rows="2">${esc(j.notiz)}</textarea></label>${amPC() && !j.laeuft && !o.j ? `<label class="chk full"><input type="checkbox" id="j-abg"${j.abgerechnet ? ' checked' : ''}>Abgerechnet</label>` : ''}</div>` + foot(!o.j, o.prev ? '<button type="button" data-resume>Doch weiterarbeiten</button>' : ''));
}
function openPlan(id) {
  const p = id ? plaene().find(p => p.id == id) : { user_id: X.S.mitglieder[pwer]?.aktiv ? pwer : X.id, datum: pday < day() ? day() : pday }; if (!p) return;
  const ws = stamm('arbeit'); if (p.arbeit && !ws.some(w => w.id == p.arbeitId)) ws.unshift({ id: p.arbeitId, name: p.arbeit });
  open({ kind: 'plan', id: id || 'p-' + uid(), p }, `<h2>${id ? 'Auftrag ändern' : 'Auftrag planen'}</h2>${id && dazu().has(id) ? '<p class="mute" style="margin-bottom:14px">Schon gestartet. Die erfasste Arbeit änderst du unter Stunden.</p>' : ''}<div class="two">
  <label class="full">Fahrer<select id="a-wer">${team().filter(m => m.aktiv || m.user_id == p.user_id).map(m => `<option value="${esc(m.user_id)}"${m.user_id == p.user_id ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
  ${f('a-datum', 'Datum', p.datum, 'type="date"')}${f('a-zeit', 'Uhrzeit (freiwillig)', p.zeit, 'type="time"')}${f('a-kunde', 'Kunde', p.kundeId ? kname(p) : p.kunde, 'full ' + pickA('kunde'))}
  <label class="full">Arbeit<select id="a-arbeit">${id ? '' : '<option value="">Bitte wählen</option>'}${ws.map(w => `<option value="${esc(w.id)}"${w.id == p.arbeitId ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
  ${msel('a-fz', 'Fahrzeug', 'f', p.fzId, p.fahrzeug)}${msel('a-ge', 'Gerät', 'g', p.geId, p.geraet)}${f('a-schlag', 'Schlag', p.schlag)}${f('a-ha', 'Fläche in ha', show(p.flaeche), 'inputmode="decimal"')}
  ${psmFeld(p, true)}${xfeld(p.extra)}<label class="full">Hinweis für den Fahrer<textarea id="a-notiz" rows="2" placeholder="z. B. Zufahrt von Norden">${esc(p.notiz)}</textarea></label></div>` + foot(id));
}
function savePlan(v, { id, p }) {
  const k = v['a-kunde'].trim(), a = v['a-arbeit'], ha = num(v['a-ha']), psm = psmLies(p, true);
  if (!v['a-datum']) throw Error('Bitte ein Datum wählen.'); if (v['a-datum'] < day() && v['a-datum'] != p.datum) throw Error('Das Datum liegt in der Vergangenheit.');
  if (!k) throw Error('Bitte einen Kunden eintragen.'); if (!a) throw Error('Bitte eine Arbeit wählen.'); if (Number.isNaN(ha)) throw Error('Fläche: bitte eine Zahl eingeben, zum Beispiel 4,5.');
  const warn = doppelt([{ id, user_id: v['a-wer'], datum: v['a-datum'], zeit: v['a-zeit'], fzId: v['a-fz'], geId: v['a-ge'], extra: xread() }], id).join(' ');
  if (warn && D.warn != warn) { D.warn = warn; $('form').querySelector('[type=submit]').textContent = 'Trotzdem speichern'; throw Error(warn) }
  const kid = p.kundeId && same(k, kname(p)) ? p.kundeId : kundeId(k);
  pwer = v['a-wer']; pday = v['a-datum'];
  X.setze('auftraege', id, { user_id: pwer, deleted: false, data: { datum: pday, zeit: v['a-zeit'], kundeId: kid, kunde: sname(kid, k), arbeitId: a, arbeit: sname(a, p.arbeit), fzId: v['a-fz'], fahrzeug: v['a-fz'] && sname(v['a-fz'], p.fahrzeug), geId: v['a-ge'], geraet: v['a-ge'] && sname(v['a-ge'], p.geraet), extra: xread(), schlag: v['a-schlag'].trim(), schlagId: p.schlag == v['a-schlag'].trim() && p.kundeId == kid && p.schlagId || sfind(kid, v['a-schlag']), flaeche: ha, notiz: v['a-notiz'].trim(), ...(psm ? { psm } : {}) } });
}
function kundeId(name) {
  const k = stamm('kunde').find(k => same(k.name, name)); if (k) return k.id;
  if (!CHEF) return ''; /* the chef takes new names over under Betrieb */
  const id = 'k-' + uid(); X.setze('stamm', id, { art: 'kunde', data: { name: name.trim(), ort: '', tel: '' } }); return id;
}
function readJob() {
  const { j } = D, v = vals(), n = { ...j }, bad = m => { throw Error(m) }, N = (i, l) => { const x = num(v[i]); if (Number.isNaN(x)) bad(l + ': bitte eine Zahl eingeben, zum Beispiel 4,5.'); return x };
  if (!v['j-kunde'].trim()) bad('Bitte einen Kunden eintragen.'); if (!v['j-datum']) bad('Bitte ein Datum wählen.'); if (!v['j-von']) bad('Bitte den Beginn eintragen.');
  if (v['j-wer']) n.user_id = v['j-wer'];
  const w = X.S.stamm[v['j-arbeit']]; n.arbeitId = v['j-arbeit']; if (n.arbeitId != j.arbeitId && w) n.arbeit = w.data.name; if (!n.arbeit) bad('Bitte eine Arbeit wählen.');
  n.datum = v['j-datum']; n.schlag = v['j-schlag'].trim(); n.notiz = v['j-notiz'].trim(); n.flaeche = N('j-ha', 'Fläche');
  n.fzId = v['j-fz']; n.fahrzeug = n.fzId ? sname(n.fzId, j.fahrzeug) : ''; n.geId = v['j-ge']; n.geraet = n.geId ? sname(n.geId, j.geraet) : '';
  n.extra = xread();
  const gleich = n.datum == j.datum && j.von != null && v['j-von'] == hm(j.von), at = t => new Date(n.datum + 'T' + t).getTime();
  if (!gleich) n.von = at(v['j-von']); if (n.von > Date.now()) bad('Der Beginn liegt in der Zukunft.');
  if (!v['j-bis']) { if (!j.laeuft) bad('Bitte das Ende eintragen.') }
  else {
    if (!gleich || j.bis == null || v['j-bis'] != hm(j.bis)) { n.bis = at(v['j-bis']); if (n.bis < n.von && hm(n.bis) == hm(n.von)) n.bis = n.von; if (n.bis < n.von) { const e = new Date(n.bis); e.setDate(e.getDate() + 1); n.bis = e.getTime() } }
    if (n.bis > Date.now() + 6e4) bad('Das Ende liegt in der Zukunft. Ging die Arbeit über Mitternacht, wähle das Datum vom Beginn.');
    if (j.pauseSeit) { n.pauseMs = (j.pauseMs || 0) + Math.max(0, n.bis - j.pauseSeit); n.pauseSeit = null }
    n.laeuft = false;
  }
  if ('j-pause' in v) { const p = N('j-pause', 'Pause') || 0; if (p != Math.round((j.pauseMs || 0) / 6e4)) n.pauseMs = p * 6e4 }
  if ((n.pauseMs || 0) > (n.bis ?? (n.pauseSeit || Date.now())) - n.von) bad('Die Pause ist länger als die Arbeitszeit.');
  if ('j-weiter' in v) n.weiter = v['j-weiter'];
  if ('j-abg' in v) n.abgerechnet = v['j-abg'] ? j.abgerechnet || day() : '';
  return n;
}
function calc() { if ($('g-ha')) return fuellRechne(); const c = $('j-calc'); if (!c) return; try { const n = readJob(); c.textContent = 'Arbeitszeit: ' + md(mins(n)) + ' h (' + dez(mins(n)) + ' Stunden)' } catch { c.textContent = 'Die Arbeitszeit erscheint, sobald Beginn und Ende stimmen.' } }
const ART = { kunde: 'Kunde', maschine: 'Maschine', arbeit: 'Arbeit', schlag: 'Schlag' };
function openSt(art, id, wahl, typ = 'f') {
  if (id && X.gemein(id)) return nurSehen(sname(id), ['Gehört: ' + besitz(X.S.stamm[id].data)]);
  const r = id ? X.S.stamm[id].data : {}, neu = { kunde: 'Neuer Kunde', maschine: 'Neue Maschine', arbeit: 'Neue Arbeit', schlag: 'Neuer Schlag' }[art];
  open({ kind: 'st', art, id: id || (art == 'schlag' ? 'sl' : art[0]) + '-' + uid(), wahl, geo: { g: r.g || [], zu: zuf(r) } }, `<h2>${id ? ART[art] + ' ändern' : neu}</h2><div class="two">${f('x-name', 'Name', r.name, 'full')}` + {
    kunde: f('x-ort', 'Anschrift', r.ort, 'full') + f('x-tel', 'Telefon', r.tel, 'full type="tel"') + (r.ort ? `<p class="full">${mapA(r.ort, 'Anschrift in Google Maps öffnen')}</p>` : '') + `<label class="chk full"><input type="checkbox" id="x-eigen"${r.eigen ? ' checked' : ''}>Das ist der eigene Hof</label><p class="mute small full">Arbeiten für den eigenen Hof erscheinen nicht unter Abrechnen.</p>`,
    maschine: `<label class="full">Art<select id="x-typ"><option value="f">Fahrzeug (fährt selbst)</option><option value="g"${(r.typ || typ) == 'g' ? ' selected' : ''}>Gerät (wird angebaut)</option></select></label>` + besitzFeld(r) + wartFeld({ ...r, id }),
    arbeit: msel('x-fz', 'Übliches Fahrzeug', 'f', id ? r.fzId : wahl ? fz : '') + msel('x-ge', 'Übliches Gerät', 'g', id ? r.geId : wahl ? ge : '')
    , schlag: f('x-kunde', 'Kunde', r.kundeId ? sname(r.kundeId) : wahl ? $('s-kunde').value : '', 'full ' + pickA('kunde') + ' placeholder="Kunden wählen oder neu eintragen"') +
      `<div class="full"><div id="x-map" hidden></div><button type="button" id="x-feld" data-feldwahl style="width:100%"></button></div>` + f('x-ha', 'Fläche in ha', show(r.ha), 'full inputmode="decimal" placeholder="z. B. 4,5"') +
      `<label class="full">Hinweis für den Fahrer<textarea id="x-notiz" rows="2" placeholder="z. B. Zufahrt von Norden, am Graben weich">${esc(r.notiz)}</textarea></label>`
  }[art] + '</div>' + foot(id));
  if (art == 'schlag') klein2();
}
let mini = null;
function klein2() {
  const { g, zu } = D.geo, da = g.length || zu.length; mini?.weg(); mini = null; $('x-map').hidden = !da; $('x-feld').textContent = da ? 'Auf der Karte ändern' : 'Feld auf der Karte wählen';
  if (da) { mini = Karte($('x-map'), { fest: true }); mini.wahl = g; mini.zu = zu; mini.zeige([...g.flatMap(p => p[0]), ...zu]) }
}

/* ---------- Karte: ansehen (Fahrer) und Feld wählen (Chef) ---------- */
let K = null, orte = null;
/* where the map opens for a new field: 15 km around Witzwort */
const UMKREIS = { mitte: [54.3995, 8.9845], km: 15 };
const umkreis = () => { const [b, l] = UMKREIS.mitte, d = UMKREIS.km / 111.3, e = d / Math.cos(b * Math.PI / 180); return [[b - d, l - e], [b + d, l + e]] };
const ladeOrte = async () => orte ||= await fetch('orte.json').then(r => r.json()).then(o => o.o.map(a => ({ name: a[0], c: [a[1], a[2]], in: a[3] == null ? '' : o.g[a[3]], s: glatt(a[0]) }))).catch(() => null);
function karteAuf(titel, o) { K?.k.weg(); $('k-titel').textContent = titel; $('k-ort').value = ''; $('k-orte').innerHTML = ''; $('kdlg').classList.toggle('sehen', !!o.fest); $('k-such').hidden = $('k-modus').hidden = !!o.nur; const k = Karte($('k-karte'), o); $('kdlg').showModal(); return k }
$('kdlg').addEventListener('close', () => { if ($('kdlg').open) return; K?.k.weg(); K = null });
$('k-schl').onclick = () => $('kdlg').close();
function karteZeigen(id) {
  const s = X.S.stamm[id]?.data; if (!hatKarte(s)) return; const k = karteAuf(s.name, { nur: true }); K = { k };
  k.wahl = s.g || []; k.zu = zuf(s); k.zeige([...k.wahl.flatMap(p => p[0]), ...k.zu]);
  $('k-text').innerHTML = `<b>${esc([sname(s.kundeId), s.ha != null ? nf(s.ha) + ' ha' : ''].filter(Boolean).join(', '))}</b>${s.notiz ? `<br>${esc(s.notiz)}` : ''}`; $('k-foot').innerHTML = hinA(s);
}
const haG = g => Math.round(g.reduce((a, p) => a + Karte.ha(p), 0) * 100) / 100;
function karteWaehlen() {
  const kd = stamm('kunde').find(k => same(k.name, $('x-kunde').value)), d = D, nachbarn = kd ? stamm('schlag').filter(s => s.kundeId == kd.id && s.id != d.id && s.g?.length) : [];
  const k = karteAuf($('x-name').value.trim() || 'Feld wählen', {
    tippen: karteTipp, stand: s => { if (K) { K.stand = s; karteText() } }
  });
  K = { k, modus: 'feld', stand: '', sagt: '', start: JSON.stringify(D.geo.g), arten: new Map() }; k.felder = true; k.wahl = [...D.geo.g]; k.zu = [...D.geo.zu]; k.andere = nachbarn.flatMap(s => s.g); karteText();
  const pkt = [...k.wahl.flatMap(p => p[0]), ...k.zu]; pkt.length ? k.zeige(pkt) : k.zeige(umkreis(), 0);
}
function karteText() {
  const { k, modus, stand, sagt } = K, n = k.wahl.length;
  for (const b of $('k-modus').children) b.setAttribute('aria-pressed', b.dataset.modus == modus);
  const tipp = modus == 'zeichnen' ? (k.punkte.length < 3 ? 'Tippe die Ecken des Feldes der Reihe nach an.' : 'Alle Ecken gesetzt? Dann auf „Fläche fertig“ tippen.') : modus == 'zufahrt' ? k.zu.length ? 'Weitere Zufahrt antippen. Eine gesetzte antippen, um sie zu entfernen.' : 'Tippe auf die Stelle, an der man auf das Feld fährt. Mehrere sind möglich.' :
    stand == 'weit' ? 'Zoome näher heran, dann erscheinen die Feldgrenzen.' : stand == 'laedt' ? 'Feldgrenzen werden geladen.' : stand == 'fehler' ? 'Die Feldgrenzen laden gerade nicht. Versuche es in einer Minute noch einmal oder zeichne selbst.' : n ? 'Weitere Felder antippen oder ein gewähltes wieder abwählen.' : 'Tippe auf das Feld.';
  const art = n == 1 ? K.arten.get(k.wahl[0]) : '';
  $('k-text').innerHTML = `<b>${n ? esc([n > 1 ? n + ' Flächen' : '', nf(haG(k.wahl)) + ' ha', art].filter(Boolean).join(', ')) : 'Noch kein Feld gewählt'}${k.zu.length ? ', ' + (k.zu.length > 1 ? k.zu.length + ' Zufahrten' : '1 Zufahrt') : ''}</b><br>${esc(sagt || tipp)}`;
  $('k-foot').innerHTML = modus == 'zeichnen' ? `<button type="button" class="main" data-k="fertig"${k.punkte.length < 3 ? ' disabled' : ''}>Fläche fertig</button><button type="button" data-k="zurueck"${k.punkte.length ? '' : ' disabled'}>Punkt zurück</button>` : `<button type="button" class="main" data-k="ok">Übernehmen</button>${modus == 'zufahrt' && k.zu.length ? '<button type="button" data-k="ohne">Letzte entfernen</button>' : ''}`;
}
function karteTipp(c) {
  const { k } = K; K.sagt = '';
  if (K.modus == 'zufahrt') { const i = k.zuBei(c); i < 0 ? k.zu.push(c) : k.zu.splice(i, 1) } else if (K.modus == 'zeichnen') k.punkte.push(c);
  else {
    const i = k.wahl.findIndex(p => Karte.drin(p, c)), f = i < 0 && k.nah() && k.feldBei(c);
    if (i >= 0) k.wahl.splice(i, 1); else if (f) { k.wahl.push(f.p); K.arten.set(f.p, f.art) } else if (K.stand == 'da') K.sagt = 'Hier ist keine Feldgrenze hinterlegt. Tippe daneben oder zeichne das Feld selbst.';
  }
  k.male(); karteText();
}
$('k-modus').onclick = e => { const m = e.target.dataset.modus; if (!m) return; K.modus = m; K.sagt = ''; K.k.punkte = []; K.k.male(); karteText() };
$('k-foot').onclick = e => {
  const a = e.target.dataset.k; if (!a) return; const { k } = K; K.sagt = '';
  if (a == 'zurueck') k.punkte.pop(); if (a == 'ohne') k.zu.pop();
  if (a == 'fertig') {
    if (Karte.kreuzt(k.punkte)) K.sagt = 'Die Linien kreuzen sich. Nimm den letzten Punkt zurück und tippe die Ecken der Reihe nach an.';
    else { const p = [k.punkte], m = Karte.mitte([p]); k.wahl = k.wahl.filter(w => !Karte.drin(w, m) && !Karte.drin(p, Karte.mitte([w]))); k.wahl.push(p); k.punkte = []; K.modus = 'feld' } /* a drawn part replaces the whole field below it */
  }
  if (a == 'ok') {
    const neu = JSON.stringify(k.wahl) != K.start; D.geo = { g: k.wahl, zu: k.zu }; if (neu) $('x-ha').value = k.wahl.length ? show(haG(k.wahl)) : ''; $('kdlg').close(); return klein2();
  }
  k.male(); karteText();
};
$('k-ort').oninput = async () => {
  const q = glatt($('k-ort').value), o = q.length > 1 && await ladeOrte(); if (glatt($('k-ort').value) != q) return;
  const l = o ? o.filter(x => x.s.includes(q)).sort((a, b) => (b.s == q) - (a.s == q) || b.s.startsWith(q) - a.s.startsWith(q)).slice(0, 6) : [];
  $('k-orte').innerHTML = l.map(x => `<button type="button" class="item" data-c="${x.c}"><b>${esc(x.name)}</b><span class="r mute">${esc(x.in)}</span></button>`).join('') || (q.length > 1 ? `<p class="mute">${o ? 'Diesen Ort kennt die App nicht. Versuche den Nachbarort.' : 'Die Ortsliste lädt nicht.'}</p>` : '');
};
$('k-orte').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; $('k-orte').innerHTML = ''; $('k-ort').value = ''; $('k-ort').blur(); K.k.hin(b.dataset.c.split(',').map(Number)) };
$('k-ort').onkeydown = e => { if (e.key == 'Enter') { e.preventDefault(); $('k-orte').querySelector('button')?.click() } };
function openCode(code, name) {
  const link = location.href.replace(/[^/]*(#.*)?$/, '') + 'index.html#einladung=' + code, text = `Hallo ${name}, hier ist dein Zugang zum Lohnbuch: ${link}\nEinladungscode: ${code}`;
  open({ kind: 'code', text, code }, `<h2>Zugang für ${esc(name)}</h2><p class="code">${esc(code)}</p><p>Schick den Link an ${esc(name)}. Dort legt sich jeder sein Konto mit eigenem Passwort selbst an. Der Code gilt 14 Tage und nur einmal.</p><label style="margin-top:12px">Nachricht<textarea id="e-text" rows="4" readonly>${esc(text)}</textarea></label>` + foot(false, `<button type="button" class="main" data-teilen>${navigator.share ? 'Teilen' : 'Kopieren'}</button><button type="button" class="del" data-zurueck>Einladung löschen</button>`, ''));
}
$('form').addEventListener('submit', async e => {
  e.preventDefault(); if (D.kind == 'frage') { const { ja } = D; $('dlg').close(); return ja() }
  const v = vals(), { kind, id, art } = D, say = t => { $('d-err').textContent = t; $('d-err').scrollIntoView({ block: 'center' }) };
  try {
    if (kind == 'job') {
      const n = readJob(), k = v['j-kunde'].trim(), ps = psmLies(D.j);
      if (!(n.kundeId && same(k, kname(n)))) { n.kundeId = kundeId(k); n.kunde = k }
      if (!(n.schlagId && n.schlag == D.j.schlag && n.kundeId == D.j.kundeId)) n.schlagId = sfind(n.kundeId, n.schlag);
      /* the place is kept with the record, it must not change when the field is changed or deleted later */
      delete n.psm; if (ps) { const ort = psmOrt(n) || (same(n.schlag, D.j.schlag) && n.kundeId == D.j.kundeId ? D.j.psm?.ort : null); n.psm = { ...ps, ...(ort ? { ort } : {}), ...(n.laeuft && D.j.psm?.plan ? { plan: true } : {}) } }
      saveJob(id, n); if (!n.laeuft) mon = n.datum.slice(0, 7);
      if (D.neu) startLeer();
    }
    if (kind == 'plan') savePlan(v, D);
    if (kind == 'st') {
      const name = v['x-name'].trim(); if (!name) throw Error('Bitte einen Namen eintragen.');
      const sk = art == 'schlag' && v['x-kunde'].trim(), sh = art == 'schlag' ? num(v['x-ha']) : null;
      if (sk === '') throw Error('Bitte einen Kunden wählen.'); if (Number.isNaN(sh)) throw Error('Fläche: bitte eine Zahl eingeben, zum Beispiel 4,5.');
      if (stamm(art).some(r => r.id != id && same(r.name, name) && (!sk || same(sname(r.kundeId), sk)))) throw Error(sk ? 'Diesen Schlag gibt es bei dem Kunden schon.' : art == 'maschine' ? 'Diesen Namen gibt es schon. Häng zum Beispiel den Besitzer an, damit die Fahrer die richtige Maschine wählen.' : 'Diesen Namen gibt es schon.');
      const wart = art == 'maschine' ? readWart({ ...X.S.stamm[id]?.data, id }) : null;
      let gbr = v['x-gbr'] ?? '';
      if (gbr == '?') throw Error('Bitte wählen, wem die Maschine gehört.');
      if (gbr == 'neu') { const g = gbrDaten(v['x-gname'].trim(), v['x-ghoefe'].trim()); gbr = 'gbr-' + uid(); X.setze('stamm', gbr, { art: 'firma', deleted: false, data: g }) }
      if (tab == 'betr') klappe({ kunde: 'kl', schlag: 'sl', maschine: 'ml', arbeit: 'al' }[art], true); /* show what was just saved */
      X.setze('stamm', id, { art, deleted: false, data: art == 'kunde' ? { name, ort: v['x-ort'].trim(), tel: v['x-tel'].trim(), eigen: v['x-eigen'] } : art == 'maschine' ? { ...X.S.stamm[id]?.data, name, typ: v['x-typ'], gbr, ...wart } : art == 'schlag' ? { name, kundeId: kundeId(sk), ha: sh, notiz: v['x-notiz'].trim(), ...D.geo } : { name, fzId: v['x-fz'], geId: v['x-ge'] } });
      if (D.wahl) { if (art == 'kunde') $('s-kunde').value = name; if (art == 'schlag') { $('s-kunde').value = sk; $('s-schlag').value = name; $('s-ha').value = show(sh) } if (art == 'arbeit') pick(id); if (art == 'maschine') v['x-typ'] == 'f' ? fz = id : ge = id; render() }
    }
    if (kind == 'gbr') { X.setze('stamm', id, { art: 'firma', deleted: false, data: gbrDaten(v['x-gname'].trim(), v['x-ghoefe'].trim(), id) }); klappe('gl', true); render() }
    if (kind == 'ein') { const name = v['e-name'].trim(); if (!name) throw Error('Bitte einen Namen eintragen.'); const c = await X.rpc('einladung_anlegen', { p_name: name }); ladeEinl(); return openCode(c, name) }
    if (kind == 'ma') {
      const name = v['p-name'].trim(); if (!name) throw Error('Bitte einen Namen eintragen.');
      await X.rest('mitglieder?user_id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ name, aktiv: v['p-aktiv'] ?? true }) }); X.abgleich();
    }
    if (kind == 'pw') { if (v['w-1'].length < 8) throw Error('Das Passwort braucht mindestens 8 Zeichen.'); if (v['w-1'] != v['w-2']) throw Error('Die beiden Passwörter sind nicht gleich.'); await X.passwort(v['w-1']) }
    $('dlg').close(); toast('Gespeichert');
  } catch (x) { say(x.message) }
});
/* choosing the work fills in its usual machines, but never replaces one that was picked by hand */
$('form').addEventListener('change', e => {
  const [, a] = e.target.id.match(/^([ja])-arbeit$/) || []; if (!a) return;
  const alt = X.S.stamm[D.arb ?? (D.j || D.p)?.arbeitId]?.data || {}, neu = X.S.stamm[e.target.value]?.data || {}; D.arb = e.target.value;
  for (const [feld, k] of [['fz', 'fzId'], ['ge', 'geId']]) { const s = $(a + '-' + feld), w = neu[k] || ''; if ((!s.value || s.value == alt[k]) && [...s.options].some(x => x.value == w)) s.value = w }
});
for (const a of ['input', 'change']) $('form').addEventListener(a, psmForm);
$('form').addEventListener('change', e => { if (e.target.id == 'x-gbr') { $('x-gneu').hidden = e.target.value != 'neu'; if (e.target.value == 'neu') $('x-gname').focus() } if (e.target.className == 'w-art') { const r = e.target.closest('.xr'), m = e.target.value == 'm'; r.querySelector('.w-bei').parentElement.hidden = m; r.querySelector('.w-am').parentElement.hidden = !m } });
$('form').addEventListener('input', e => { if (D?.warn) { D.warn = ''; $('form').querySelector('[type=submit]').textContent = 'Speichern'; $('d-err').textContent = '' } if (/^[ja]-arbeit$/.test(e.target.id)) { const w = X.S.stamm[e.target.value]?.data, a = e.target.id[0]; if (w) { $(a + '-fz').value = live(w.fzId, 'maschine'); $(a + '-ge').value = live(w.geId, 'maschine') } } calc(); schlagFeld('j'); schlagFeld('a') });
$('form').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('close' in d) $('dlg').close(); if ('feldwahl' in d) karteWaehlen();
  if ('psneu' in d) { $('ps-list').insertAdjacentHTML('beforeend', psmRow()); $('ps-list').lastElementChild.querySelector('input').focus() }
  if ('wneu' in d) { $('w-list').insertAdjacentHTML('beforeend', wrow()); $('w-list').lastElementChild.querySelector('input').focus() }
  if ('xneu' in d) $('x-list').insertAdjacentHTML('beforeend', xrow({}, d.xneu)); if ('xweg' in d) { b.closest('.xr').remove(); calc() }
  if ('resume' in d) { if (active()) return $('d-err').textContent = 'Es läuft schon eine andere Arbeit.'; saveJob(D.id, D.prev); $('dlg').close(); tab = 'erf'; render() }
  if ('del' in d && D.kind == 'gbr' && gbrM(D.id).length) return $('d-err').textContent = 'Dieser GbR gehören noch Maschinen. Ordne sie zuerst neu zu, dann kannst du die GbR löschen.';
  if ('del' in d) { const t = { job: 'einsaetze', plan: 'auftraege' }[D.kind] || 'stamm', id = D.id; X.setze(t, id, { deleted: true }); $('dlg').close(); toast('Gelöscht', () => X.setze(t, id, { deleted: false })) }
  if ('teilen' in d) { if (navigator.share) navigator.share({ text: D.text }).catch(() => {}); else copy(D.text) }
  if ('zurueck' in d) { try { await X.rest('einladungen?code=eq.' + D.code, { method: 'DELETE' }); $('dlg').close(); ladeEinl(); toast('Einladung gelöscht') } catch (x) { $('d-err').textContent = x.message } }
});
let tt; function toast(m, undo, was = 'Rückgängig') { clearTimeout(tt); const t = $('toast'); t.textContent = m; t.hidden = false; if (undo) { const b = document.createElement('button'); b.textContent = was; b.onclick = () => { undo(); t.hidden = true }; t.append(b) } tt = setTimeout(() => t.hidden = true, undo ? 9000 : 2600) }

/* ---------- Bedienung ---------- */
const beendet = (j, now) => ({ ...j, laeuft: false, bis: now, pauseMs: (j.pauseMs || 0) + (j.pauseSeit ? now - j.pauseSeit : 0), pauseSeit: null });
function draft() {
  const w = stamm('arbeit').find(x => x.id == sel) || {}, k = $('s-kunde').value.trim(), kd = stamm('kunde').find(x => same(x.name, k));
  return { user_id: X.id, datum: day(), von: null, bis: null, pauseMs: 0, pauseSeit: null, laeuft: false, kundeId: kd?.id || '', kunde: kd?.name || k, arbeitId: w.id || '', arbeit: w.name || '', fzId: fz, fahrzeug: sname(fz), geId: ge, geraet: sname(ge), schlag: $('s-schlag').value.trim(), schlagId: sfind(kd?.id, $('s-schlag').value), flaeche: num($('s-ha').value) || null, extra: xread('s-list'), notiz: '', abgerechnet: '' };
}
/* further machines with a driver: each becomes an order in his app */
const smit = () => [...$('s-list').children].map(r => { const [a, b] = r.querySelectorAll('select'); return { wer: r.querySelector('.xw')?.value, fzId: a.value, geId: b.value, arbeitId: r.querySelector('.xa')?.value } }).filter(e => e.wer);
function startText() { $('b-start').textContent = CHEF && $('s-wer').value ? 'Auftrag senden' : active() ? 'Beenden und neu starten' : 'Arbeit starten' }
function startLeer() { if (CHEF) $('s-wer').value = ''; startText(); for (const i of ['s-kunde', 's-schlag', 's-ha', 's-von']) $(i).value = ''; $('s-list').innerHTML = ''; schlagFeld('s') }
function beginne(j, von = Date.now()) {
  const alt = active(); if (alt) { const { id, ...x } = alt; saveJob(id, beendet(x, von)) }
  setZwi(0); saveJob('e-' + uid(), { ...j, von, datum: day(new Date(von)), laeuft: true }); scrollTo({ top: 0 });
  if (alt?.auftragId) toast('Auftrag bei ' + kname(alt) + ' beendet', () => { const { id, ...x } = job(X.S.einsaetze[alt.id]); saveJob(id, { ...x, weiter: true }) }, 'Noch nicht fertig');
}
function los(id, fahrt) {
  const p = offen().find(p => p.id == id); if (!p || Date.now() - losUm < 1200) return; losUm = Date.now(); /* a double tap must not start the next order too */
  const { kundeId, kunde, arbeitId, fzId, geId } = p, j = { user_id: X.id, bis: null, pauseMs: 0, pauseSeit: null, kundeId, kunde, fzId, fahrzeug: sname(fzId, p.fahrzeug), geId, geraet: sname(geId, p.geraet), notiz: '', abgerechnet: '' };
  beginne(fahrt ? { ...j, arbeitId: '', arbeit: FAHRT, schlag: '', flaeche: null, fahrtZu: id } : { ...j, arbeitId, arbeit: sname(arbeitId, p.arbeit), schlag: p.schlag, schlagId: p.schlagId || '', flaeche: rest(p), extra: p.extra || [], auftragId: id, ...(p.psm ? { psm: { ...p.psm, plan: true, mittel: p.psm.mittel.map(m => ({ ...m, id: crypto.randomUUID() })) } } : {}) }); /* own ids, an order may be continued on another day */
}
if (CHEF) { $('s-wer').onchange = startText; $('s-list').onchange = e => { if (e.target.className == 'xw') e.target.closest('.xr').querySelector('.xa').parentElement.hidden = !e.target.value } }
$('b-start').onclick = () => {
  const say = t => $('s-err').textContent = t; say(''); $('s-ok').textContent = '';
  if (!sel) return say('Bitte zuerst eine Arbeit wählen.');
  if (!$('s-kunde').value.trim()) { $('s-kunde').focus(); return say('Bitte zuerst einen Kunden eintragen.') }
  if (Number.isNaN(num($('s-ha').value))) return say('Fläche: bitte eine Zahl eingeben, zum Beispiel 4,5.');
  const w = CHEF ? $('s-wer').value : '', mit = smit(), alle = [w, ...mit.map(e => e.wer)];
  if (new Set(alle).size < alle.length) return say('Jeder Fahrer kann nur einmal ausgewählt sein.');
  const ohne = mit.find(e => !e.fzId && !e.geId); if (ohne) return say('Bitte für ' + wer(ohne.wer) + ' ein Fahrzeug oder Gerät wählen.');
  let von = Date.now(); const t = $('s-von').value, alt = w ? null : active();
  if (t && !w) { von = new Date(day() + 'T' + t).getTime(); if (von > Date.now()) { const y = new Date(von); y.setDate(y.getDate() - 1); von = y.getTime(); if (Date.now() - von > 12 * 36e5) return say('Der Beginn liegt in der Zukunft.') } }
  if (alt && von < (alt.pauseSeit || alt.von)) return say('Der Beginn liegt vor dem Ende der laufenden Arbeit. Beende sie bitte zuerst.');
  const j = draft(), { arbeitId, arbeit, fzId, fahrzeug, geId, geraet, flaeche, extra } = j, auf = [];
  if (w) auf.push([w, { arbeitId, arbeit, fzId, fahrzeug, geId, geraet, flaeche, extra }]);
  /* the area stays with the first order, otherwise it would count twice */
  for (const e of mit) auf.push([e.wer, { arbeitId: e.arbeitId || arbeitId, arbeit: e.arbeitId ? sname(e.arbeitId) : arbeit, fzId: e.fzId, fahrzeug: sname(e.fzId), geId: e.geId, geraet: sname(e.geId), flaeche: null, extra: [] }]);
  const an = auf.map(([u]) => wer(u)).join(' und '), los = () => {
    if (!j.kundeId) j.kundeId = kundeId(j.kunde);
    for (const [user_id, d] of auf) X.setze('auftraege', 'p-' + uid(), { user_id, deleted: false, data: { datum: day(), zeit: t, kundeId: j.kundeId, kunde: j.kunde, schlag: j.schlag, schlagId: j.schlagId, notiz: '', ...d } });
    if (!w) beginne(j, t ? von : Date.now()); startLeer();
    if (an) { $('s-ok').textContent = 'Auftrag übertragen an ' + an + '. Er steht auch unter Planung, dort kannst du ihn ändern oder löschen.'; if (!alt?.auftragId) toast('Auftrag übertragen an ' + an) }
  };
  if (!an) return los();
  const dw = doppelt([...(w ? [] : [{ id: 0, user_id: X.id, datum: day(), zeit: t, fzId, geId, extra }]), ...auf.map(([user_id, d], i) => ({ ...d, id: i + 1, user_id, datum: day(), zeit: t, kundeId: j.kundeId, kunde: j.kunde }))]);
  /* nothing is saved or started before the answer */
  open({ kind: 'frage', ja: los }, `<h2>Auftrag an ${esc(an)} übertragen?</h2>${auf.map(([u, d]) => `<div class="item"><b>${esc(wer(u))}</b><span></span><span class="mute full">${esc([d.arbeit + ' bei ' + j.kunde, mtxt(d), xnam(d)].filter(Boolean).join(', '))}</span></div>`).join('')}${dw.length ? `<p class="miss" style="margin-top:14px">${esc(dw.join(' '))}</p>` : ''}<p style="margin-top:14px">Der Auftrag erscheint in der Mitarbeiter-App und wird dort mit „Starten“ begonnen.${w ? '' : ' Deine eigene Arbeit startet sofort.'}</p><p class="err" id="d-err" role="alert"></p><div class="foot row"><button class="main" type="submit">Ja, übertragen</button><button type="button" data-close>Abbrechen</button></div>`);
};

$('ctl').onclick = e => {
  const a = e.target.dataset.act, x = active(); if (!a || !x) return; const { id, ...j } = x, now = Date.now();
  if (a == 'edit') openJob(id);
  if (a == 'pause') saveJob(id, j.pauseSeit ? { ...j, pauseMs: (j.pauseMs || 0) + now - j.pauseSeit, pauseSeit: null } : { ...j, pauseSeit: now });
  if (a == 'stop') { saveJob(id, beendet(j, now)); j.fahrtZu ? toast('Fahrzeit gespeichert') : openJob(id, { prev: j }) }
};
const step = n => { mon = day(new Date(+mon.slice(0, 4), +mon.slice(5) - 1 + n, 1)).slice(0, 7); render() };
$('m-prev').onclick = () => step(-1); $('m-next').onclick = () => step(1);
$('b-mcsv').onclick = () => csv(monL().reverse(), 'Lohnbuch ' + mon + (mf ? ' ' + wer(mf) : ''));
$('b-mpdf').onclick = () => pdf((CHEF ? mf ? 'Stunden ' + wer(mf) : 'Stunden aller Mitarbeiter' : 'Stunden ' + X.me.name) + ', ' + monN(), monL().reverse(), CHEF && !mf ? j => wer(j.user_id) : null);
if (CHEF) {
  const tag = n => { const d = new Date(pday + 'T12:00'); d.setDate(d.getDate() + n); pday = day(d); render() };
  $('p-prev').onclick = () => tag(-1); $('p-next').onclick = () => tag(1); $('b-heute').onclick = () => { pday = day(); render() }; $('b-plan').onclick = () => openPlan();
  $('m-ma').onchange = e => { mf = e.target.value; e.target.blur(); render() };
  $('b-ein').onclick = () => X.DEMO ? toast('Einladen geht erst mit Supabase') : open({ kind: 'ein' }, `<h2>Mitarbeiter einladen</h2><div class="two">${f('e-name', 'Vor- und Nachname', '', 'full')}</div>` + foot(false, '', 'Code erstellen'));
  $('c-firma').onchange = e => { X.setze('stamm', 'firma', { art: 'firma', data: { name: e.target.value.trim() } }); toast('Gespeichert') };
  $('b-bild').onclick = () => {
    open({ kind: 'bild' }, `<h2>Titelbild ändern</h2><p class="mute" style="margin-bottom:14px">Das Bild erscheint auch bei allen Mitarbeitern.</p><label>Neues Foto auswählen<input id="i-bild" type="file" accept="image/*"></label><p class="err" id="d-err" role="alert"></p><div class="foot row"><button type="button" data-close>Schließen</button>${bild() ? '<button type="button" id="b-bildweg">Foto entfernen</button>' : ''}</div>`);
    $('i-bild').onchange = async e => {
      const file = e.target.files[0]; if (!file) return; const alt = X.S.stamm.titel, war = bild() && alt.data;
      try { const b = await klein(file); X.setze('stamm', 'titel', { art: 'firma', deleted: false, data: { bild: b } }) } catch { e.target.value = ''; return $('d-err').textContent = 'Dieses Bild lässt sich nicht öffnen. Nimm bitte ein Foto als JPG oder PNG.' }
      $('dlg').close(); toast('Titelbild gespeichert', () => X.setze('stamm', 'titel', war ? { data: war } : { deleted: true }));
    };
    if ($('b-bildweg')) $('b-bildweg').onclick = () => { X.setze('stamm', 'titel', { deleted: true }); $('dlg').close(); toast('Foto entfernt', () => X.setze('stamm', 'titel', { deleted: false })) };
  };
  $('ps-z').onchange = e => { psz = e.target.value; betr() };
  $('mw-z').onchange = e => { mwz = e.target.value; betr() };
  $('i-sich').onchange = async e => { const file = e.target.files[0]; if (file) await zurueckholen(file); e.target.value = '' };
  $('i-start').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const b = JSON.parse(await file.text()); if (b.app != 'lohnbuch' || !Array.isArray(b.stamm)) throw 0; let n = 0;
      for (const r of b.stamm) if (ART[r.art] && /^[\w-]{1,60}$/.test(r.id) && typeof r.data?.name == 'string' && !X.S.stamm[r.id] && !stamm(r.art).some(x => same(x.name, r.data.name))) { X.setze('stamm', r.id, { art: r.art, data: r.data }); n++ }
      toast(n + ' Einträge übernommen');
    } catch { toast('Das ist keine Startdatei für das Lohnbuch') } e.target.value = '';
  };
} else $('nform').addEventListener('submit', e => { e.preventDefault(); const t = $('n-text').value.trim(); $('n-err').textContent = t ? '' : 'Bitte zuerst etwas schreiben.'; if (!t) return; X.setze('notizen', 'n-' + uid(), { user_id: X.id, text: t, erledigt: false }); $('n-text').value = ''; toast('Notiz gespeichert') });
document.addEventListener('click', async e => {
  const b = e.target.closest('button') || e.target.closest('tr[data-job]'); if (!b || $('form').contains(b)) return; const d = b.dataset;
  if (d.klapp) { klappe(d.klapp, !aufgeklappt.includes(d.klapp)); betr() }
  if (d.t) { const fertig = tab == 'abr' && d.t != 'abr' && abrNeu; tab = d.t; wen = null; render(); scrollTo(0, 0); if (tab == 'betr') ladeEinl(); if (fertig) sichFrage() }

  if ('sneu' in d) { $('s-list').insertAdjacentHTML('beforeend', xrow({}, '', CHEF && fahrer())); $('s-list').lastElementChild.querySelector('select').focus() } if ('xweg' in d) b.closest('.xr').remove();
  if ('nach' in d) { if (tab == 'erf' && smit().length) $('s-err').textContent = 'Nachtragen geht für jeden Fahrer einzeln. Entferne bitte die Maschinen mit Fahrer und wähle ihn oben aus.'; else openJob('e-' + uid(), { j: { ...draft(), user_id: CHEF && (tab == 'std' ? mf : $('s-wer').value) || X.id } }) }
  if (d.los) los(d.los); if (d.fahrt) los(d.fahrt, true); if (d.plan) openPlan(d.plan); if (d.zwi) { setZwi(+d.zwi && Date.now()); render() }
  if (d.job) openJob(d.job); if (d.neu) openSt(d.neu, null, 'wahl' in d, d.typ); if (d.st) openSt(X.S.stamm[d.st].art, d.st);
  if (d.mf) { mf = d.mf; render() } if (d.heute) { mf = d.heute; mon = day().slice(0, 7); tab = 'std'; render(); scrollTo(0, 0) }
  if (d.wen) { const k = d.wen; wen = wen == k ? null : k; render(); const b = [...document.querySelectorAll('[data-wen]')].find(x => x.dataset.wen == k); b?.focus({ preventScroll: true }); if (wen && b && (b.getBoundingClientRect().top < 0 || b.getBoundingClientRect().top > innerHeight - 160)) b.scrollIntoView() }
  if (d.karte) karteZeigen(d.karte); if (d.uek) { kundeId(d.uek); toast('Als Kunde übernommen') }
  if (d.erl) { X.setze('notizen', d.erl, { erledigt: true }); toast('Erledigt', () => X.setze('notizen', d.erl, { erledigt: false })) } if (d.ndel) { X.setze('notizen', d.ndel, { deleted: true }); toast('Gelöscht', () => X.setze('notizen', d.ndel, { deleted: false })) }
  if (d.code) openCode(d.code, einl.find(x => x.code == d.code)?.name || '');
  if (d.ma) { const m = X.S.mitglieder[d.ma]; open({ kind: X.DEMO ? 'fest' : 'ma', id: d.ma }, `<h2>${esc(m.name)}</h2><div class="two">${f('p-name', 'Name', m.name, 'full')}${d.ma == X.id ? '' : `<label class="chk full"><input type="checkbox" id="p-aktiv"${m.aktiv ? ' checked' : ''}>Darf die App benutzen</label><p class="mute small full">Ohne Häkchen ist der Zugang gesperrt. Die erfassten Stunden bleiben erhalten.</p>`}</div>` + foot(false, '', X.DEMO ? '' : 'Speichern')) }
  if (d.amon) { amon = d.amon; wen = null; render() }
  if (d.ajahr) { const y = +amon.slice(0, 4) + +d.ajahr + '', x = abrJobs().find(j => j.datum.startsWith(y)); amon = x ? x.datum.slice(0, 7) : y + amon.slice(4); wen = null; render() }
  if ('pdf' in d) pdf('Lohnarbeiten für ' + kname(rechL(wen)[0]) + ', ' + monat(amon), rechL(wen), j => j.arbeit);
  if ('copy' in d) copy(text(rechL(wen))); if ('csv' in d) csv(rechL(wen), 'Lohnarbeit ' + kname(rechL(wen)[0]) + ' ' + amon);
  if ('gneu' in d) openGbr(); if (d.gst) openGbr(d.gst);
  if ('fuell' in d) fuellAuf(); if ('psdatei' in d) psmDatei(); if ('pspdf' in d) psmPdf();
  if ('psauf' in d) { klappe('ps', true); psz = psmJobs().find(j => psmFehlt(j).length)?.datum.slice(0, 4) || ''; tab = 'betr'; render(); $('ps').scrollIntoView({ block: 'center' }) }
  if ('sichern' in d) { b.disabled = true; try { await sichern() } finally { b.disabled = false } }
  if (d.wfertig) { const alt = X.S.stamm[d.wfertig].data, m = { ...alt, id: d.wfertig }, w = alt.wart[+d.wi]; X.setze('stamm', d.wfertig, { data: { ...alt, wart: alt.wart.map((x, i) => i != +d.wi ? x : x.art == 'm' ? { ...x, am: day() } : { ...x, bei: zaehler(m) }) } }); toast(w.was + ' erledigt', () => X.setze('stamm', d.wfertig, { data: { ...X.S.stamm[d.wfertig].data, wart: alt.wart } })) }
  if (wen?.startsWith('gbr:') && ['gcopy', 'gpdf', 'gber', 'gmark', 'gzur'].some(k => k in d)) {
    const id = wen.slice(4), l = gbrL(id), r = gbrR(id), n = x => x + (x > 1 ? ' Nutzungen' : ' Nutzung');
    if ('gcopy' in d) copy(gbrText(id, r)); if ('gpdf' in d) gbrPdf(id, r); if ('gber' in d) gbrBericht(id);
    if ('gmark' in d) { gbrSetze(r, () => day()); toast(n(r.length) + ' mit der GbR abgerechnet', () => gbrSetze(r, () => '')) }
    if ('gzur' in d) { gbrSetze(l, () => ''); toast(n(l.length) + ' wieder offen', () => gbrSetze(l, x => x.ab)) }
  }
  if ('mark' in d) { const offenG = !X.gbrChef ? '' : [...new Set(nutz(openL(wen)).filter(n => !n.ab).map(n => n.name))].join(', '), l = openL(wen).map(j => j.id), set = v => l.forEach(id => X.setze('einsaetze', id, { abgerechnet: v })); set(day()); toast(l.length + (l.length > 1 ? ' Einträge' : ' Eintrag') + ' abgerechnet.' + (offenG ? ' Noch mit der GbR abrechnen: ' + offenG + '.' : ''), () => set(null)) }
  if ('zuruecknehmen' in d) { const l = abrL(wen).map(j => [j.id, j.abgerechnet]), set = f => l.forEach(([id, v]) => X.setze('einsaetze', id, { abgerechnet: f(v) })); set(() => null); toast(l.length + (l.length > 1 ? ' Einträge' : ' Eintrag') + ' wieder offen', () => set(v => v)) }
  if ('sync' in d) { await X.abgleich(); toast(syncText()) }
  if ('pw' in d) X.DEMO ? toast('Im Testbetrieb gibt es kein Passwort') : pwDlg();
  if ('neues' in d) neuesDlg(NEUES);
  if ('ab' in d) { if (X.DEMO) return toast('Im Testbetrieb gibt es keine Anmeldung'); if (X.offen && !b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = X.offen + ' Änderungen gehen verloren. Trotzdem abmelden?'; return } delete b.dataset.sicher; b.textContent = 'Abmelden'; regArt = false; await X.abmelden() }
  if ('reg' in d) { regArt = !regArt; render() }
  if ('verg' in d) { const m = $('l-mail').value.trim(); if (!m) return $('l-err').textContent = 'Bitte zuerst deine E-Mail eingeben.'; try { await X.vergessen(m); $('l-err').textContent = 'Wenn es das Konto gibt, bekommst du eine E-Mail mit einem Link.' } catch (x) { $('l-err').textContent = x.message } }
});
const pwDlg = () => open({ kind: 'pw' }, `<h2>Neues Passwort</h2><div class="two">${f('w-1', 'Neues Passwort (mindestens 8 Zeichen)', '', 'full type="password"')}${f('w-2', 'Noch einmal', '', 'full type="password"')}</div>` + foot());

/* ---------- Ausgabe ---------- */
const pmin = j => Math.round((j.pauseMs || 0) / 6e4);
function text(l) { return ['Lohnarbeiten für ' + kname(l[0]), '', ...l.map(j => `${dDate(j.datum)}  ${[j.arbeit, mtxt(j), j.schlag, j.flaeche != null ? nf(j.flaeche) + ' ha' : ''].filter(Boolean).join(', ')}: ${hm(j.von)} bis ${hm(j.bis)} Uhr${pmin(j) ? ', Pause ' + pmin(j) + ' min' : ''} = ${md(mins(j))} h${j.extra?.length ? ', dazu ' + xtxt(j) : ''}`), '', ...gruppen(l, j => j.arbeit).map(([n, x]) => n + ': ' + dez(sum(x)) + ' Stunden'), 'Summe: ' + dez(sum(l)) + ' Stunden', ...xgr(l).map(([n, m]) => n + ' ohne Fahrer: ' + dez(m) + ' Stunden')].join('\n') }
async function copy(s) { let ok = false; try { await navigator.clipboard.writeText(s); ok = true } catch { const a = document.createElement('textarea'); a.value = s; ($('dlg').open ? $('dlg') : document.body).append(a); a.select(); try { ok = document.execCommand('copy') } catch {} a.remove() } toast(ok ? 'Kopiert' : 'Kopieren wurde vom Browser abgelehnt') }
function lade(inhalt, type, name, art) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([inhalt], { type })); a.download = name.replace(/[^\p{L}\d_ .-]/gu, '').replace(/ +/g, ' ') + '.' + art; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
function csv(l, name) {
  const c = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"' };
  const rows = [['Datum', 'Mitarbeiter', 'Kunde', 'Arbeit', 'Fahrzeug', 'Gerät', 'Schlag', 'Fläche ha', 'Von', 'Bis', 'Pause min', 'Stunden', 'Notiz', 'Abgerechnet am', 'Maschinen ohne Fahrer', 'Stunden ohne Fahrer'], ...l.map(j => [dDate(j.datum), wer(j.user_id), kname(j), j.arbeit, sname(j.fzId, j.fahrzeug), sname(j.geId, j.geraet), j.schlag, show(j.flaeche), hm(j.von), hm(j.bis), pmin(j), dez(mins(j)), j.notiz, j.abgerechnet ? dDate(j.abgerechnet) : '', extra(j).map(e => e.name).join(', '), j.extra?.length ? dez(extra(j).reduce((a, e) => a + e.min, 0)) : ''])];
  lade('\ufeff' + rows.map(r => r.map(c).join(';')).join('\r\n'), 'text/csv', name, 'csv');
}
/* Writes the PDF itself, no library and no print dialog. Helvetica is built into every PDF reader, W holds its widths for the characters 32 to 126 */
const W = [[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
  [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]];
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };
/* letters outside the PDF character set lose their accent, anything else becomes a question mark */
const lat = s => [...String(s ?? '').normalize('NFC').replace(/\s/g, ' ')].map(c => WIN[c] || (c >= ' ' && c <= '~') || (c >= '\xa0' && c <= '\xff') ? c : ({ ł: 'l', Ł: 'L', đ: 'd', ı: 'i' })[c] || c.normalize('NFD').replace(/[^ -~]/g, '') || '?').join('');
const breite = (s, g, f = 0) => [...s].reduce((a, c) => a + (W[f][c.normalize('NFD').charCodeAt(0) - 32] || (c == 'ß' ? 611 : 556)), 0) * g / 1000;
function umbruch(s, b, g, f) {
  const out = []; let z = '';
  for (let w of lat(s).split(' ').filter(Boolean)) {
    if (z && breite(z + ' ' + w, g, f) <= b) { z += ' ' + w; continue }
    if (z) out.push(z);
    while (breite(w, g, f) > b && w.length > 1) { let n = w.length - 1; while (n > 1 && breite(w.slice(0, n), g, f) > b) n--; out.push(w.slice(0, n)); w = w.slice(n) }
    z = w;
  }
  return z || !out.length ? [...out, z] : out;
}
document.addEventListener('change', e => { if (e.target.id == 'gbr-z') { gz = e.target.value; render(); $('gbr-z')?.focus({ preventScroll: true }) } });
/* eigen: own columns for rows that carry their minutes in .min (machines of a partnership) */
function pdf(titel, l, nach, eigen, statt) { /* statt: closing text instead of the hours */
  const sum = x => eigen ? minS(x) : x.reduce((a, j) => a + mins(j), 0);
  const kunde = tab == 'abr', PW = kunde ? 595 : 842, PH = kunde ? 842 : 595, R = 40, B = PW - 2 * R, G = 9, seiten = [];
  let s, y;
  const txt = (t, x, yy, g = G, f = 0, rechts = false) => { t = lat(t); s.push(`BT /F${f + 1} ${g} Tf ${(rechts ? x - breite(t, g, f) : x).toFixed(2)} ${yy.toFixed(2)} Td <${[...t].map(c => (WIN[c] || c.charCodeAt(0)).toString(16).padStart(2, '0')).join('')}> Tj ET`) };
  const strich = (x1, x2, yy, w = .5, grau = .65) => s.push(`${w} w ${grau} G ${x1.toFixed(2)} ${yy.toFixed(2)} m ${x2.toFixed(2)} ${yy.toFixed(2)} l S`);
  const sp = eigen || [['Datum', 54, j => dDate(j.datum)], ...(kunde ? [] : [['Kunde', 0, kname], ...(CHEF && !mf ? [['Mitarbeiter', 0, j => wer(j.user_id)]] : [])]), ['Arbeit', 0, j => j.arbeit], ['Maschine', 0, mtxt], ['Schlag', 0, j => j.schlag], ['ha', 46, j => j.flaeche != null ? nf(j.flaeche) : '', 1], ['Zeit', 72, j => hm(j.von) + ' bis ' + hm(j.bis)], ['Pause', 40, j => pmin(j) ? pmin(j) + ' min' : '', 1], ['Stunden', 46, j => dez(mins(j)), 1]];
  const frei = (B - sp.reduce((a, c) => a + c[1], 0)) / sp.filter(c => !c[1]).length; let x = R;
  for (const c of sp) { c[1] ||= frei; c.x = x; x += c[1] } /* right-aligned columns end 10 before the next one starts */
  const zelle = (c, t, yy, f) => c[3] ? txt(t, c == sp.at(-1) ? c.x + c[1] : c.x + c[1] - 10, yy, G, f, true) : txt(t, c.x, yy, G, f);
  const kopf = () => { for (const c of sp) zelle(c, c[0], y, 1); strich(R, PW - R, y - 5, 1, .2); y -= 18 };
  const neu = () => { seiten.push(s = []); y = PH - R - 10 };
  neu();
  if (firma()) { txt(firma(), R, y, 11); y -= 24 }
  for (const z of umbruch(titel, B, 17, 1)) { txt(z, R, y, 17, 1); y -= 21 }
  y -= 9; kopf();
  const xs = kunde && !eigen ? xgr(l) : []; /* the lists of hours are for the wages, so machines without driver only go to the customer */
  for (const j of kunde && !eigen ? l.flatMap(j => [j, ...extra(j).map(e => ({ datum: j.datum, x: { Datum: dDate(j.datum), Arbeit: 'Maschine ohne Fahrer', Maschine: e.name, Stunden: dez(e.min) } }))]) : l) {
    const z = sp.map(c => umbruch(j.x ? j.x[c[0]] : c[2](j), c[1] - (c == sp.at(-1) ? 0 : 8), G, 0)), h = Math.max(...z.map(a => a.length)) * 11;
    if (y - h < R + 14) { neu(); kopf() }
    z.forEach((a, i) => a.forEach((t, n) => zelle(sp[i], t, y - n * 11, 0)));
    y -= h; strich(R, PW - R, y + 4); y -= 9;
  }
  const su = nach ? gruppen(l, nach).map(([n, x]) => [n, dez(sum(x))]) : [], li = PW - R - 250;
  y -= 10;
  if (statt) for (const t of umbruch(statt, B, G, 0)) { if (y < R) neu(); txt(t, R, y); y -= 12 } else {
  for (const [n, h] of su) { const a = umbruch(n, 180, 11, 0); if (y - a.length * 14 < R + 34) neu(); txt(h, PW - R, y, 11, 0, true); for (const t of a) { txt(t, li, y, 11); y -= 14 } y -= 2 }
  if (y < R + 34) neu();
  strich(li, PW - R, y + 6, 1.2, 0); y -= 8; txt(xs.length ? 'Summe mit Fahrer' : 'Summe Stunden', li, y, 12, 1); txt(dez(sum(l)), PW - R, y, 12, 1, true); y -= 20;
  for (const [n, m] of xs) { const a = umbruch(n + ' ohne Fahrer', 180, 11, 1); if (y - a.length * 14 < R) neu(); txt(dez(m), PW - R, y, 11, 1, true); for (const t of a) { txt(t, li, y, 11, 1); y -= 14 } y -= 2 }
  }
  seiten.forEach((q, i) => { s = q; txt(`Seite ${i + 1} von ${seiten.length}`, PW - R, 24, 8, 0, true) });
  const o = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${seiten.length} /Kids [${seiten.map((_, i) => 5 + 2 * i + ' 0 R').join(' ')}] >>`, ...['Helvetica', 'Helvetica-Bold'].map(n => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`)];
  seiten.forEach((q, i) => { const t = q.join('\n'); o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`, `<< /Length ${t.length} >>\nstream\n${t}\nendstream`) });
  /* everything is plain ASCII, so string length equals bytes */
  let d = '%PDF-1.4\n'; const pos = o.map((t, i) => { const p = d.length; d += `${i + 1} 0 obj\n${t}\nendobj\n`; return p }), xr = d.length;
  d += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`;
  lade(d, 'application/pdf', titel, 'pdf'); toast('PDF wird heruntergeladen');
}

/* ---------- Start ---------- */
let koepfe = 0;
X.beiAenderung(() => { render(); const n = team().length; if (n != koepfe) { koepfe = n; if (X.me) ladeEinl() } }); /* someone joined: the open invitation is gone */
render(); setInterval(tick, 1000); setInterval(neuesZeigen, 1000);
(async () => {
  let neuPw = false; try { neuPw = await X.ausLink() } catch (x) { toast(x.message) }
  await X.laden(); if (neuPw && X.me) pwDlg(); if (X.me) ladeEinl();
})();
/* A new version (new number in sw.js) takes over by itself: reload once, but never while a dialog is open or something is typed in */
if ('serviceWorker' in navigator && isSecureContext) {
  const sw = navigator.serviceWorker; let war = !!sw.controller, neu = false;
  const frisch = () => { if (neu && !document.querySelector('dialog[open]') && !$('s-list')?.children.length && !$('s-wer')?.value && ![...document.querySelectorAll('#app input:not([type=file]):not(#c-firma):not(#s-arbeit):not(#s-fz):not(#s-ge),#app textarea,#login input')].some(i => i.offsetParent && i.value)) { neu = false; location.reload() } };
  sw.addEventListener('controllerchange', () => { if (war) { neu = true; frisch() } war = true });
  sw.register('sw.js').then(r => {
    const schau = () => { if (!document.hidden) r.update().catch(() => {}) };
    document.addEventListener('visibilitychange', schau); setInterval(schau, 10 * 60000); setInterval(frisch, 3000);
  }).catch(() => {});
}
navigator.storage?.persist?.();
}
