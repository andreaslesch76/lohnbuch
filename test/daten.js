/* Anmeldung, Speicher auf dem Gerät und Abgleich mit Supabase.
   Jede Änderung liegt zuerst auf dem Gerät und wird übertragen, sobald Netz da ist. */
window.Daten = (() => {
  const APP = document.body.dataset.app, C = window.LOHNBUCH || {};
  const url = (C.url || '').replace(/\/+$/, ''), key = C.key || '', DEMO = !(url && key);
  const SK = 'lohnbuch-sitzung-' + APP, HOF = document.body.dataset.hof || '', DK = 'lohnbuch-testbetrieb' + HOF;
  /* Test version only: a second farm (body data-hof) with its own data. Both share the partnerships and their machines, the first farm manages them */
  const DK2 = 'lohnbuch-testbetrieb' + (HOF ? '' : '2'); let fremd = null, gemein = {};
  const leer = () => ({ S: { einsaetze: {}, stamm: {}, notizen: {}, auftraege: {}, mitglieder: {} }, dirty: {}, mark: {}, me: null });
  let D = leer(), sitzung = null, zustand = 'start', abgelehnt = 0, busy = false, nochmal = false, timer, melden = () => {};
  try { sitzung = JSON.parse(localStorage.getItem(SK) || 'null') } catch {}
  const fehler = (m, x) => Object.assign(new Error(m), x);

  /* ---------- Gerät: IndexedDB, weil localStorage für mehrere Jahre zu klein ist ---------- */
  const auf = () => new Promise((ok, no) => {
    const r = indexedDB.open('lohnbuch', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  let idb;
  const kv = async (mode, fn) => {
    idb ||= auf();
    const t = (await idb).transaction('kv', mode), r = fn(t.objectStore('kv'));
    return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error) });
  };
  const platz = uid => APP + ':' + uid;
  const behalten = () => {
    if (DEMO) { try { localStorage.setItem(DK, JSON.stringify({ ...D.S, stamm: Object.fromEntries(Object.entries(D.S.stamm).filter(([id]) => !gemein[id])) })) } catch {} return }
    if (sitzung) kv('readwrite', s => s.put(D, platz(sitzung.id))).catch(() => { zustand = 'speicher'; melden() });
  };

  /* ---------- Supabase ---------- */
  const DE = { 'Invalid login credentials': 'E-Mail oder Passwort stimmt nicht.', 'Email not confirmed': 'Die E-Mail-Adresse ist noch nicht bestätigt.', 'User already registered': 'Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.' };
  async function ruf(path, opt) {
    let r;
    try { r = await fetch(url + path, opt) } catch { throw fehler('Keine Verbindung zum Server.', { netz: true }) }
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null } catch {}
    if (!r.ok) {
      const m = j?.error_description || j?.msg || j?.message || 'Fehler ' + r.status;
      throw fehler(DE[m] || (/at least|weak/i.test(m) ? 'Das Passwort ist zu kurz oder zu einfach.' : /only request this after/i.test(m) ? 'Gerade wurde schon eine E-Mail verschickt. Bitte sieh in dein Postfach oder warte eine Minute.' : /rate limit/i.test(m) ? 'Zu viele Versuche. Bitte später noch einmal.' : m), { status: r.status });
    }
    return j;
  }
  const auth = (path, body, extra = {}, method = 'POST') => ruf('/auth/v1/' + path, { method, headers: { apikey: key, 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body) });
  function nimm(j) {
    sitzung = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, id: j.user.id, email: j.user.email };
    try { localStorage.setItem(SK, JSON.stringify(sitzung)) } catch {}
  }
  const vergiss = () => { sitzung = null; try { localStorage.removeItem(SK) } catch {} };
  async function token(neu) {
    if (!sitzung) throw fehler('Bitte anmelden.', { auth: true });
    if (neu || Date.now() > sitzung.exp - 60000) {
      try { nimm(await auth('token?grant_type=refresh_token', { refresh_token: sitzung.refresh })) }
      catch (e) { if (e.status >= 400 && e.status < 500 && e.status != 429) { vergiss(); throw fehler('Die Anmeldung ist abgelaufen. Bitte neu anmelden.', { auth: true }) } throw e }
    }
    return sitzung.access;
  }
  async function rest(path, opt = {}, erneut = true) {
    const t = await token();
    try { return await ruf('/rest/v1/' + path, { ...opt, headers: { apikey: key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...opt.headers } }) }
    catch (e) { if (e.status == 401 && erneut) { await token(true); return rest(path, opt, false) } throw e }
  }
  const rpc = (name, body) => rest('rpc/' + name, { method: 'POST', body: JSON.stringify(body) });

  /* ---------- Abgleich ---------- */
  const COLS = { stamm: ['id', 'art', 'data', 'deleted', 'ts'], einsaetze: ['id', 'user_id', 'data', 'abgerechnet', 'deleted', 'ts'], notizen: ['id', 'user_id', 'text', 'erledigt', 'deleted', 'ts'], auftraege: ['id', 'user_id', 'data', 'deleted', 'ts'] };
  async function sende(t, ids) {
    const rows = ids.map(id => Object.fromEntries(COLS[t].map(c => [c, D.S[t][id][c] ?? (c == 'deleted' || c == 'erledigt' ? false : null)])));
    let da;
    try { da = await rest(t + '?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(rows) }) }
    catch (e) {
      if (e.auth || !(e.status >= 400 && e.status < 500) || e.status == 429 || e.status == 401) throw e;
      if (ids.length > 1) { for (const id of ids) await sende(t, [id]); return }
      abgelehnt++; return; /* one bad row must not block the others */
    }
    /* what the server returns is the truth: it may have kept a newer or already billed version */
    for (const r of da || []) { const war = rows.find(x => x.id == r.id); if (D.S[t][r.id].ts === war.ts) { D.S[t][r.id] = r; delete D.dirty[t + '/' + r.id] } }
  }
  async function hole(t) {
    const von = D.mark[t], q = t + '?select=*&order=updated_at,id' + (von ? '&updated_at=gte.' + encodeURIComponent(new Date(Date.parse(von) - 120000).toISOString()) : '');
    for (let off = 0; ; off += 1000) {
      const rows = await rest(q + '&limit=1000&offset=' + off);
      for (const r of rows) {
        const k = t + '/' + r.id, l = D.S[t][r.id];
        if (D.dirty[k] && l && l.ts > r.ts) continue;
        D.S[t][r.id] = r; delete D.dirty[k];
        if (!D.mark[t] || Date.parse(r.updated_at) > Date.parse(D.mark[t])) D.mark[t] = r.updated_at;
      }
      if (rows.length < 1000) return;
    }
  }
  async function mitglied() {
    const m = await rest('mitglieder?select=*');
    D.S.mitglieder = Object.fromEntries(m.map(x => [x.user_id, x]));
    D.me = D.S.mitglieder[sitzung.id] || null;
  }
  async function abgleich() {
    if (DEMO || !sitzung) return;
    if (busy) { nochmal = true; return }
    busy = true; nochmal = false; clearTimeout(timer); abgelehnt = 0;
    const wer = sitzung.id;
    try {
      await mitglied();
      if (D.me?.aktiv) {
        for (const t in COLS) { const ids = Object.keys(D.dirty).filter(k => k.startsWith(t + '/')).map(k => k.slice(t.length + 1)); for (let i = 0; i < ids.length; i += 100) await sende(t, ids.slice(i, i + 100)) }
        for (const t in COLS) await hole(t);
      }
      zustand = abgelehnt ? 'abgelehnt' : 'ok';
    } catch (e) { zustand = e.auth ? 'anmelden' : 'netz' }
    busy = false;
    if (sitzung?.id == wer) behalten();
    melden();
    timer = setTimeout(abgleich, nochmal ? 300 : zustand == 'netz' ? 20000 : 60000);
  }
  const bald = () => { if (busy) nochmal = true; else { clearTimeout(timer); timer = setTimeout(abgleich, 400) } };
  addEventListener('online', bald);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && zustand != 'start') bald() });

  function setzeFremd(id, gbrAb) {
    try { const s = JSON.parse(localStorage.getItem(DK2)), r = s.einsaetze[id]; r.data.gbrAb = gbrAb; r.ts = Math.max(Date.now(), (r.ts || 0) + 1); localStorage.setItem(DK2, JSON.stringify(s)); fremd = s; melden() } catch {}
  }
  function setze(t, id, felder) {
    if (t == 'stamm' && gemein[id]) return;
    const alt = D.S[t][id];
    D.S[t][id] = { deleted: false, ...alt, ...felder, id, ts: Math.max(Date.now(), (alt?.ts || 0) + 1) };
    if (!DEMO) D.dirty[t + '/' + id] = 1;
    behalten(); melden(); bald();
  }

  async function laden() {
    if (DEMO) {
      const lies = () => {
        try { Object.assign(D.S, JSON.parse(localStorage.getItem(DK) || '{}')) } catch {}
        try { fremd = JSON.parse(localStorage.getItem(DK2)) } catch { fremd = null }
        if (HOF) { gemein = Object.fromEntries(Object.entries(fremd?.stamm || {}).filter(([id, r]) => id.startsWith('gbr-') || r.data?.gbr?.startsWith?.('gbr-'))); D.S.stamm = { ...D.S.stamm, ...gemein } }
      };
      lies();
      D.S.mitglieder = { 'test-chef': { user_id: 'test-chef', name: 'Test Chef', rolle: 'chef', aktiv: true }, 'test-ma': { user_id: 'test-ma', name: 'Test Mitarbeiter', rolle: 'ma', aktiv: true }, ...D.S.mitglieder };
      sitzung = { id: 'test-' + APP, email: 'Testbetrieb' }; D.me = D.S.mitglieder[sitzung.id]; zustand = 'test';
      addEventListener('storage', e => { if (e.key == DK || e.key == DK2) { lies(); melden() } });
      return melden();
    }
    if (!sitzung) { zustand = 'anmelden'; return melden() }
    D = leer();
    try { D = { ...D, ...(await kv('readonly', s => s.get(platz(sitzung.id)))) } } catch {}
    for (const t in COLS) D.S[t] ||= {}; /* stored by an older version */
    if (D.me) melden();
    await abgleich();
  }

  return {
    DEMO, HOF, gbrChef: !HOF, gemein: id => !!gemein[id], get fremd() { return fremd }, setzeFremd, laden, setze, abgleich, rpc, rest,
    get S() { return D.S }, get me() { return D.me }, get id() { return sitzung?.id }, get email() { return sitzung?.email || '' },
    get zustand() { return zustand }, get offen() { return Object.keys(D.dirty).length },
    beiAenderung(f) { melden = f },
    async anmelden(email, pw) { nimm(await auth('token?grant_type=password', { email: email.trim(), password: pw })); await laden() },
    async registrieren(email, pw) {
      const j = await auth('signup', { email: email.trim(), password: pw });
      if (!j.access_token) throw fehler('Konto angelegt. Bitte bestätige die E-Mail, die du bekommen hast, und melde dich dann hier an.', { bestaetigen: true });
      nimm(j);
    },
    async abmelden() { const id = sitzung?.id; clearTimeout(timer); vergiss(); D = leer(); zustand = 'anmelden'; if (id) await kv('readwrite', s => s.delete(platz(id))).catch(() => {}); melden() },
    async passwort(pw) { await auth('user', { password: pw }, { Authorization: 'Bearer ' + await token() }, 'PUT') },
    vergessen: email => auth('recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email: email.trim() }),
    /* return from the password mail: #access_token=...&type=recovery */
    async ausLink() {
      const h = new URLSearchParams(location.hash.slice(1)), at = h.get('access_token');
      if (DEMO || h.get('type') != 'recovery' || !at) return false;
      history.replaceState(null, '', location.pathname);
      const user = await ruf('/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + at } });
      nimm({ access_token: at, refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in'), user });
      return true;
    }
  };
})();
