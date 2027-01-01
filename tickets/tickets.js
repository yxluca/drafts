// The ticket portal (/tickets/), for admins and bug testers. The database enforces who may read or change tickets.
let people = {}, tickets = [], status = 'open', query = '', sevFilter = '', mine = false, drawn = '';

const person = id => people[id] || { handle: 'unknown', display_name: 'Unknown' };
const label = (list, v) => (list.find(x => x[0] === v) || [v, v])[1];
const pill = (kind, v) => el('span', 'tp-pill ' + kind + '-' + v, label(kind === 'st' ? TK_STATUS : TK_SEV, v));
const face = id => { const a = avatar(person(id)); a.onclick = null; return a; };
const when = t => { const a = ago(t); return a === 'now' ? 'just now' : /\d[mhd]$/.test(a) ? a + ' ago' : a; };
const btn = (text, cls, fn) => { const b = el('button', 'tp-btn ' + (cls || ''), text); b.type = 'button'; if (fn) b.onclick = fn; return b; };
const go = h => { Route.hash = h ? '#/' + h : ''; };
const field = (text, control) => { const l = el('label', 'tp-field'); l.append(el('span', null, text), control); return l; };
const select = (options, value) => { const s = el('select', 'tp-in'); options.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; o.selected = v === value; s.appendChild(o); }); return s; };
const blank = (title, text) => { const d = el('div', 'tp-blank'); d.append(el('b', null, title), el('span', null, text)); return d; };

async function fetchAll() {
  const [p, t] = await Promise.all([sb.from('profiles').select('*'), sb.from('tickets').select('*').order('id', { ascending: false })]);
  if (p.error || t.error) { toast('Couldn’t load tickets. Check your connection.', 'err'); return false; }
  people = Object.fromEntries(p.data.map(u => [u.id, u])); tickets = t.data; return true;
}

function listView(main) {
  const head = el('div', 'tp-head'), h = el('div'); h.append(el('h1', null, 'Tickets'), el('p', null, 'Bugs and problems with Drafts, tracked in one place.'));
  head.append(h, btn('New ticket', 'primary', () => go('new')));
  const tabs = el('div', 'tp-tabs'), tools = el('div', 'tp-tools'), list = el('div', 'tp-list');
  const q = el('input', 'tp-in'); q.type = 'search'; q.placeholder = 'Search by title, text or number'; q.value = query; q.setAttribute('aria-label', 'Search tickets');
  const sev = select([['', 'Any severity'], ...TK_SEV], sevFilter); sev.setAttribute('aria-label', 'Severity');
  const own = btn('Assigned to me', 'toggle' + (mine ? ' on' : ''), () => { mine = !mine; own.classList.toggle('on', mine); draw(); });
  tools.append(q, sev); if (me.is_admin) tools.appendChild(own);
  function draw() {
    tabs.textContent = ''; list.textContent = '';
    [...TK_STATUS, ['all', 'All']].forEach(([k, l]) => {
      const b = el('button', k === status ? 'on' : ''); b.type = 'button'; b.append(el('span', null, l), el('i', null, String(k === 'all' ? tickets.length : tickets.filter(t => t.status === k).length)));
      b.onclick = () => { status = k; draw(); if (!calm()) [...list.children].forEach((r, i) => r.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.34,1.4,.64,1)', fill: 'backwards' })); }; tabs.appendChild(b);
    });
    const s = query.trim().toLowerCase();
    const shown = tickets.filter(t => (status === 'all' || t.status === status) && (!sevFilter || t.severity === sevFilter) && (!mine || t.assignee === me.id) && (!s || (tkId(t.id) + ' ' + t.title + ' ' + (t.body || '')).toLowerCase().includes(s)));
    if (!shown.length) return list.appendChild(blank(tickets.length ? 'Nothing here' : 'No tickets yet', tickets.length ? 'No ticket matches these filters.' : 'Found a bug? Create the first one.'));
    shown.forEach(t => {
      const row = el('a', 'tp-row'); row.href = '#/' + t.id;
      const main_ = el('div', 'tp-row-main'); main_.append(el('b', null, t.title), el('small', null, tkId(t.id) + ' · opened ' + when(t.created_at) + ' by @' + person(t.reporter).handle));
      const who = el('div', 'tp-row-who'); if (t.assignee) { who.title = 'Assigned to @' + person(t.assignee).handle; who.appendChild(face(t.assignee)); }
      row.append(main_, pill('sv', t.severity), pill('st', t.status), who); list.appendChild(row);
    });
  }
  q.oninput = () => { query = q.value; draw(); }; sev.onchange = () => { sevFilter = sev.value; draw(); };
  main.append(head, tabs, tools, list); draw();
}

function newView(main) {
  const back = el('a', 'tp-back', '← All tickets'); back.href = '#/';
  const form = el('form', 'tp-card tp-form');
  const title = el('input', 'tp-in'); title.maxLength = 120; title.placeholder = 'Short summary of the problem';
  const sev = select(TK_SEV, 'medium');
  const body = el('textarea', 'tp-in'); body.rows = 8; body.placeholder = 'What happened, what you expected, and how to make it happen again';
  const file = el('input', 'tp-in'); file.type = 'file'; file.accept = 'image/*';
  const err = el('p', 'tp-err'), send = el('button', 'tp-btn primary', 'Create ticket'); send.type = 'submit';
  form.append(field('Title', title), field('Severity', sev), field('Details', body), field('Screenshot (optional)', file), err, send);
  form.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    if (title.value.trim().length < 3) { err.textContent = 'Add a title of at least 3 characters.'; return title.focus(); }
    send.disabled = true;
    let img = null; if (file.files[0]) { img = await upl(file.files[0]); if (!img) { send.disabled = false; return; } }
    const { data, error } = await sb.from('tickets').insert({ title: title.value.trim(), body: body.value.trim(), severity: sev.value, reporter: me.id, image_url: img }).select().single();
    if (error) { err.textContent = error.message; send.disabled = false; return; }
    toast('Ticket ' + tkId(data.id) + ' created'); await fetchAll(); go(String(data.id));
  };
  main.append(back, el('h1', null, 'New ticket'), form); title.focus();
}

function ticketView(main, id) {
  const t = tickets.find(x => String(x.id) === id);
  const back = el('a', 'tp-back', '← All tickets'); back.href = '#/';
  if (!t) return main.append(back, blank('Ticket not found', 'It may have been deleted.'));
  const head = el('div', 'tp-title'), h1 = el('h1', null, t.title); h1.appendChild(el('span', null, ' ' + tkId(t.id)));
  head.append(h1, pill('st', t.status));
  const cols = el('div', 'tp-cols'), thread = el('div', 'tp-thread'), side = el('aside', 'tp-card tp-side');
  const message = (uid, at, text, extra) => {
    const m = el('article', 'tp-msg'), box = el('div', 'tp-card'), h = el('header');
    h.append(el('b', null, person(uid).display_name), el('small', null, '@' + person(uid).handle + ' · ' + when(at))); box.append(h, el('p', null, text)); if (extra) box.appendChild(extra);
    m.append(face(uid), box); return m;
  };
  let shot = null;
  if (t.image_url) { shot = el('a', 'tp-shot'); shot.href = t.image_url; shot.target = '_blank'; shot.rel = 'noopener'; const i = el('img'); i.src = t.image_url; i.alt = 'Screenshot'; shot.appendChild(i); }
  const replies = el('div', 'tp-replies'), reply = el('form', 'tp-card tp-form'), ta = el('textarea', 'tp-in'), send = el('button', 'tp-btn primary', 'Reply');
  ta.rows = 4; ta.placeholder = 'Write a reply'; ta.setAttribute('aria-label', 'Reply'); send.type = 'submit'; reply.append(ta, send);
  thread.append(message(t.reporter, t.created_at, t.body || 'No details given.', shot), replies, reply);
  async function drawReplies() {
    const { data, error } = await sb.from('ticket_comments').select('*').eq('ticket_id', t.id).order('id');
    if (error) return toast('Couldn’t load the replies.', 'err');
    const had = replies.childElementCount, first = !replies.dataset.drawn; replies.dataset.drawn = 1;
    replies.replaceChildren(...data.map((c, i) => { const m = message(c.user_id, c.created_at, c.body); if (first ? !document.body.classList.contains('intro') : i >= had) m.classList.add('fresh'); return m; }));
  }
  reply.onsubmit = async e => {
    e.preventDefault(); const v = ta.value.trim(); if (!v) return;
    send.disabled = true; const { error } = await sb.from('ticket_comments').insert({ ticket_id: t.id, body: v, user_id: me.id }); send.disabled = false;
    if (error) return toast(error.message, 'err'); ta.value = ''; drawReplies();
  };
  const update = async (patch, done) => {
    const { data, error } = await sb.from('tickets').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', t.id).select();
    if (error || !data.length) toast(error ? error.message : 'Not saved: you may not have permission.', 'err'); else { Object.assign(t, data[0]); toast(done); }
    render(true); $('tpMain').querySelector('.tp-title .tp-pill')?.classList.add('bump');
  };
  const fact = (k, v) => { const d = el('div', 'tp-fact'); d.append(el('span', null, k), typeof v === 'string' ? el('b', null, v) : v); side.appendChild(d); };
  if (me.is_admin) {
    const st = select(TK_STATUS, t.status); st.onchange = () => update({ status: st.value }, 'Marked ' + label(TK_STATUS, st.value).toLowerCase());
    const as = select([['', 'Nobody'], ...Object.values(people).filter(u => u.is_admin).map(u => [u.id, '@' + u.handle])], t.assignee || '');
    as.onchange = () => update({ assignee: as.value || null }, as.value ? 'Assigned to @' + person(as.value).handle : 'Unassigned');
    side.append(field('Status', st), field('Assigned to', as));
  } else fact('Assigned to', t.assignee ? '@' + person(t.assignee).handle : 'Nobody');
  fact('Severity', pill('sv', t.severity)); fact('Reported by', '@' + person(t.reporter).handle);
  fact('Opened', new Date(t.created_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }));
  if (me.is_admin) side.appendChild(btn('Delete ticket', 'danger', () => mkModal('Delete ticket ' + tkId(t.id) + '?', el('p', 'int-sub', 'Its replies are removed too.'), [['Cancel', 'btn-outline', c => c()], ['Delete', 'btn-danger', async (c, bt) => {
    bt.disabled = true; const { error } = await sb.from('tickets').delete().eq('id', t.id); if (error) { bt.disabled = false; return toast(error.message, 'err'); }
    c(); toast('Ticket deleted'); await fetchAll(); go('');
  }]])));
  cols.append(thread, side); main.append(back, head, cols); drawReplies();
  main.refreshReplies = drawReplies;
}

function render(force) {
  const main = $('tpMain'), id = Route.hash.replace(/^#\/?/, '').split('/')[0];
  if (!force && id === drawn && main.children.length) return;
  if (id !== drawn || !main.children.length) intro();
  drawn = id; main.replaceChildren(); main.refreshReplies = null; window.scrollTo(0, 0);
  document.title = (id === 'new' ? 'New ticket' : id ? tkId(+id) : 'Tickets') + ' · Drafts';
  (id === 'new' ? newView : id ? m => ticketView(m, id) : listView)(main);
}

(async () => {
  const allowed = u => !!(u.is_admin || u.is_bug_tester), denied = 'Tickets are for Drafts admins and bug testers.';
  if (!(await enter(allowed, denied))) return;
  const { data: site } = await sb.from('site_state').select('*').eq('id', 1).maybeSingle();
  if (site && site.maintenance && !me.is_admin) return gate('Under maintenance', 'Drafts is being worked on. Try again later.');
  if (!(await fetchAll())) return gate('Couldn’t load tickets', 'Check your connection and reload this page.');
  $('tpAdmin').classList.toggle('hide', !me.is_admin);
  { const a = avatar(me); a.onclick = null; a.title = '@' + me.handle; $('tpMe').appendChild(a); }
  document.body.classList.add('ready', 'boot'); setTimeout(() => document.body.classList.remove('boot'), 1500);
  addEventListener('hashchange', () => render()); render(true);
  watchAccess(allowed, denied);
  // live updates, without wiping anything being typed
  const changed = async () => { if (!(await fetchAll())) return; const typing = [...document.querySelectorAll('#tpMain textarea, #tpMain input[type=search]')].some(x => x.value); if (drawn !== 'new' && !typing) render(true); else if ($('tpMain').refreshReplies) $('tpMain').refreshReplies(); };
  sb.channel('tickets-live').on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_comments' }, () => { const f = $('tpMain').refreshReplies; if (f) f(); }).subscribe();
})();
