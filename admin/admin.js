// The Admin site (/admin/). Only admin accounts get past enter(); the database enforces the same rule on every request.
const X_ICO = {};
const AUD = {
  ban: 'banned',
  under_review: 'put under review',
  warning: 'warned',
  restore: 'restored',
  bug_tester_on: 'enabled bug tester access for',
  bug_tester_off: 'removed bug tester access from',
  verification: 'updated verification status for',
  profile_edit: 'edited the profile of',
  'profile.update': 'updated profile details for',
  reset_profile: 'reset the profile of',
  password_reset: 'set a new password for',
  password_request_dismissed: 'dismissed a password request from',
  hidden: 'hid the account of',
  unhidden: 'restored visibility for',
  maintenance_on: 'turned maintenance mode on',
  maintenance_off: 'turned maintenance mode off',
  posting_locked: 'limited posting to admins',
  posting_unlocked: 'let everyone post again',
  'post.edit_body': 'edited the body of a post by'
};
const extraPosts = new Map();
const getLocalMeta = () => ({});
const render = () => {}, drawAnnouncement = () => {}, applyMaint = () => {};
let reportCount = 0, tkOpen = 0, admHook = null;
const applyProfileRow = row => { me = { ...me, ...row }; };
// only stores the number: redrawing from here would loop, because drawing Reports calls this
function setReportCount(n) { reportCount = n; }

// everything the admin pages read up front
async function load() {
  const all = async (table, cols, order) => { const out = []; for (let i = 0; i < 10; i++) { const { data, error } = await sb.from(table).select(cols).order(order, { ascending: false }).range(i * 1000, i * 1000 + 999); if (error) throw error; out.push(...data); if (data.length < 1000) break; } return out; };
  try {
    const [pr, fo, po] = await Promise.all([all('profiles', '*', 'created_at'), all('follows', '*', 'follower'), all('posts', '*', 'created_at')]);
    follows = fo; posts = po; profilesById = {}; profilesByHandle = {};
    pr.forEach(u => { profilesById[u.id] = u; if (u.handle) profilesByHandle[u.handle.toLowerCase()] = u; });
  } catch (e) { toast('Couldn’t load. Check your connection.', 'err'); }
}
async function counts() {
  const [rp, tk] = await Promise.all([
    sb.from('reports').select('id', { count: 'exact', head: true }).or('resolved.is.null,resolved.eq.false'),
    sb.from('tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'progress'])]);
  if (!rp.error) reportCount = rp.count || 0; if (!tk.error) tkOpen = tk.count || 0;
}
function getRepostOfId(p) {
  return p.repost_of_id || getLocalMeta()[p.id]?.repost_of_id || null;
}
function getQuoteOfId(p) {
  return p.quote_of_id || getLocalMeta()[p.id]?.quote_of_id || null;
}
const POST_PAGE = 100, POST_SEL = '*, profiles!posts_user_id_fkey(*)';
async function fetchPostsByIds(ids) {
  const chunks = []; for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80));
  const res = await Promise.all(chunks.map(c => sb.from('posts').select(POST_SEL).in('id', c)));
  return { data: res.flatMap(r => r.data || []), error: res.find(r => r.error)?.error || null };
}
const XI = (d, cls = 'xi') => '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
let annCur = null;
async function loadAnnouncement() {
  try { const { data } = await sb.from('announcements').select('*').eq('active', true).order('id', { ascending: false }).limit(1); annCur = (data && data[0]) || null; } catch (e) { annCur = null; }
  drawAnnouncement();
}
let maint = { on: false, msg: '' }, maintLogin = false, maintBlocked = false;
async function loadMaint() {
  try { const { data } = await sb.from('site_state').select('*').eq('id', 1).maybeSingle(); if (data) maint = { on: !!data.maintenance, msg: data.maintenance_msg || '', locked: !!data.posting_locked }; } catch (e) {}
  applyMaint();
}
async function setMaintenance(on, msg) {
  const { data, error } = await sb.from('site_state').update({ maintenance: on, maintenance_msg: msg || '', updated_at: new Date().toISOString(), updated_by: me.id }).eq('id', 1).select();
  if (error) { toast(error.message, 'err'); return false; }
  if (!data || !data.length) { toast('Couldn’t save. Did you run update7.sql?', 'err'); return false; }
  toast(on ? 'Maintenance mode is on' : 'Maintenance mode is off'); await loadMaint(); return true;
}
const isOfficial = u => !!u && (u.handle || '').toLowerCase() === 'drafts';
const maxLen = u => u && u.is_plus ? 1000 : 500;
// ===== routes: /admin/, /admin/<tab>, /admin/<tab>/<id> =====
const ADM_TABS = [['overview', 'Overview'], ['members', 'Members'], ['reports', 'Reports'], ['activity', 'Activity'], ['site', 'Site']];
const DUR = [['1h', '1 hour', 36e5], ['6h', '6 hours', 216e5], ['24h', '24 hours', 864e5], ['3d', '3 days', 2592e5], ['7d', '7 days', 6048e5], ['30d', '30 days', 2592e6]];
const UNIT_MS = { minutes: 6e4, hours: 36e5, days: 864e5, weeks: 6048e5, months: 2592e6 };
const fmtDT = d => new Date(d).toLocaleString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const toLocalInput = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const iso = d => (d ? new Date(d).toISOString() : null);
const ADI_SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';

let admOn = false;
const adm = { tab: '', id: '', rf: 'open', tf: 'all', tq: '', tid: null, select: null };
const who = id => (profilesById[id] ? '@' + profilesById[id].handle : 'unknown');
const adBtn = (t, cls, fn) => { const b = el('button', 'ad-btn ' + (cls || ''), t); b.type = 'button'; if (fn) b.onclick = fn; return b; };
const adTag = (t, k) => el('span', 'ad-tag ' + (k || ''), t);
const adField = (l, n, h) => { const w = el('div', 'ad-f'); w.append(el('label', null, l), n); if (h) w.appendChild(el('div', 'ad-hint', h)); return w; };
const adSec = (t, ...kids) => { const s = el('div', 'ad-sec'); s.appendChild(el('h4', null, t)); s.append(...kids); return s; };
const adAt = inp => { const w = el('div', 'ad-at'); w.append(el('span', null, '@'), inp); return w; };
const adEmpty = (t, sub) => { const d = el('div', 'ad-empty'); d.append(el('b', null, t), el('span', null, sub || '')); return d; };
const adConfirm = (title, text, ok, danger, fn) => mkModal(title, el('p', 'int-sub', text), [['Cancel', 'btn-outline', c => c()],
  [ok, danger ? 'btn-danger' : 'btn-post', async (c, bt) => { bt.disabled = true; try { await fn(); c(); } catch (e) { bt.disabled = false; toast(e.message || 'Something went wrong', 'err'); } }]]);
function adSeg(opts, val, on) {
  const s = el('div', 'ad-seg');
  const set = v => bs.forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const bs = opts.map(([v, l, c]) => { const b = el('button', null, l); b.type = 'button'; b.dataset.v = v; if (c) b.style.setProperty('--c', c); b.onclick = () => { set(v); on(v); }; s.appendChild(b); return b; });
  set(val); return s;
}

function adSwitch(title, desc, on, change) {
  const l = el('label', 'ad-sw'), t = el('span'), i = el('input'), k = el('i');
  t.append(el('b', null, title), el('small', null, desc)); i.type = 'checkbox'; i.checked = !!on; i.onchange = () => change(i.checked); l.append(t, i, k); return l;
}
function adRadios(opts, val, on) {   // opts: [value, label, explanation, colour]
  const s = adSeg(opts.map(o => [o[0], o[1], o[3]]), val, on); s.className = 'ad-radios';
  opts.forEach((o, i) => { const b = s.children[i]; b.textContent = ''; const t = el('span'); t.append(el('b', null, o[1]), el('small', null, o[2])); b.append(t, el('i')); });
  return s;
}

function canAdminEditPost(post) {
  if (!post || !post.id) return false;
  if (getRepostOfId(post) || post.repost_of_id) return false;
  return true;
}

function updateLocalPostBody(postId, nextBody) {
  const patchPost = item => {
    if (!item || String(item.id) !== String(postId)) return;
    item.body = nextBody;
    item.edited = true;
    item.edited_at = new Date().toISOString();
  };
  if (Array.isArray(posts)) posts.forEach(patchPost);
  if (typeof extraPosts !== 'undefined' && extraPosts && typeof extraPosts.forEach === 'function') {
    extraPosts.forEach(patchPost);
  }
}

function openAdminPostEditor(post, onSaved) {
  if (!canAdminEditPost(post)) {
    toast('Reposts cannot be edited', 'err');
    return;
  }
  const authorProfile = (post.profiles && post.profiles.handle) ? post.profiles : (profilesById[post.user_id] || null);
  const exemptLimit = typeof isOfficial === 'function' ? isOfficial(authorProfile) : ((authorProfile?.handle || '').toLowerCase() === 'drafts');
  const initialBody = String(post.body ?? '');
  const box = el('div');
  const info = el('div', 'ad-m');
  info.style.marginBottom = '10px';
  const kindLabel = getQuoteOfId(post) ? 'Quote post' : (post.parent_id ? 'Reply' : 'Post');
  info.textContent = kindLabel + ' #' + post.id + (authorProfile?.handle ? ' · @' + authorProfile.handle : '');
  const ta = el('textarea', 'ad-in');
  ta.value = initialBody;
  ta.rows = 5;
  ta.placeholder = 'Enter updated post text…';
  if (!exemptLimit) ta.maxLength = maxLen(authorProfile);
  const countEl = el('div', 'ad-hint');
  const errEl = el('div', 'ad-prev bad hide');
  const charLen = str => [...String(str ?? '')].length;
  const syncCount = () => {
    const n = charLen(ta.value);
    countEl.textContent = exemptLimit ? (n + ' characters (no limit for @drafts)') : (n + ' / ' + maxLen(authorProfile));
    countEl.classList.toggle('bad', !exemptLimit && n > maxLen(authorProfile));
  };
  ta.oninput = () => {
    if (!errEl.classList.contains('hide')) errEl.classList.add('hide');
    syncCount();
  };
  syncCount();
  box.append(info, ta, countEl, errEl);

  mkModal('Edit post', box, [
    ['Cancel', 'btn-outline', close => close()],
    ['Save edit', 'btn-post', async (close, bt) => {
      const trimmed = String(ta.value ?? '').trim();
      const len = [...trimmed].length;
      if (!trimmed || len === 0) {
        errEl.textContent = 'Post content cannot be empty.';
        errEl.classList.remove('hide');
        return;
      }
      if (!exemptLimit && len > maxLen(authorProfile)) {
        errEl.textContent = 'Post is too long.';
        errEl.classList.remove('hide');
        return;
      }
      bt.disabled = true;
      errEl.classList.add('hide');
      try {
        const { error } = await sb.rpc('admin_update_post_body', { target_post: post.id, new_body: trimmed });
        if (error) throw error;
        updateLocalPostBody(post.id, trimmed);
        if (typeof render === 'function') render();
        toast('Post updated');
        close();
        if (typeof onSaved === 'function') await onSaved(trimmed);
      } catch (err) {
        bt.disabled = false;
        const msg = (err && err.message) || 'Could not update post';
        errEl.textContent = msg;
        errEl.classList.remove('hide');
        toast(msg, 'err');
      }
    }]
  ]);
  setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
}

const ADX_GROUPS = [[null, ['overview']], ['Moderation', ['reports', 'members']], ['System', ['activity', 'site']]];
const ADX_META = { overview: ['Overview', 'Open reports, tickets and recent Admin Panel activity'], members: ['Members', 'Profiles, badges and moderation'], reports: ['Reports', 'Posts and profiles flagged by members'],
  tickets: ['Tickets', 'Bugs and issues tracked by the team'], activity: ['Activity', 'Recent admin actions'], site: ['Site', 'Maintenance mode and announcement banner'] };
const ADX_ICO = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  members: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  reports: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  tickets: '<rect x="8" y="6" width="8" height="14" rx="4"/><path d="M5 9l3 2M19 9l-3 2M5 15h3M19 15h-3"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  site: '<path d="M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.5 2.5-2.4-.6-.6-2.4z"/>' };
function adCrumb(tab, id) {
  const t = $('adPageT'); if (!t) return;
  const meta = ADX_META[tab] || ADX_META.overview, u = tab === 'members' && id ? profilesById[id] : null;
  const leaf = u ? u.display_name : id && tab === 'tickets' ? (id === 'new' ? 'New ticket' : 'Ticket ' + tkId(+id)) : '';
  t.textContent = leaf || meta[0];
  $('adPageS').textContent = u ? '@' + u.handle : leaf ? meta[0] : meta[1];
  $('adBack').classList.toggle('hide', !leaf); $('adBack').onclick = () => openAdmin(tab);
}
// the sidebar is built once and then only updated: rebuilding it swaps the button under the mouse, which makes it flicker
function adBuildTabs(box) {
  const lbl = Object.fromEntries(ADM_TABS);
  const icon = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  ADX_GROUPS.forEach(([g, keys]) => {
    const ks = keys.filter(k => lbl[k]); if (!ks.length) return;
    if (g) box.appendChild(el('span', 'adx-grp', g));
    ks.forEach(k => {
      const b = el('button', 'adx-item'); b.type = 'button'; b.title = lbl[k]; b.dataset.tab = k;
      b.innerHTML = icon(ADX_ICO[k]); b.appendChild(el('span', 'adx-lbl', lbl[k]));
      b.onclick = () => openAdmin(k); box.appendChild(b);
    });
  });
  // the other places to go
  const out = (label, href, d, tab) => { const a = el('a', 'adx-item ext'); a.href = href; a.title = label; if (tab) a.dataset.tab = tab; a.innerHTML = icon(d); a.appendChild(el('span', 'adx-lbl', label)); box.appendChild(a); };
  box.appendChild(el('span', 'adx-grp', 'Elsewhere'));
  out('Tickets', '../tickets/', ADX_ICO.tickets, 'tickets');
  out('Back to Drafts', '../', '<path d="M20 12H4M10 6l-6 6 6 6"/>');
}
function adTabs() {
  const mt = $('adMaint'); if (mt) mt.classList.toggle('hide', !maint.on);
  const box = $('adTabs'); if (!box) return;
  if (!box.childElementCount) adBuildTabs(box);
  box.querySelectorAll('.adx-item[data-tab]').forEach(b => {
    const k = b.dataset.tab, on = adm.tab === k;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    const n = k === 'reports' ? reportCount : k === 'tickets' ? tkOpen : 0;
    let pill = b.querySelector('.ad-pill');
    if (!n) { if (pill) pill.remove(); return; }
    if (!pill) pill = b.appendChild(el('span', 'ad-pill' + (k === 'reports' ? ' red' : '')));
    pill.textContent = n > 99 ? '99+' : String(n);
  });
}
// loading placeholder (skeleton rows) used by admin pages instead of a bare "Loading…"
const adSkel = (n = 3) => { const w = el('div', 'adx-skel-wrap'); w.setAttribute('aria-busy', 'true'); for (let i = 0; i < n; i++) w.appendChild(el('div', 'adx-skel')); return w; };
const ADM_VIEWS = { overview: (p, i, q) => adOverview(p, q), members: (p, i) => adMembers(p, i), reports: (p, i, q) => adReports(p, q), activity: p => adActivity(p), site: p => adSite(p) };
// ---- overview
async function adOverview(pane, quiet) {
  adm.tid = null;
  if (!quiet) { pane.textContent = ''; pane.appendChild(adSkel(4)); }
  const [rp, tk, au] = await Promise.all([
    sb.from('reports').select('*').or('resolved.is.null,resolved.eq.false').order('created_at', { ascending: false }).limit(4),
    sb.from('tickets').select('*').in('status', ['open', 'progress']).order('id', { ascending: false }).limit(4),
    sb.from('audit_log').select('*').order('id', { ascending: false }).limit(6)]);
  await loadMaint();
  const users = Object.values(profilesById), rows = d => d.data || [];
  const pw = await sb.from('password_requests').select('*').eq('status', 'open').order('created_at');
  pane.textContent = '';
  if (pw.data && pw.data.length) {
    const box = el('div', 'ad-panel'), h = el('div', 'ad-panel-h'), b = el('div', 'ad-panel-b');
    h.append(el('h3', null, 'Forgotten passwords'), el('span', 'ad-count', String(pw.data.length))); box.append(h, b);
    pw.data.forEach(r => {
      const c = el('button', 'ad-card click'); c.type = 'button';
      const row = el('div', 'ad-row'); row.append(el('span', 'ad-t', who(r.user_id)), el('span', 'ad-m', ago(r.created_at))); row.lastChild.style.marginLeft = 'auto';
      c.append(row, el('div', 'ad-m', 'Open to set a new password')); c.onclick = () => { Route.hash = '#/members/' + r.user_id; }; b.appendChild(c);
    });
    pane.appendChild(box);
  }

  // key figures
  const verified = users.filter(u => getVerifyType(u) !== 'none').length, banned = users.filter(isCurrentlyBanned).length,
    review = users.filter(u => u.under_review && !isCurrentlyBanned(u)).length, staff = users.filter(u => u.is_admin || u.is_bug_tester).length;
  const KP = [
    [users.length, 'Members', staff + ' staff', 'members', ''],
    [verified, 'Verified', (users.length ? Math.round(verified / users.length * 100) : 0) + '% of members', 'members', ''],
    [banned, 'Banned', review ? review + ' under review' : 'No active bans', 'members', banned ? 'ban' : ''],
    [reportCount, 'Open reports', reportCount ? 'Waiting for review' : 'Queue is empty', 'reports', reportCount ? 'warn' : ''],
    [tkOpen, 'Open tickets', tkOpen ? 'Open or in progress' : 'Nothing open', 'tickets', tkOpen ? 'acc' : ''],
    [maint.on ? 'On' : 'Off', 'Maintenance', maint.on ? 'Members are locked out' : 'Site is live', 'site', maint.on ? 'warn' : 'ok']];
  const kp = el('div', 'kp');
  KP.forEach(([n, l, sub, tab, tone]) => {
    const c = el('button', 'kp-c'); c.type = 'button'; if (tone) c.dataset.tone = tone;
    const lb = el('div', 'kp-l'); if (tone) lb.appendChild(el('i')); lb.appendChild(document.createTextNode(l));
    const v = el('div', 'kp-v', '0'); if (typeof n === 'number' && !quiet) animNum(v, n); else v.textContent = n;
    c.append(lb, v, el('div', 'kp-s', sub)); c.onclick = () => openAdmin(tab); kp.appendChild(c);
  });
  pane.appendChild(kp);

  // sections, most urgent first
  const grid = el('div', 'ov');
  const panel = (title, tab, count) => {
    const c = el('div', 'ad-panel'), h = el('div', 'ad-panel-h'), b = el('div', 'ad-panel-b');
    h.appendChild(el('h3', null, title)); if (count != null) h.appendChild(el('span', 'ad-count', String(count))); c.append(h, b);
    if (tab) { const a = el('button', 'ad-link', 'Show more'); a.type = 'button'; a.onclick = () => openAdmin(tab); c.appendChild(a); }
    grid.appendChild(c); return b;
  };
  const cr = panel('Open reports', 'reports', reportCount), ct = panel('Open tickets', 'tickets', tkOpen), cc = panel('New members', null, null), ca = panel('Recent activity', 'activity');
  rows(au).forEach(r => ca.appendChild(auditRow(r, true)));
  if (!rows(au).length) ca.appendChild(adEmpty('Nothing logged yet', 'Admin actions will show up here.'));
  if (!rows(rp).length) cr.appendChild(adEmpty('All clear', 'No reports waiting.'));
  rows(rp).forEach(r => {
    const c = el('button', 'ad-card click'); c.type = 'button';
    const h = el('div', 'ad-row'); h.append(adTag(r.post_id ? 'Post' : 'Profile'), el('span', 'ad-t', r.reason), el('span', 'ad-m', ago(r.created_at))); h.lastChild.style.marginLeft = 'auto';
    c.append(h, el('div', 'ad-m', 'Reported by ' + who(r.reporter_id))); c.onclick = () => openAdmin('reports'); cr.appendChild(c);
  });
  if (!rows(tk).length) ct.appendChild(adEmpty('No open tickets', 'Nothing waiting on the team.'));
  rows(tk).forEach(r => {
    const c = el('button', 'ad-card click'); c.type = 'button';
    const h = el('div', 'ad-row'); h.append(el('span', 'ad-id', tkId(r.id)), el('span', 'ad-t', r.title), el('span', 'ad-m', ago(r.created_at))); h.lastChild.style.marginLeft = 'auto';
    const sv = (TK_SEV.find(x => x[0] === r.severity) || [0, r.severity])[1];
    c.append(h, el('div', 'ad-m', who(r.reporter) + ' · ' + sv)); c.onclick = () => openAdmin('tickets', r.id); ct.appendChild(c);
  });

  // sign-ups, last 14 days (computed from the profiles already loaded)
  const DAYS = 14, t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const bk = Array.from({ length: DAYS }, (_, i) => { const d = new Date(t0); d.setDate(d.getDate() - (DAYS - 1 - i)); return { d, n: 0 }; });
  users.forEach(u => { if (!u.created_at) return; const t = new Date(u.created_at); t.setHours(0, 0, 0, 0); const i = Math.round((t - bk[0].d) / 864e5); if (i >= 0 && i < DAYS) bk[i].n++; });
  const total = bk.reduce((a, x) => a + x.n, 0), mx = Math.max(1, ...bk.map(x => x.n));
  cc.previousSibling.appendChild(el('span', 'ad-count', total + ' in 14 days'));
  const ch = el('div', 'ov-chart'), bars = el('div', 'ov-bars'), fd = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  bk.forEach((x, i) => { const col = el('div', x.n ? (i === DAYS - 1 ? 't' : '') : 'z'), b = el('i'); col.dataset.tip = fd(x.d) + ' · ' + x.n; b.style.height = x.n ? Math.max(10, Math.round(x.n / mx * 100)) + '%' : '2px'; col.appendChild(b); bars.appendChild(col); });
  const ax = el('div', 'ov-axis'); ax.append(el('span', null, fd(bk[0].d)), el('span', null, 'Today')); ch.append(bars, ax); cc.appendChild(ch);
  pane.appendChild(grid);
}

// ---- members
async function adMembers(pane, selId) {
  adm.tid = null; pane.textContent = ''; pane.appendChild(adSkel(4));
  let users = [], filter = 'all', cur = selId || '', curTab = 'profile';
  const fetchUsers = async () => { const { data, error } = await sb.from('profiles').select('*').order('created_at'); if (error) { toast('Could not load members: ' + (error.message || 'unknown error'), 'err'); return; } users = data || []; };
  await fetchUsers();
  const wrap = el('div', 'mb'), listV = el('div', 'mb-list'), ed = el('div', 'mb-detail hide'); wrap.append(listV, ed); pane.textContent = ''; pane.appendChild(wrap);
  let sort = 'new', order = [];
  const isStaffU = u => u.is_admin || u.is_bug_tester;
  const statusOf = u => isCurrentlyBanned(u) ? ['Banned', 'ban'] : u.under_review ? ['Review', 'warn'] : u.notice_kind === 'warning' ? ['Warned', 'warn'] : u.is_admin ? ['Admin', 'acc'] : u.is_bug_tester ? ['Tester', 'acc'] : u.is_hidden ? ['Hidden', ''] : null;
  const tools = el('div', 'mb-tools'), chips = el('div', 'ad-chips'), grid = el('div', 'mb-people');
  const search = el('input', 'ad-in ad-search'); search.placeholder = 'Search members';
  const sel = el('select', 'ad-in mb-sort'); sel.setAttribute('aria-label', 'Sort'); [['new', 'Newest'], ['old', 'Oldest'], ['az', 'A to Z'], ['posts', 'Most posts']].forEach(([v, l]) => { const o = el('option', null, l); o.value = v; sel.appendChild(o); });
  tools.append(search, sel); listV.append(tools, chips, grid);
  search.oninput = () => draw(); sel.onchange = () => { sort = sel.value; draw(); };
  const FIL = [['all', 'All', () => true], ['banned', 'Banned', isCurrentlyBanned], ['verified', 'Verified', u => getVerifyType(u) !== 'none'], ['staff', 'Staff', isStaffU], ['hidden', 'Hidden', u => !!u.is_hidden]];
  const postN = u => posts.filter(x => x.user_id === u.id && !x.parent_id).length;
  function draw() {
    chips.textContent = ''; grid.textContent = '';
    FIL.forEach(([k, l, f]) => { const c = el('button', 'ad-chip' + (k === filter ? ' on' : ''), l + ' ' + users.filter(f).length); c.type = 'button'; c.onclick = () => { filter = k; draw(); }; chips.appendChild(c); });
    const q = search.value.trim().toLowerCase(), f = FIL.find(x => x[0] === filter)[2];
    const arr = users.filter(u => f(u) && (!q || ((u.handle || '') + ' ' + (u.display_name || '')).toLowerCase().includes(q)));
    arr.sort(sort === 'old' ? (p, q2) => new Date(p.created_at) - new Date(q2.created_at) : sort === 'az' ? (p, q2) => (p.display_name || '').localeCompare(q2.display_name || '') : sort === 'posts' ? (p, q2) => postN(q2) - postN(p) : (p, q2) => new Date(q2.created_at) - new Date(p.created_at));
    order = arr.map(u => u.id);
    if (!arr.length) { grid.appendChild(adEmpty('No members match', 'Try a different search or filter.')); return; }
    arr.forEach(u => {
      const r = el('div', 'mb-user'); r.tabIndex = 0; r.setAttribute('role', 'button');
      const go = () => { Route.hash = '#/members/' + u.id; }; r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); };
      const av = avatar(u); av.onclick = null;
      const t = el('div', 'mb-user-t'), nm = el('div', 'mb-user-n'); nm.appendChild(el('b', null, u.display_name)); const vb = verifyBadgeEl(u); if (vb) nm.appendChild(vb);
      const tg = statusOf(u); if (tg) nm.appendChild(adTag(tg[0], tg[1]));
      t.append(nm, el('small', null, '@' + u.handle)); if (u.bio) t.appendChild(el('p', null, u.bio));
      const n = postN(u), f = follows.filter(x => x.followee === u.id).length;
      t.appendChild(el('small', 'mb-user-m', n + (n === 1 ? ' post · ' : ' posts · ') + f + (f === 1 ? ' follower' : ' followers') + (u.created_at ? ' · joined ' + new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '')));
      r.append(av, t, el('span', 'mb-user-go', 'Manage')); grid.appendChild(r);
    });
  }
  adm.select = id => { cur = id || ''; const has = !!cur && users.some(x => x.id === cur); listV.classList.toggle('hide', has); ed.classList.toggle('hide', !has); if (has) { form(cur); window.scrollTo(0, 0); } else draw(); };
  async function refresh() { await fetchUsers(); draw(); if (cur) form(cur); load(); }

  function form(uid) {
    ed.textContent = ''; const u = users.find(x => x.id === uid);
    if (!u) { ed.appendChild(adEmpty('Select a member', 'Edit their profile, verification, username and moderation status.')); return; }
    const self = u.id === me.id, wasBan = isCurrentlyBanned(u), wasRev = !!u.under_review && !wasBan;
    const S = { name: u.display_name || '', handle: u.handle || '', bio: u.bio || '', location: u.location || '', website: u.website || '', color: /^#[0-9a-fA-F]{6}$/.test((u.color || '').trim()) ? (u.color || '').trim().toLowerCase() : '#38bdf8', avatar_shape: ['circle', 'rounded', 'square'].includes((u.avatar_shape || '').trim().toLowerCase()) ? (u.avatar_shape || '').trim().toLowerCase() : 'circle', avatar_url: u.avatar_url || '', banner_url: u.banner_url || '', avFile: null, avPreview: '', avRemove: false, bnFile: null, bnPreview: '', bnRemove: false,
      badge: u.badge || '', plus: !!u.is_plus, vt: getVerifyType(u), aff: u.affiliated_handle || '', bt: u.is_bug_tester ? 'yes' : 'no', hid: u.is_hidden ? 'hidden' : 'visible',
      status: wasBan ? 'ban' : wasRev ? 'review' : 'good', reason: wasBan ? (u.ban_reason || '') : wasRev ? (u.notice_text || '') : '', dur: wasBan ? (u.banned_until ? 'keep' : 'perm') : '24h', n: '3', unit: 'days', abs: '', unban: '', withdraw: false };
    const root = el('div', 'ad-ed me'), nav = el('div', 'me-top'), oi = order.indexOf(u.id);
    const grid = el('div', 'me-grid'), main = el('div', 'me-main');
    const secD = (sec, d) => { sec.children[0].after(el('p', 'ed2-desc', d)); return sec; };
    const go = d => { const t = order[oi + d]; if (t) Route.hash = '#/members/' + t; };
    const pv = adBtn('‹', 'ghost', () => go(-1)), nx = adBtn('›', 'ghost', () => go(1)); pv.disabled = oi <= 0; nx.disabled = oi < 0 || oi >= order.length - 1; pv.title = 'Previous member'; nx.title = 'Next member';
    nav.append(el('span', 'me-pos', oi >= 0 ? 'Member ' + (oi + 1) + ' of ' + order.length : ''), el('span', 'mb-sp'), pv, nx); root.appendChild(nav);
    // the header is the editor for the pictures: what you see is what gets saved
    const card = el('section', 'me-card'), hb = el('div', 'me-banner'), av = el('div', 'me-av'), hn = el('div', 'me-name'), nmT = el('span', null, u.display_name), handleT = el('small', null, '@' + u.handle);
    hn.appendChild(nmT); const vb = verifyBadgeEl(u); if (vb) hn.appendChild(vb);
    const tags = el('div', 'ad-tags');
    if (u.is_admin) tags.appendChild(adTag('Admin', 'acc')); if (u.is_bug_tester) tags.appendChild(adTag('Bug tester', 'acc')); if (u.is_hidden) tags.appendChild(adTag('Hidden'));
    if (wasBan) tags.appendChild(adTag(u.banned_until ? 'Banned until ' + fmtDT(u.banned_until) : 'Permanently banned', 'ban'));
    if (wasRev) tags.appendChild(adTag('Under review', 'warn')); if (u.notice_kind === 'warning') tags.appendChild(adTag('Warning not acknowledged', 'warn'));
    const acts = el('div', 'me-acts');
    acts.append(adBtn('View profile', 'ghost', () => openProfile(u.handle)), adBtn('Copy user ID', 'ghost', () => navigator.clipboard.writeText(u.id).then(() => toast('User ID copied'), () => toast('Could not copy', 'err'))));
    const line = el('div', 'me-facts');
    [[posts.filter(x => x.user_id === u.id && !x.parent_id).length, 'Posts'], [follows.filter(x => x.follower === u.id).length, 'Following'], [follows.filter(x => x.followee === u.id).length, 'Followers']].forEach(([n, l]) => { const d = el('span'); d.append(el('b', null, String(n)), document.createTextNode(' ' + l)); line.appendChild(d); });
    if (u.created_at) line.appendChild(el('span', null, 'Joined ' + new Date(u.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })));
    const who = el('div', 'me-who'); who.append(hn, handleT, line, tags);
    const avWrap = el('div', 'me-avwrap'); avWrap.appendChild(av);
    const head = el('div', 'me-head'); head.append(avWrap, acts);
    card.append(hb, head, who); root.appendChild(card);
    const TABS = [
      ['profile', 'Profile', 'Name, bio, links and photo shape', 'user'],
      ['access', 'Badges & access', 'Verification, titles, visibility', 'plusSeal'],
      ['mod', 'Moderation', 'Warn, review or ban', 'flag'],
      ['posts', 'Posts', 'Recent posts and replies', 'reply'],
      ['modhistory', 'History', 'Everything done to this account', 'stats']
    ];
    const panes = {}, tabBtns = {}, tabBar = el('div', 'me-nav');
    tabBar.setAttribute('role', 'tablist');
    tabBar.setAttribute('aria-label', 'Member editor sections');
    const validTabKeys = new Set(TABS.map(([k]) => k));
    if (!validTabKeys.has(curTab)) curTab = 'profile';
    TABS.forEach(([k, l, sub, ico], idx) => {
      const pane = el('div', 'mb-pane');
      pane.id = 'ed2Pane_' + k;
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', 'ed2Tab_' + k);
      panes[k] = pane;
      const tb = el('button'), ic = el('i'), tx = el('span');
      ic.innerHTML = X_ICO[ico]; tx.append(el('b', null, l), el('small', null, sub)); tb.append(ic, tx);
      tb.type = 'button';
      tb.id = 'ed2Tab_' + k;
      tb.setAttribute('role', 'tab');
      tb.dataset.k = k;
      tb.tabIndex = k === curTab ? 0 : -1;
      tb.onclick = () => showTab(k);
      tb.onkeydown = e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const nk = TABS[(idx + 1) % TABS.length][0];
          showTab(nk);
          tabBtns[nk]?.focus();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const pk = TABS[(idx - 1 + TABS.length) % TABS.length][0];
          showTab(pk);
          tabBtns[pk]?.focus();
        }
      };
      tabBtns[k] = tb;
      tabBar.appendChild(tb);
    });
    function markTab(k) {
      curTab = validTabKeys.has(k) ? k : 'profile';
      TABS.forEach(([tk]) => {
        const active = tk === curTab;
        const btn = tabBtns[tk];
        const pn = panes[tk];
        if (btn) {
          btn.classList.toggle('on', active);
          btn.setAttribute('aria-selected', active ? 'true' : 'false');
          btn.tabIndex = active ? 0 : -1;
        }
        if (pn) {
          pn.classList.toggle('hide', !active);
          pn.hidden = !active;
        }
      });
    }
    function showTab(k) {
      markTab(k);
      if (curTab === 'modhistory' && typeof loadMemberModerationHistory === 'function') {
        loadMemberModerationHistory();
      }
    }
    if (wasBan || wasRev) tabBtns.mod?.appendChild(el('i', 'mb-dot'));
    TABS.forEach(([k]) => main.appendChild(panes[k]));
    grid.append(tabBar, main);
    root.appendChild(grid);
    const MOD_HISTORY_FILTERS = [
      ['all', 'All', null],
      ['bans_warnings', 'Bans & Warnings', ['ban', 'restore', 'warning', 'under_review']],
      ['account_status', 'Account Status', ['hidden', 'unhidden', 'unhid']],
      ['access_verification', 'Access & Verification', ['bug_tester_on', 'bug_tester_off', 'verification']],
      ['profile_changes', 'Profile Changes', ['profile_edit', 'profile.update', 'reset_profile', 'password_reset', 'password_request_dismissed']],
      ['post_edits', 'Post Edits', ['post.edit_body']]
    ];
    const MOD_HISTORY_PAGE_SIZE = 25;
    let modHistoryFilter = 'all';
    let modHistoryFrom = 0;
    let modHistoryRows = [];
    let modHistoryBusy = false;
    let modHistoryHasMore = false;
    let modHistoryLoadedInitial = false;
    let modHistorySeq = 0;

    const mhChipRow = el('div', 'ad-chips ed2-mh-chips');
    mhChipRow.setAttribute('role', 'group');
    mhChipRow.setAttribute('aria-label', 'Moderation history filters');
    const mhChipBtns = {};
    MOD_HISTORY_FILTERS.forEach(([fk, fl]) => {
      const btn = el('button', 'ad-chip' + (fk === modHistoryFilter ? ' on' : ''), fl);
      btn.type = 'button';
      btn.dataset.filter = fk;
      btn.setAttribute('aria-pressed', fk === modHistoryFilter ? 'true' : 'false');
      btn.onclick = () => {
        if (modHistoryFilter === fk && modHistoryLoadedInitial) return;
        modHistoryFilter = fk;
        syncMhChips();
        loadMemberModerationHistory({ reset: true });
      };
      mhChipBtns[fk] = btn;
      mhChipRow.appendChild(btn);
    });
    function syncMhChips() {
      MOD_HISTORY_FILTERS.forEach(([fk]) => {
        const b = mhChipBtns[fk];
        if (!b) return;
        const active = fk === modHistoryFilter;
        b.classList.toggle('on', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    const mhContent = el('div', 'ed2-mh-body');
    const mhSec = adSec('Moderation History', mhChipRow, mhContent);
    secD(mhSec, 'Actions affecting @' + u.handle + ' as target, including moderation, status, access, profile, and post-edit records.');
    panes.modhistory.appendChild(mhSec);

    function renderModHistoryState(state) {
      mhContent.textContent = '';
      if (state.loadingInitial) {
        mhContent.appendChild(adSkel(3));
        return;
      }
      if (state.errorMsg) {
        mhContent.appendChild(adEmpty('Could not load moderation history', state.errorMsg));
        const rw = el('div', 'ed2-mh-retry-wrap');
        const retryBtn = adBtn('Retry', 'ghost', () => loadMemberModerationHistory({ reset: true }));
        retryBtn.disabled = !!state.busy;
        rw.appendChild(retryBtn);
        mhContent.appendChild(rw);
        return;
      }
      const rows = Array.isArray(state.rows) ? state.rows : [];
      if (!rows.length) {
        const fObj = MOD_HISTORY_FILTERS.find(x => x[0] === modHistoryFilter);
        const fLabel = fObj ? fObj[1] : 'All';
        mhContent.appendChild(adEmpty(
          modHistoryFilter === 'all' ? 'No moderation history' : 'No matching moderation history',
          modHistoryFilter === 'all'
            ? 'No actions targeting @' + u.handle + ' have been recorded.'
            : 'No ' + fLabel + ' events recorded targeting @' + u.handle + '.'
        ));
        return;
      }
      const list = el('div', 'adx-list');
      rows.forEach(r => list.appendChild(auditRow(r)));
      mhContent.appendChild(list);

      const foot = el('div', 'adx-foot');
      if (state.loadingMore) {
        const sk = adSkel(1);
        sk.style.width = '100%';
        foot.appendChild(sk);
      } else if (state.hasMore) {
        const moreBtn = adBtn('Load more', 'ghost', () => loadMemberModerationHistory({ append: true }));
        moreBtn.disabled = !!state.busy;
        foot.appendChild(moreBtn);
      }
      mhContent.appendChild(foot);
    }

    renderModHistoryState({ loadingInitial: false, rows: [], hasMore: false, errorMsg: '', busy: false, loadingMore: false });

    async function loadMemberModerationHistory(opts = {}) {
      const reset = !!opts.reset;
      const append = !!opts.append;
      if (modHistoryBusy) return;
      if (!reset && !append && modHistoryLoadedInitial) return;

      const seq = ++modHistorySeq;
      modHistoryBusy = true;

      if (reset) {
        modHistoryFrom = 0;
        modHistoryRows = [];
        modHistoryHasMore = false;
      }

      const rangeStart = append ? modHistoryFrom : 0;
      const rangeEnd = rangeStart + MOD_HISTORY_PAGE_SIZE - 1;

      renderModHistoryState({
        loadingInitial: !append,
        loadingMore: append,
        rows: modHistoryRows,
        hasMore: modHistoryHasMore,
        errorMsg: '',
        busy: true
      });

      const fEntry = MOD_HISTORY_FILTERS.find(x => x[0] === modHistoryFilter) || MOD_HISTORY_FILTERS[0];
      const actionKeys = fEntry[2];

      let q = sb.from('audit_log')
        .select('*')
        .eq('target', u.id)
        .order('id', { ascending: false });

      if (Array.isArray(actionKeys) && actionKeys.length) {
        q = q.in('action', actionKeys);
      }

      const { data, error } = await q.range(rangeStart, rangeEnd);

      if (seq !== modHistorySeq || cur !== u.id) {
        modHistoryBusy = false;
        return;
      }

      modHistoryBusy = false;

      if (error) {
        renderModHistoryState({
          loadingInitial: false,
          loadingMore: false,
          rows: modHistoryRows,
          hasMore: modHistoryHasMore,
          errorMsg: error.message || 'Unable to query audit log.',
          busy: false
        });
        return;
      }

      const got = Array.isArray(data) ? data : [];
      const seenIds = new Set(
        modHistoryRows
          .map(item => (item && item.id !== undefined && item.id !== null ? String(item.id) : null))
          .filter(Boolean)
      );
      const uniqueGot = [];
      for (const item of got) {
        const idStr = item && item.id !== undefined && item.id !== null ? String(item.id) : null;
        if (idStr !== null) {
          if (seenIds.has(idStr)) continue;
          seenIds.add(idStr);
        }
        uniqueGot.push(item);
      }

      modHistoryRows = append ? modHistoryRows.concat(uniqueGot) : uniqueGot;
      modHistoryFrom = rangeStart + got.length;
      modHistoryHasMore = got.length === MOD_HISTORY_PAGE_SIZE;
      modHistoryLoadedInitial = true;

      renderModHistoryState({
        loadingInitial: false,
        loadingMore: false,
        rows: modHistoryRows,
        hasMore: modHistoryHasMore,
        errorMsg: '',
        busy: false
      });
    }

    let syncProfilePreview = () => {};
    const buildMedia = () => {
      const CAM = XI('<path d="M13 5H9L7 7.5H5A2 2 0 0 0 3 9.5V18a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6"/><circle cx="11.5" cy="13.5" r="3.5"/><path d="M18.5 2.5v6M15.5 5.5h6"/>');
      const UNDO = XI('<path d="M4 9h10a6 6 0 0 1 0 12h-3M4 9l4-4M4 9l4 4"/>');
      const drop = url => { if (url && url.startsWith('blob:')) { try { URL.revokeObjectURL(url); } catch (e) {} } };
      const tool = (svg, label, fn) => { const b = el('button', 'me-tool'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = svg; b.onclick = fn; return b; };
      const X = XI('<path d="M6 6l12 12M18 6 6 18"/>');
      const media = (k, label, box) => {   // k: 'av' or 'bn'
        const input = el('input'); input.type = 'file'; input.accept = 'image/*'; input.hidden = true;
        const set = (file, remove) => { drop(S[k + 'Preview']); S[k + 'File'] = file; S[k + 'Preview'] = file ? URL.createObjectURL(file) : ''; S[k + 'Remove'] = remove; if (!file) input.value = ''; syncProfilePreview(); recompute(); };
        input.onchange = () => {
          const f = input.files && input.files[0];
          if (!f) return;
          if (!f.type.startsWith('image/') || f.size > 3e6) { input.value = ''; toast('Image under 3MB only', 'err'); return; }
          set(f, false);
        };
        const pick = tool(CAM, 'Change ' + label, () => input.click()), rem = tool(X, 'Remove ' + label, () => set(null, true)), undo = tool(UNDO, 'Keep current ' + label, () => set(null, false));
        const bar = el('div', 'me-tools'); bar.append(pick, rem, undo, input); box.appendChild(bar);
        return { rem, undo };
      };
      const bnT = media('bn', 'banner', hb), avT = media('av', 'profile picture', avWrap);
      const note = el('div', 'me-note'); card.appendChild(note);
      syncProfilePreview = () => {
        const accent = /^#[0-9a-f]{6}$/i.test((S.color || '').trim()) ? S.color.trim().toLowerCase() : '#38bdf8';
        const shape = ['circle', 'rounded', 'square'].includes(String(S.avatar_shape || '').toLowerCase()) ? String(S.avatar_shape).toLowerCase() : 'circle';
        const effAv = S.avFile ? S.avPreview : (S.avRemove ? '' : (S.avatar_url || ''));
        const effBn = S.bnFile ? S.bnPreview : (S.bnRemove ? '' : (S.banner_url || ''));
        av.dataset.shape = shape;
        av.style.background = effAv ? `center/cover url("${effAv}")` : DEFAULT_AVATAR;
        hb.style.background = effBn ? `center/cover url("${effBn}")` : `linear-gradient(135deg, ${accent}55, rgba(var(--accent-rgb), .08))`;
        nmT.textContent = (S.name || '').trim() || u.display_name || 'Member';
        handleT.textContent = '@' + ((S.handle || '').trim().replace(/^@+/, '') || u.handle || 'user');
        avT.rem.classList.toggle('hide', !effAv); avT.undo.classList.toggle('hide', !(S.avFile || S.avRemove));
        bnT.rem.classList.toggle('hide', !effBn); bnT.undo.classList.toggle('hide', !(S.bnFile || S.bnRemove));
        note.textContent = [S.avFile ? 'New picture, uploads on save.' : S.avRemove ? 'Picture will be removed on save.' : '', S.bnFile ? 'New banner, uploads on save.' : S.bnRemove ? 'Banner will be removed on save.' : ''].filter(Boolean).join(' ');
      };
    };
    buildMedia();

    const up = posts.filter(x => x.user_id === u.id).slice(0, 12);
    if (!up.length) panes.posts.appendChild(adEmpty('No posts yet', 'Nothing to moderate here.'));
    up.forEach(x => { const c = el('div', 'ad-card'), h = el('div', 'ad-row'); h.append(adTag(x.parent_id ? 'Reply' : 'Post', 'acc'), el('span', 'ad-m', ago(x.created_at))); c.append(h, el('div', 'ad-quote', (x.body || '(media)').slice(0, 240)));
      const ac = el('div', 'ad-act');
      ac.append(adBtn('View', 'ghost', () => openPostDetail(x.id)));
      if (canAdminEditPost(x)) ac.append(adBtn('Edit', 'ghost', () => openAdminPostEditor(x, () => refresh())));
      ac.append(adBtn('Delete', 'danger', () => adConfirm('Delete this post?', 'It is removed for everyone.', 'Delete post', true, async () => { const { error } = await sb.from('posts').delete().eq('id', x.id); if (error) throw error; toast('Post deleted'); await refresh(); })));
      c.appendChild(ac); panes.posts.appendChild(c); });

    const inName = el('input', 'ad-in'); inName.value = S.name; inName.maxLength = 50; inName.oninput = () => { S.name = inName.value; syncProfilePreview(); recompute(); };
    const inHandle = el('input', 'ad-in'); inHandle.value = S.handle; inHandle.maxLength = 20; inHandle.spellcheck = false; inHandle.oninput = () => { S.handle = inHandle.value; syncProfilePreview(); recompute(); };
    const g1 = el('div', 'ad-grid'); g1.append(adField('Display name', inName), adField('Username', adAt(inHandle)));
    const taBio = el('textarea', 'ad-in'); taBio.value = S.bio; taBio.maxLength = 160; taBio.placeholder = 'Short bio…';
    const bioCnt = el('div', 'ad-hint', S.bio.length + ' / 160');
    taBio.oninput = () => { S.bio = taBio.value; bioCnt.textContent = S.bio.length + ' / 160'; syncProfilePreview(); recompute(); };
    const fBio = adField('Bio', taBio); fBio.appendChild(bioCnt);
    const inLoc = el('input', 'ad-in'); inLoc.value = S.location; inLoc.maxLength = 30; inLoc.placeholder = 'Location';
    const locCnt = el('div', 'ad-hint', S.location.length + ' / 30');
    inLoc.oninput = () => { S.location = inLoc.value; locCnt.textContent = S.location.length + ' / 30'; syncProfilePreview(); recompute(); };
    const fLoc = adField('Location', inLoc); fLoc.appendChild(locCnt);
    const inWeb = el('input', 'ad-in'); inWeb.value = S.website; inWeb.maxLength = 92; inWeb.placeholder = 'https://example.com';
    const webCnt = el('div', 'ad-hint', S.website.length + ' / 92');
    inWeb.oninput = () => { S.website = inWeb.value; webCnt.textContent = S.website.length + ' / 92'; syncProfilePreview(); recompute(); };
    const fWeb = adField('Website', inWeb); fWeb.appendChild(webCnt);
    const gLocWeb = el('div', 'ad-grid'); gLocWeb.append(fLoc, fWeb);
    const colPicker = el('input'); colPicker.type = 'color'; colPicker.className = 'ad-color-picker'; colPicker.value = /^#[0-9a-fA-F]{6}$/.test(S.color.trim()) ? S.color.trim() : '#38bdf8';
    const inCol = el('input', 'ad-in'); inCol.value = S.color; inCol.maxLength = 7; inCol.placeholder = '#38bdf8';
    const colRow = el('div', 'ad-color-row'); colRow.append(colPicker, inCol);
    colPicker.oninput = () => { S.color = colPicker.value; inCol.value = colPicker.value; syncProfilePreview(); recompute(); };
    inCol.oninput = () => { S.color = inCol.value; if (/^#[0-9a-fA-F]{6}$/.test(inCol.value.trim())) colPicker.value = inCol.value.trim(); syncProfilePreview(); recompute(); };
    const shapeSeg = adSeg([['circle', 'Circle'], ['rounded', 'Rounded'], ['square', 'Square']], S.avatar_shape, v => { S.avatar_shape = v; syncProfilePreview(); recompute(); });
    shapeSeg.className = 'ad-shapes'; [...shapeSeg.children].forEach(b => b.prepend(el('i', 'sh-' + b.dataset.v)));
    const gStyle = el('div', 'ad-grid'); gStyle.append(adField('Avatar shape', shapeSeg));
    panes.profile.appendChild(secD(adSec('Profile', g1, fBio, gLocWeb, gStyle), 'How this person appears across Drafts. Change the pictures on the header above.'));

    const inBadge = el('input', 'ad-in'); inBadge.value = S.badge; inBadge.maxLength = 20; inBadge.placeholder = 'e.g. Mod, VIP'; inBadge.oninput = () => { S.badge = inBadge.value; recompute(); };
    const inAff = el('input', 'ad-in'); inAff.value = S.aff; inAff.placeholder = 'org_handle (optional)'; inAff.oninput = () => { S.aff = inAff.value; recompute(); };
    const g2 = el('div', 'ad-grid'); g2.append(adField('Role / title badge', inBadge), adField('Affiliated with', adAt(inAff)));
    const sec2 = adSec('Badges & visibility', g2);
    sec2.append(el('h5', 'ad-sub', 'Verification'), adRadios([['none', 'None', 'No checkmark.'], ['blue', 'Blue', 'Verified person.', '#1d9bf0'], ['gold', 'Gold', 'Organisation or notable account.', '#f7b500'], ['dev', 'Developer', 'Builds or works on Drafts.', '#d97757']], S.vt, v => { S.vt = v; recompute(); }));
    sec2.appendChild(el('h5', 'ad-sub', 'Access'));
    sec2.appendChild(adSwitch('Drafts Plus', 'Longer posts, a longer edit window and a blue checkmark. No request needed.', S.plus, v => { S.plus = v; recompute(); }));
    if (!u.is_admin) sec2.appendChild(adSwitch('Bug tester', 'Can use bug tickets, without admin access.', S.bt === 'yes', v => { S.bt = v ? 'yes' : 'no'; recompute(); }));
    sec2.appendChild(adSwitch('Hide this account', 'It looks like it doesn’t exist to everyone but admins and the owner.', S.hid === 'hidden', v => { S.hid = v ? 'hidden' : 'visible'; recompute(); }));
    panes.access.appendChild(secD(sec2, 'Verification, titles, tester access and whether the account can be seen.'));

    let pReason, pDur, pUnban, pWithdraw, lblReason, taReason, chipsEl, customEl, preview;
    const sec3 = adSec('Moderation');
    if (self) sec3.appendChild(el('div', 'ad-m', 'You can’t warn or ban your own account.'));
    else {
      sec3.appendChild(adRadios([['good', 'Good standing', 'No restrictions.', '#22c55e'], ['warn', 'Warning', 'They see your message and must acknowledge it.', '#fbbf24'], ['review', 'Review', 'Restricted while you look into it.', '#a78bfa'], ['ban', 'Ban', 'Locked out, for a time or for good.', '#ef4444']], S.status, v => { S.status = v; syncMod(); recompute(); }));
      lblReason = el('label'); taReason = el('textarea', 'ad-in'); taReason.value = S.reason; taReason.maxLength = 500; taReason.oninput = () => { S.reason = taReason.value; recompute(); };
      pReason = el('div', 'ad-f'); pReason.append(lblReason, taReason);
      chipsEl = el('div', 'ad-chips');
      [...(wasBan && u.banned_until ? [['keep', 'Keep current']] : []), ...DUR.map(d => [d[0], d[1]]), ['perm', 'Permanent'], ['custom', 'Custom…']].forEach(([k, l]) => {
        const c = el('button', 'ad-chip', l); c.type = 'button'; c.dataset.k = k; c.onclick = () => { S.dur = k; syncMod(); recompute(); }; chipsEl.appendChild(c);
      });
      const n = el('input', 'ad-in'); n.type = 'number'; n.min = '1'; n.value = S.n;
      const unit = el('select', 'ad-in'); Object.keys(UNIT_MS).forEach(k => { const o = el('option', null, k); o.value = k; o.selected = k === S.unit; unit.appendChild(o); });
      const dt = el('input', 'ad-in'); dt.type = 'datetime-local'; dt.min = toLocalInput(Date.now()); dt.title = 'Or pick an exact end date';
      n.oninput = () => { S.n = n.value; S.abs = ''; dt.value = ''; recompute(); }; unit.onchange = () => { S.unit = unit.value; S.abs = ''; dt.value = ''; recompute(); }; dt.oninput = () => { S.abs = dt.value; recompute(); };
      customEl = el('div', 'ad-custom'); customEl.append(n, unit, dt); dt.style.gridColumn = '1 / -1';
      preview = el('div', 'ad-prev'); pDur = el('div', 'ad-f'); pDur.append(el('label', null, 'Duration'), chipsEl, customEl, preview);
      const taUn = el('textarea', 'ad-in'); taUn.maxLength = 500; taUn.placeholder = 'e.g. Your ban has been lifted. Please keep the rules in mind.'; taUn.oninput = () => { S.unban = taUn.value; recompute(); };
      pUnban = el('div', 'ad-f'); pUnban.append(el('label', null, 'Message on the “restriction lifted” screen (optional)'), taUn);
      const cb = el('input'); cb.type = 'checkbox'; cb.onchange = () => { S.withdraw = cb.checked; recompute(); };
      const wl = el('label', 'ad-check'); wl.append(cb, el('span', null, 'Withdraw the pending ' + (u.notice_kind || 'notice') + ' (not acknowledged yet)')); pWithdraw = wl;
      sec3.append(pReason, pDur, pUnban, pWithdraw);
    }
    panes.mod.appendChild(secD(sec3, 'Warnings, reviews and bans are shown to the member and recorded in the activity log.'));

    // password: admins hand out a temporary one, never for themselves or another admin
    const pwBox = el('div'), sec4 = adSec('Password', pwBox);
    if (self) pwBox.appendChild(el('div', 'ad-m', 'Change your own password in Drafts, under Settings.'));
    else if (u.is_admin) pwBox.appendChild(el('div', 'ad-m', 'Another admin’s password can’t be set here.'));
    else {
      const ask = el('div', 'ad-m'), inp = el('input', 'ad-in'); inp.maxLength = 72; inp.placeholder = 'New temporary password'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', 'New temporary password');
      const gen = adBtn('Generate', 'ghost', () => { const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; inp.value = [...crypto.getRandomValues(new Uint32Array(12))].map(n => abc[n % abc.length]).join(''); });
      const set = adBtn('Set password', 'danger', () => {
        const val = inp.value;
        if (val.length < 6) { toast('Use at least 6 characters', 'err'); return; }
        adConfirm('Set a new password for @' + u.handle + '?', 'Make sure it’s really them asking. Their old password stops working and they get signed out. Copy the new one first and send it to them yourself.', 'Set password', true,
          async () => { const { error } = await sb.rpc('admin_set_password', { target: u.id, new_password: val }); if (error) throw error; inp.value = ''; ask.textContent = ''; toast('Password set'); });
      });
      const row = el('div', 'ad-row'); inp.style.flex = '1'; row.append(inp, gen, set); pwBox.append(ask, row);
      sb.from('password_requests').select('*').eq('user_id', u.id).eq('status', 'open').maybeSingle().then(({ data }) => {
        if (!data) return;
        ask.textContent = 'Asked for a new password ' + ago(data.created_at) + '. Anyone can press “Forgot password?”, so check with them first. ';
        ask.appendChild(adBtn('Dismiss request', 'ghost', async () => { const { error } = await sb.rpc('admin_dismiss_password_request', { request: data.id }); if (error) return toast(error.message, 'err'); ask.textContent = ''; toast('Request dismissed'); }));
        tabBtns.mod?.appendChild(el('i', 'mb-dot'));
      });
    }
    panes.mod.appendChild(secD(sec4, 'For someone who forgot theirs. Recorded in the activity log.'));

    function getUntil() {
      if (S.dur === 'perm') return null; if (S.dur === 'keep') return u.banned_until;
      if (S.dur === 'custom') { if (S.abs) { const t = new Date(S.abs).getTime(); return t > Date.now() ? new Date(t).toISOString() : undefined; } const n = parseFloat(S.n); return n > 0 ? new Date(Date.now() + n * UNIT_MS[S.unit]).toISOString() : undefined; }
      return new Date(Date.now() + DUR.find(d => d[0] === S.dur)[2]).toISOString();
    }
    function syncMod() {
      if (self) return; const st = S.status;
      pReason.classList.toggle('hide', st === 'good'); pDur.classList.toggle('hide', st !== 'ban');
      pUnban.classList.toggle('hide', !(st === 'good' && (wasBan || wasRev))); pWithdraw.classList.toggle('hide', !(st === 'good' && !wasBan && !wasRev && u.notice_kind));
      lblReason.textContent = st === 'ban' ? 'Reason shown to the user' : st === 'review' ? 'Note shown to the user (optional)' : 'Warning message shown to the user';
      chipsEl.querySelectorAll('.ad-chip').forEach(c => c.classList.toggle('on', c.dataset.k === S.dur)); customEl.classList.toggle('hide', S.dur !== 'custom');
    }
    if (!self) {
      const rb = adBtn('Reset profile', 'danger', () => {
        const nn = 'drafts_user_' + u.id.replace(/-/g, '').slice(0, 8);
        adConfirm('Reset this profile?', 'Username becomes @' + nn + '; display name, bio, avatar and banner are cleared. Posts stay. This can’t be undone.', 'Reset profile', true,
          async () => { const { error } = await sb.rpc('admin_reset_profile', { target: u.id }); if (error) throw error; toast('Profile reset'); await refresh(); });
      });
      const dz = el('div', 'ad-row'); dz.style.justifyContent = 'space-between'; const dt = el('div'); dt.innerHTML = '<b>Reset profile</b><div class="ad-m">Wipes username, display name, bio, avatar and banner.</div>'; dz.append(dt, rb);
      const dzs = adSec('Danger zone', dz); dzs.classList.add('danger'); panes.mod.appendChild(dzs);
    }
    const bar = el('div', 'ad-save'), dirty = el('span', 'ad-m', 'No changes'), discard = adBtn('Reset', 'ghost', () => form(u.id)), cancel = adBtn('Cancel', 'ghost', () => leave()), save = adBtn('Save changes');
    const errBox = el('div', 'ed2-err hide'); errBox.setAttribute('role', 'alert'); dirty.setAttribute('aria-live', 'polite'); discard.title = 'Revert every field to the saved values';
    dirty.style.marginRight = 'auto'; bar.append(dirty, discard, cancel, save); root.append(errBox, bar);
    function leave() { const { p } = buildPatch(); if (!Object.keys(p).length) { Route.hash = '#/members'; return; } adConfirm('Discard unsaved changes?', 'Your edits to @' + u.handle + ' have not been saved.', 'Discard', true, () => { Route.hash = '#/members'; }); }
    function busy(on) { root.classList.toggle('busy', on); save.classList.toggle('loading', on); if (on) { save.textContent = 'Saving…'; save.disabled = discard.disabled = cancel.disabled = true; } else { cancel.disabled = false; syncProfilePreview(); recompute(); } }
    function fail(m) { toast(m, 'err'); errBox.textContent = m; errBox.classList.remove('hide'); busy(false); }

    function buildPatch() {
      const p = {}, errs = [];
      const nm = S.name.trim(); if (nm && nm !== u.display_name) p.display_name = nm;
      const h = S.handle.trim().replace(/^@+/, '');
      if (h !== u.handle) { if (!/^\w{2,20}$/.test(h)) errs.push('Username must be 2–20 letters, numbers or _'); else if (users.some(x => x.id !== u.id && (x.handle || '').toLowerCase() === h.toLowerCase())) errs.push('@' + h + ' is already taken'); else p.handle = h; }
      const bioVal = String(S.bio ?? '');
      if (bioVal.length > 160) errs.push('Bio must be 160 characters or fewer');
      else if (bioVal !== (u.bio || '')) p.bio = bioVal;
      const locVal = String(S.location ?? '').trim();
      if (locVal.length > 30) errs.push('Location must be 30 characters or fewer');
      else if (locVal !== (u.location || '')) p.location = locVal;
      const rawWeb = String(S.website ?? '').trim();
      if (rawWeb.length > 92) errs.push('Website must be 92 characters or fewer');
      else {
        const normWeb = rawWeb ? webUrl(rawWeb) : '';
        if (rawWeb && !normWeb) errs.push('That website doesn’t look right');
        else if (normWeb.length > 92) errs.push('Website must be 92 characters or fewer');
        else if (normWeb !== (u.website || '')) p.website = normWeb;
      }
      const rawCol = String(S.color ?? '').trim();
      const normCol = rawCol ? (rawCol.startsWith('#') ? rawCol : '#' + rawCol).toLowerCase() : '';
      if (normCol && !/^#[0-9a-f]{6}$/.test(normCol)) errs.push('Profile accent colour must be a valid hex colour (e.g. #38bdf8)');
      else {
        const curCol = /^#[0-9a-f]{6}$/i.test((u.color || '').trim()) ? (u.color || '').trim().toLowerCase() : '#38bdf8';
        const nextCol = normCol || '#38bdf8';
        if (nextCol !== curCol) p.color = nextCol;
      }
      const nextShape = ['circle', 'rounded', 'square'].includes(String(S.avatar_shape || '').toLowerCase()) ? String(S.avatar_shape).toLowerCase() : 'circle';
      const curShape = ['circle', 'rounded', 'square'].includes(String(u.avatar_shape || '').toLowerCase()) ? String(u.avatar_shape).toLowerCase() : 'circle';
      if (nextShape !== curShape) p.avatar_shape = nextShape;
      if (S.avFile) p._pendingAvatarFile = S.avFile;
      else if (S.avRemove && (u.avatar_url || '')) p.avatar_url = '';
      if (S.bnFile) p._pendingBannerFile = S.bnFile;
      else if (S.bnRemove && (u.banner_url || '')) p.banner_url = null;
      if (S.badge.trim() !== (u.badge || '')) p.badge = S.badge.trim();
      if (S.vt !== getVerifyType(u)) { p.verify_type = S.vt; p.verified = S.vt !== 'none'; }
      if (S.plus !== !!u.is_plus) p.is_plus = S.plus;
      const aff = S.aff.replace(/^@+/, '').trim().toLowerCase(); if (aff !== (u.affiliated_handle || '')) p.affiliated_handle = aff;
      if (!u.is_admin && (S.bt === 'yes') !== !!u.is_bug_tester) p.is_bug_tester = S.bt === 'yes';
      if ((S.hid === 'hidden') !== !!u.is_hidden) p.is_hidden = S.hid === 'hidden';
      if (!self) {
        const reason = S.reason.trim(), clear = { under_review: false, is_banned: false, ban_reason: '', banned_until: '' };
        if (S.status === 'ban') {
          const until = getUntil();
          if (until === undefined) errs.push('Choose a valid ban duration');
          else if (!(wasBan && reason === (u.ban_reason || '') && iso(until) === iso(u.banned_until))) Object.assign(p, { under_review: false, is_banned: true, ban_reason: reason, banned_until: until || '', notice_kind: '', notice_text: '' });
        } else if (S.status === 'warn') {
          if (!reason) errs.push('Write the warning message first'); Object.assign(p, clear, { notice_kind: 'warning', notice_text: reason });
        } else if (S.status === 'review') {
          if (!(wasRev && reason === (u.notice_text || ''))) Object.assign(p, clear, { under_review: true, notice_kind: '', notice_text: reason });
        } else if (wasBan || wasRev) Object.assign(p, clear, { notice_kind: 'unban', notice_text: S.unban.trim() });
        else if (S.withdraw && u.notice_kind) Object.assign(p, { notice_kind: '', notice_text: '' });
      }
      return { p, errs };
    }
    function recompute() {
      if (!self && S.status === 'ban') { const t = getUntil(); preview.classList.toggle('bad', t === undefined); preview.textContent = t === undefined ? 'Enter a valid duration, or pick a future date.' : t === null ? 'Permanent: the ban never expires until you lift it.' : 'The ban ends on ' + fmtDT(t) + '.'; }
      const { p, errs } = buildPatch();
      const realKeys = Object.keys(p).filter(k => !k.startsWith('_pending'));
      const hasPendingMedia = !!(S.avFile || S.bnFile);
      const isDirty = realKeys.length > 0 || hasPendingMedia;
      dirty.textContent = isDirty ? 'Unsaved changes' : 'No changes';
      dirty.classList.toggle('on', isDirty);
      save.disabled = !isDirty;
      discard.disabled = !isDirty;
      let label = 'Save changes', tone = '';
      if (p.notice_kind === 'warning') { label = 'Send warning'; tone = 'warn'; } else if (p.is_banned === true) { label = wasBan ? 'Update ban' : 'Apply ban'; tone = 'ban'; }
      else if (p.under_review === true) { label = wasRev ? 'Update review' : 'Put under review'; tone = 'warn'; } else if (p.notice_kind === 'unban') { label = wasBan ? 'Lift ban' : 'End review'; tone = 'ok'; }
      save.textContent = label; save.dataset.tone = tone;
      if (errs && errs.length && isDirty) {
        errBox.textContent = errs[0];
        errBox.classList.remove('hide');
      } else if (!isDirty) {
        errBox.textContent = '';
        errBox.classList.add('hide');
      }
    }
    async function uploadAdminMedia(file, kindLabel) {
      if (!file) return { url: null, error: null };
      if (!file.type || !file.type.startsWith('image/') || file.size > 3e6) {
        return { url: null, error: kindLabel + ' must be an image under 3MB.' };
      }
      const ext = (file.name.split('.').pop() || 'png').replace(/\W/g, '') || 'png';
      const path = `${me.id}/admin_${kindLabel.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error } = await sb.storage.from('uploads').upload(path, file);
      if (error) return { url: null, error: error.message || ('Failed to upload ' + kindLabel) };
      const pub = sb.storage.from('uploads').getPublicUrl(path)?.data?.publicUrl;
      if (!pub) return { url: null, error: 'Upload completed but no public URL was returned.' };
      return { url: pub, error: null };
    }
    async function doSave(rawPatch) {
      errBox.classList.add('hide'); busy(true);
      const p = { ...rawPatch };
      const pendingAv = p._pendingAvatarFile;
      const pendingBn = p._pendingBannerFile;
      delete p._pendingAvatarFile;
      delete p._pendingBannerFile;
      let avUploadedUrl = null;
      if (pendingAv) {
        const upAv = await uploadAdminMedia(pendingAv, 'Avatar');
        if (upAv.error || !upAv.url) {
          return fail('Avatar upload failed (existing image kept): ' + (upAv.error || 'unknown error'));
        }
        avUploadedUrl = upAv.url;
        p.avatar_url = upAv.url;
      }
      if (pendingBn) {
        const upBn = await uploadAdminMedia(pendingBn, 'Banner');
        if (upBn.error || !upBn.url) {
          const avNote = avUploadedUrl ? ' (avatar uploaded; no profile changes saved yet)' : ' (existing banner kept)';
          return fail('Banner upload failed' + avNote + ': ' + (upBn.error || 'unknown error'));
        }
        p.banner_url = upBn.url;
      }
      if (!Object.keys(p).length) {
        busy(false);
        return;
      }
      const { error } = await sb.rpc('admin_update_profile', { target: u.id, patch: p });
      if (error) return fail(error.code === 'PGRST202' ? 'The admin_update_profile function is missing on the server.' : /duplicate|unique/i.test(error.message || '') ? 'That username is already taken.' : (error.message || 'Could not save changes'));
      // never trust a bare success: re-read the row and check every field we sent was actually stored
      const { data: row, error: vErr } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
      if (vErr || !row) { adm.flashErr = 'Saved, but the change could not be confirmed: ' + (vErr ? vErr.message : 'profile not found'); toast(adm.flashErr, 'err'); return refresh(); }
      const norm = (k, v) => k === 'banned_until' ? (v ? new Date(v).getTime() : null) : k === 'color' ? (typeof v === 'string' && v.trim() ? (v.trim().startsWith('#') ? v.trim() : '#' + v.trim()).toLowerCase() : null) : k === 'avatar_shape' ? (['circle', 'rounded', 'square'].includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : 'circle') : typeof v === 'boolean' ? v : (v === '' || v == null ? null : v);
      const bad = Object.keys(p).filter(k => typeof p[k] === 'boolean' ? !!row[k] !== p[k] : norm(k, row[k]) !== norm(k, p[k]));
      const g = profilesById[row.id]; if (g) Object.assign(g, row); else profilesById[row.id] = row;
      const curListUser = users.find(x => x.id === row.id); if (curListUser) Object.assign(curListUser, row);
      if (u.handle && row.handle && u.handle.toLowerCase() !== row.handle.toLowerCase()) delete profilesByHandle[u.handle.toLowerCase()];
      if (row.handle) profilesByHandle[row.handle.toLowerCase()] = profilesById[row.id];
      if (row.id === me.id) applyProfileRow(row);
      if (S.avPreview && S.avPreview.startsWith('blob:')) { try { URL.revokeObjectURL(S.avPreview); } catch (e) {} }
      if (S.bnPreview && S.bnPreview.startsWith('blob:')) { try { URL.revokeObjectURL(S.bnPreview); } catch (e) {} }
      S.avFile = null; S.avPreview = ''; S.avRemove = false; S.avatar_url = row.avatar_url || '';
      S.bnFile = null; S.bnPreview = ''; S.bnRemove = false; S.banner_url = row.banner_url || '';
      syncProfilePreview();
      if (bad.length) { adm.flashErr = 'The server did not save: ' + bad.join(', ') + '. Nothing was changed for those fields.'; toast(adm.flashErr, 'err'); return refresh(); }
      toast(p.notice_kind === 'warning' ? 'Warning sent to @' + u.handle : p.is_banned === true ? '@' + u.handle + ' was banned' : p.notice_kind === 'unban' ? '@' + u.handle + ' was unbanned' : p.under_review === true ? '@' + u.handle + ' was put under review' : 'Changes saved');
      adm.flash = 'Saved just now'; await refresh();
    }
    save.onclick = () => {
      const { p, errs } = buildPatch(); if (errs.length) return fail(errs[0]); if (!Object.keys(p).length) return;
      if (p.is_banned === true) return adConfirm('Ban @' + u.handle + '?', (p.banned_until ? 'Until ' + fmtDT(p.banned_until) : 'Permanently') + '. They lose access straight away and see the reason you wrote.', 'Apply ban', true, () => doSave(p));
      if (p.is_hidden === true) return adConfirm('Hide @' + u.handle + '?', 'The account, its posts, likes and follows disappear for everyone except admins and the owner. You can make it visible again at any time.', 'Hide account', true, () => doSave(p));
      doSave(p);
    };
    ed.appendChild(root); syncMod(); syncProfilePreview(); recompute(); markTab(curTab);
    if (adm.flashErr) { errBox.textContent = adm.flashErr; errBox.classList.remove('hide'); adm.flashErr = ''; }
    else if (adm.flash) { dirty.textContent = adm.flash; dirty.classList.add('ok'); adm.flash = ''; }
  }
  draw(); adm.select(cur);
}

// ---- reports
async function adReports(pane, quiet) {
  adm.tid = null;
  if (!quiet) { pane.textContent = ''; pane.appendChild(adSkel(3)); }
  const { data, error } = await sb.from('reports').select('*').order('created_at', { ascending: false }).limit(150);
  const frag = document.createDocumentFragment();
  if (error) frag.appendChild(adEmpty('Could not load reports', error.message));
  else {
    const all = data || []; setReportCount(all.filter(r => !r.resolved).length);
    const bar = el('div', 'ad-chips');
    [['open', 'Open'], ['resolved', 'Resolved']].forEach(([k, l]) => { const c = el('button', 'ad-chip' + (adm.rf === k ? ' on' : ''), l + ' ' + all.filter(r => !!r.resolved === (k === 'resolved')).length); c.type = 'button'; c.onclick = () => { adm.rf = k; adReports(pane, true); }; bar.appendChild(c); });
    frag.appendChild(bar);
    const kind = r => (r.reason || '').split(':')[0];   // group by category, not by each reporter's note
    const inSt = all.filter(r => !!r.resolved === (adm.rf === 'resolved')), reasons = [...new Set(inSt.map(kind).filter(Boolean))];
    const missing = [...new Set(inSt.map(r => r.post_id).filter(id => id && !posts.some(x => x.id === id)))];
    const older = missing.length ? (await fetchPostsByIds(missing)).data : [];
    if (adm.rr !== 'all' && !reasons.includes(adm.rr)) adm.rr = 'all';
    if (reasons.length > 1) {
      const rb = el('div', 'ad-pills');
      [['all', 'All reasons'], ...reasons.map(x => [x, x])].forEach(([k, l]) => { const c = el('button', 'ad-chip' + (adm.rr === k ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { adm.rr = k; adReports(pane, true); }; rb.appendChild(c); });
      frag.appendChild(rb);
    }
    const rows = inSt.filter(r => adm.rr === 'all' || kind(r) === adm.rr), list = el('div', 'adx-list'); frag.appendChild(list);
    if (!rows.length) frag.appendChild(adEmpty(adm.rf === 'open' ? 'All clear' : 'Nothing resolved yet', adm.rf === 'open' ? 'No reports waiting for review.' : ''));
    rows.forEach(r => {
      const post = r.post_id && (posts.find(x => x.id === r.post_id) || older.find(x => x.id === r.post_id)), tp = r.profile_id && profilesById[r.profile_id];
      const rep = profilesById[r.reporter_id], c = el('div', 'ad-post'), main = el('div', 'ad-post-b');
      const av = avatar(rep || { handle: '?', display_name: '?' }); av.onclick = null; c.append(av, main);
      const h = el('div', 'ad-post-h'); h.append(el('b', null, rep ? rep.display_name : 'Unknown'), el('span', null, who(r.reporter_id) + ' · ' + ago(r.created_at))); main.appendChild(h);
      main.appendChild(el('div', 'ad-post-sub', 'Reported a ' + (r.post_id ? 'post' : 'profile')));
      main.appendChild(el('p', 'ad-post-t', r.reason));
      const q = el('div', 'ad-quote'), subj = post ? profilesById[post.user_id] : tp;
      if (subj) { const qh = el('div', 'ad-quote-h'), qa = avatar(subj); qa.onclick = null; qh.append(qa, el('b', null, subj.display_name), el('span', null, '@' + subj.handle)); q.appendChild(qh); }
      q.appendChild(el('div', null, post ? (post.body || '(media)').slice(0, 280) : tp ? tp.bio || 'No bio' : 'This target is no longer available.'));
      if (post && post.image_url) [post.image_url, ...(post.more_images || [])].forEach(u => { const im = el('img', 'ad-img'); im.src = u; im.alt = ''; q.appendChild(im); });
      main.appendChild(q);
      const act = el('div', 'ad-act'), target = post ? post.user_id : r.profile_id;
      act.appendChild(adBtn('View', 'ghost', () => { if (post) openPostDetail(post.id); else if (tp) openProfile(tp.handle); }));
      if (target && profilesById[target]) act.appendChild(adBtn('Moderate user', 'ghost', () => openAdmin('members', target)));
      act.appendChild(adBtn(r.resolved ? 'Reopen' : 'Resolve', '', async () => { const { error: e0 } = await sb.from('reports').update({ resolved: !r.resolved }).eq('id', r.id); if (e0) return toast(e0.message || 'Could not update the report', 'err'); toast(r.resolved ? 'Report reopened' : 'Report resolved'); adReports(pane, true); }));
      if (post) {
        if (canAdminEditPost(post)) act.append(adBtn('Edit', 'ghost', () => openAdminPostEditor(post, () => adReports(pane, true))));
        act.append(adBtn('Delete post', 'danger', () => adConfirm('Delete this post?', 'The post is removed for everyone and this report is marked as resolved.', 'Delete post', true,
          async () => { const { error: e1 } = await sb.from('posts').delete().eq('id', post.id); if (e1) throw e1; const { error: e2 } = await sb.from('reports').update({ resolved: true }).eq('id', r.id); if (e2) toast('Post deleted, but the report could not be marked resolved', 'err'); else toast('Post deleted'); load(); adReports(pane, true); })));
      }
      main.appendChild(act); list.appendChild(c);
    });
  }
  pane.textContent = ''; pane.appendChild(frag); adTabs();
}

function formatUnknownAuditAction(act) {
  if (!act || typeof act !== 'string') return 'performed an administrative action';
  const cleaned = act.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.toLowerCase() : 'performed an administrative action';
}

function formatAuditVal(v) {
  if (v === null || v === undefined || v === '') return 'None';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'object') {
    try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
  }
  return String(v);
}

function humanizeAuditField(k) {
  return String(k || '').replace(/[._-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
}

function auditRow(r, rel) {
  const rec = r && typeof r === 'object' ? r : {};
  const dt = rec.details && typeof rec.details === 'object' ? rec.details : {};
  const actKey = typeof rec.action === 'string' ? rec.action : '';
  const actLabel = Object.prototype.hasOwnProperty.call(AUD, actKey) ? AUD[actKey] : formatUnknownAuditAction(actKey);

  const hasActor = rec.actor !== null && rec.actor !== undefined && rec.actor !== '';
  const actorProf = hasActor && profilesById && profilesById[rec.actor] ? profilesById[rec.actor] : null;
  const actorHandle = actorProf && actorProf.handle ? '@' + actorProf.handle : (hasActor ? 'a deleted account' : 'System');

  const hasTarget = rec.target !== null && rec.target !== undefined && rec.target !== '';
  const targetProf = hasTarget && profilesById && profilesById[rec.target] ? profilesById[rec.target] : null;
  const targetHandle = targetProf && targetProf.handle ? '@' + targetProf.handle : (hasTarget ? 'a deleted account' : '');

  const tone = /ban/.test(actKey) ? 'ban' : /maintenance_off|restore|unhid/.test(actKey) ? 'ok' : /warn|review|maint/.test(actKey) ? 'warn' : '';

  const row = el('div', 'ad-card ad-log');
  const head = el('div', 'ad-log-head');
  const dot = el('i', 'ad-dot ' + tone);
  dot.setAttribute('aria-hidden', 'true');

  const actorWrap = el('span', 'ad-log-actor');
  if (actorProf) {
    const avNode = el('span', 'avatar');
    avatar(actorProf, avNode, false);
    actorWrap.appendChild(avNode);
  }
  const actorTxt = el('span');
  actorTxt.textContent = actorHandle;
  actorWrap.appendChild(actorTxt);

  const actionSpan = el('span');
  actionSpan.textContent = actLabel;

  const titleLine = el('div', 'ad-t ad-log-title');
  titleLine.append(actorWrap, actionSpan);
  if (targetHandle) {
    const targetSpan = el('span', 'ad-log-target');
    targetSpan.textContent = targetHandle;
    titleLine.appendChild(targetSpan);
  }

  const timeText = rec.created_at ? (rel ? ago(rec.created_at) : fmtDT(rec.created_at)) : 'Unknown time';
  const summaryNote = [
    dt.ban_reason || dt.notice_text || '',
    dt.banned_until ? 'until ' + fmtDT(dt.banned_until) : ''
  ].filter(Boolean).join(' · ');

  const metaLine = el('div', 'ad-m ad-log-meta');
  const timeSpan = el('span');
  timeSpan.textContent = timeText;
  if (rec.created_at) timeSpan.title = fmtDT(rec.created_at);
  metaLine.appendChild(timeSpan);
  if (summaryNote) {
    const noteSpan = el('span');
    noteSpan.textContent = '· ' + summaryNote;
    metaLine.appendChild(noteSpan);
  }

  const mainCol = el('div', 'ad-log-main');
  mainCol.append(titleLine, metaLine);

  // Build expandable detail panel content
  const panel = el('div', 'ad-log-panel');
  panel.hidden = true;
  let hasDetails = false;

  const addKV = (grid, label, val) => {
    const kEl = el('div', 'ad-log-k');
    kEl.textContent = label;
    const vEl = el('div', 'ad-log-v');
    vEl.textContent = formatAuditVal(val);
    grid.append(kEl, vEl);
  };

  if (actKey === 'post.edit_body') {
    const postId = dt.post_id ?? dt.postId ?? dt.id ?? rec.post_id ?? '';
    const beforeVal = dt.before ?? dt.old_body ?? dt.previous_body ?? dt.old_value ?? dt.from;
    const afterVal = dt.after ?? dt.new_body ?? dt.updated_body ?? dt.new_value ?? dt.to;
    const grid = el('div', 'ad-log-grid');
    addKV(grid, 'Post ID', postId !== '' && postId !== null && postId !== undefined ? String(postId) : 'Not recorded');
    panel.appendChild(grid);

    const diff = el('div', 'ad-log-diff');
    const bBox = el('div', 'ad-log-box');
    const bLbl = el('span', 'ad-log-box-lbl');
    bLbl.textContent = 'Before';
    const bPre = el('pre', 'ad-log-box-txt');
    bPre.textContent = beforeVal !== undefined && beforeVal !== null && beforeVal !== '' ? formatAuditVal(beforeVal) : 'No previous body recorded';
    bBox.append(bLbl, bPre);

    const aBox = el('div', 'ad-log-box');
    const aLbl = el('span', 'ad-log-box-lbl');
    aLbl.textContent = 'After';
    const aPre = el('pre', 'ad-log-box-txt');
    aPre.textContent = afterVal !== undefined && afterVal !== null && afterVal !== '' ? formatAuditVal(afterVal) : 'No updated body recorded';
    aBox.append(aLbl, aPre);

    diff.append(bBox, aBox);
    panel.appendChild(diff);
    hasDetails = true;
  } else if (actKey === 'profile.update' || actKey === 'profile_edit') {
    const changesObj = dt.changes && typeof dt.changes === 'object' && !Array.isArray(dt.changes) ? dt.changes : null;
    const fieldsArr = Array.isArray(dt.fields) ? dt.fields : (Array.isArray(dt.changed_fields) ? dt.changed_fields : null);
    const oldObj = dt.old && typeof dt.old === 'object' ? dt.old : (dt.before && typeof dt.before === 'object' ? dt.before : (dt.previous && typeof dt.previous === 'object' ? dt.previous : null));
    const newObj = dt.new && typeof dt.new === 'object' ? dt.new : (dt.after && typeof dt.after === 'object' ? dt.after : (dt.updated && typeof dt.updated === 'object' ? dt.updated : null));

    const entries = [];
    if (changesObj) {
      Object.keys(changesObj).forEach(k => {
        const c = changesObj[k];
        if (c && typeof c === 'object' && ('old' in c || 'new' in c || 'from' in c || 'to' in c || 'before' in c || 'after' in c)) {
          entries.push({
            field: k,
            oldVal: 'old' in c ? c.old : ('from' in c ? c.from : c.before),
            newVal: 'new' in c ? c.new : ('to' in c ? c.to : c.after)
          });
        } else {
          entries.push({ field: k, oldVal: undefined, newVal: c });
        }
      });
    } else if (oldObj || newObj) {
      const keys = Array.from(new Set([...Object.keys(oldObj || {}), ...Object.keys(newObj || {})]));
      keys.forEach(k => {
        const oV = oldObj ? oldObj[k] : undefined;
        const nV = newObj ? newObj[k] : undefined;
        if (formatAuditVal(oV) !== formatAuditVal(nV) || oV !== undefined || nV !== undefined) {
          entries.push({ field: k, oldVal: oV, newVal: nV });
        }
      });
    } else if (fieldsArr && fieldsArr.length) {
      fieldsArr.forEach(k => entries.push({ field: String(k), oldVal: undefined, newVal: undefined }));
    }

    if (entries.length) {
      const chgList = el('div', 'ad-log-changes');
      entries.forEach(item => {
        const card = el('div', 'ad-log-chg');
        const fEl = el('div', 'ad-log-chg-f');
        fEl.textContent = humanizeAuditField(item.field);
        const vEl = el('div', 'ad-log-chg-vals');
        const hasOld = item.oldVal !== undefined;
        const hasNew = item.newVal !== undefined;
        if (hasOld || hasNew) {
          const oldSpan = el('span');
          oldSpan.textContent = 'Old: ';
          const oldB = el('b');
          oldB.textContent = hasOld ? formatAuditVal(item.oldVal) : 'Not recorded';
          const sepSpan = el('span');
          sepSpan.textContent = '  →  New: ';
          const newB = el('b');
          newB.textContent = hasNew ? formatAuditVal(item.newVal) : 'Not recorded';
          vEl.append(oldSpan, oldB, sepSpan, newB);
        } else {
          vEl.textContent = 'Updated';
        }
        card.append(fEl, vEl);
        chgList.appendChild(card);
      });
      panel.appendChild(chgList);
      hasDetails = true;
    }
  }

  if (!hasDetails) {
    const skipKeys = new Set(['post_id', 'postId', 'before', 'after', 'old_body', 'new_body', 'previous_body', 'updated_body', 'changes', 'old', 'new', 'previous', 'updated', 'fields', 'changed_fields']);
    const grid = el('div', 'ad-log-grid');
    let added = 0;
    Object.keys(dt).forEach(k => {
      if (skipKeys.has(k)) return;
      const v = dt[k];
      if (v === undefined || v === null || v === '') return;
      let lbl = humanizeAuditField(k);
      let valStr = formatAuditVal(v);
      if (k === 'banned_until' && v) valStr = fmtDT(v);
      if (k === 'ban_reason') lbl = 'Ban reason';
      if (k === 'notice_text') lbl = 'Notice';
      if (k === 'reason') lbl = 'Reason';
      addKV(grid, lbl, valStr);
      added += 1;
    });
    if (rec.created_at) {
      addKV(grid, 'Timestamp', fmtDT(rec.created_at));
      added += 1;
    }
    if (actorHandle) {
      addKV(grid, 'Admin', actorHandle);
      added += 1;
    }
    if (targetHandle) {
      addKV(grid, 'Target', targetHandle);
      added += 1;
    }
    if (added > 0) {
      panel.appendChild(grid);
      hasDetails = true;
    }
  }

  if (!hasDetails) {
    const emptyNote = el('div', 'ad-m');
    emptyNote.textContent = 'No additional details recorded for this entry.';
    panel.appendChild(emptyNote);
  }

  const togBtn = el('button', 'ad-log-tog');
  togBtn.type = 'button';
  togBtn.setAttribute('aria-expanded', 'false');
  const chev = el('span', 'ad-log-chev');
  chev.textContent = '▸';
  chev.setAttribute('aria-hidden', 'true');
  const togLbl = el('span');
  togLbl.textContent = 'Details';
  togBtn.append(chev, togLbl);

  const setExpanded = open => {
    const isOpen = Boolean(open);
    panel.hidden = !isOpen;
    togBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    togLbl.textContent = isOpen ? 'Hide' : 'Details';
    row.classList.toggle('is-open', isOpen);
  };

  togBtn.addEventListener('click', e => {
    e.stopPropagation();
    setExpanded(panel.hidden);
  });

  row.classList.add('expandable');
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-expanded', 'false');
  const origSetExp = setExpanded;
  const syncExp = open => {
    origSetExp(open);
    row.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
  };
  togBtn.onclick = null;
  togBtn.addEventListener('click', e => {
    e.stopPropagation();
    syncExp(panel.hidden);
  });
  row.addEventListener('click', () => {
    syncExp(panel.hidden);
  });
  row.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target && e.target.closest('button')) return;
      e.preventDefault();
      syncExp(panel.hidden);
    }
  });

  head.append(dot, mainCol, togBtn);
  row.append(head, panel);
  return row;
}
const AUD_GROUPS = [['all', 'All', null], ['mod', 'Moderation', ['ban', 'under_review', 'warning', 'restore']],
  ['acct', 'Accounts', ['profile_edit', 'reset_profile', 'verification', 'bug_tester_on', 'bug_tester_off', 'hidden', 'unhidden']], ['site', 'Site', ['maintenance_on', 'maintenance_off', 'posting_locked', 'posting_unlocked']]];
async function adActivity(pane) {
  adm.tid = null; adm.af = adm.af || 'all'; pane.textContent = ''; pane.appendChild(adSkel(4));
  const PAGE = 50, chips = el('div', 'ad-chips'), list = el('div', 'adx-list'), foot = el('div', 'adx-foot'); 
  AUD_GROUPS.forEach(([k, l]) => { const c = el('button', 'ad-chip' + (adm.af === k ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { adm.af = k; adActivity(pane); }; chips.appendChild(c); });
  let from = 0;
  const load = async () => {
    const keys = AUD_GROUPS.find(g => g[0] === adm.af)[2];
    let q = sb.from('audit_log').select('*').order('id', { ascending: false }); if (keys) q = q.in('action', keys);
    const { data, error } = await q.range(from, from + PAGE - 1), got = data || [];
    pane.textContent = ''; pane.append(chips, list, foot); foot.textContent = '';
    if (error) { list.textContent = ''; list.appendChild(adEmpty('Could not load activity', error.message)); return; }
    got.forEach(r => list.appendChild(auditRow(r))); from += got.length;
    if (!from) list.appendChild(adEmpty(adm.af === 'all' ? 'Nothing logged yet' : 'No matching activity', adm.af === 'all' ? 'Admin actions will show up here.' : 'Try another filter.'));
    if (got.length === PAGE) { const b = adBtn('Load more', 'ghost', async () => { b.disabled = true; await load(); }); foot.appendChild(b); }
  };
  await load();
}

// ---- site: maintenance + announcement banner
async function adSite(pane) {
  adm.tid = null; pane.textContent = ''; pane.appendChild(adSkel(2));
  await Promise.all([loadMaint(), loadAnnouncement()]);
  const msg = el('textarea', 'ad-in'); msg.maxLength = 200; msg.placeholder = 'Optional message, e.g. Back around 22:00.'; msg.value = maint.msg;
  const mb = el('div', 'ad-act');
  const set = async on => { if (await setMaintenance(on, msg.value.trim())) adSite(pane); };
  const sw = adSwitch('Maintenance mode', 'Everyone except admins sees a maintenance screen. Admins keep full access and see a banner.', maint.on, v => {
    sw.querySelector('input').checked = maint.on;   // only moves once the change is saved
    if (v) adConfirm('Turn on maintenance mode?', 'Everyone except admins will be locked out until you turn it off.', 'Turn on', true, () => set(true)); else set(false);
  });
  if (maint.on) mb.appendChild(adBtn('Save message', '', () => set(true)));
  const m = adSec('Maintenance', sw, adField('Message shown to users', msg), mb);
  const lock = async on => {
    const { error } = await sb.from('site_state').update({ posting_locked: on, updated_at: new Date().toISOString(), updated_by: me.id }).eq('id', 1);
    if (error) return toast(error.message, 'err');
    toast(on ? 'Only admins can post now' : 'Everyone can post again'); adSite(pane);
  };
  const ls = adSwitch('Only admins can post', 'Everyone else can still read, like and message, but can’t post, reply or repost. Their scheduled posts wait until you turn this off.', maint.locked, v => {
    ls.querySelector('input').checked = maint.locked;
    if (v) adConfirm('Limit posting to admins?', 'Nobody else will be able to post, reply or repost until you turn it off.', 'Turn on', true, () => lock(true)); else lock(false);
  });
  const p = adSec('Posting', ls);
  const ta = el('textarea', 'ad-in'); ta.maxLength = 300; ta.placeholder = 'e.g. Short downtime tonight at 22:00 for updates.';
  const kind = el('select', 'ad-in'); [['info', 'Info'], ['important', 'Important']].forEach(([v, l]) => { const o = el('option', null, l); o.value = v; kind.appendChild(o); });
  const pv = el('div', 'ann-bar adx-pv'), syncPv = () => { const v = ta.value.trim(); pv.className = 'ann-bar adx-pv' + (kind.value === 'important' ? ' important' : '') + (v ? '' : ' empty'); pv.textContent = v || 'Your message appears here'; };
  ta.oninput = syncPv; kind.onchange = syncPv; syncPv();
  const go = adBtn('Publish banner', '', async () => {
    const v = ta.value.trim(); if (!v) return; go.disabled = true;
    await sb.from('announcements').update({ active: false }).eq('active', true);
    const { error } = await sb.from('announcements').insert({ body: v, kind: kind.value, created_by: me.id });
    go.disabled = false; if (error) return toast(error.message, 'err'); toast('Banner published'); await loadAnnouncement(); adSite(pane);
  });
  const a = adSec('Announcement banner', el('p', 'ad-m', 'Shown at the top of everyone’s feed until they dismiss it.'));
  if (annCur) { const q = el('div', 'ad-quote', annCur.body); a.append(adField('Live now', q), adBtn('Take it down', 'danger', async () => { const { error } = await sb.from('announcements').update({ active: false }).eq('active', true); if (error) return toast(error.message, 'err'); toast('Banner removed'); await loadAnnouncement(); adSite(pane); })); }
  const g = el('div', 'ad-grid'); g.style.marginTop = '14px'; g.append(adField('New message', ta), adField('Style', kind)); a.append(g, adField('Preview', pv), go);
  pane.textContent = ''; pane.append(m, p, a);
}


// ===== shell and routing =====
const ticketsUrl = id => '../tickets/' + (id || '');
function openAdmin(tab = 'overview', id = '') {
  if (tab === 'tickets') { location.href = ticketsUrl(id); return; }
  Route.hash = '#/' + tab + (id ? '/' + id : '');
}
function showAdmin(tab, id) {
  const same = adm.tab === tab;
  adm.tab = tab; intro(); adTabs(); adCrumb(tab, id);
  document.title = (ADX_META[tab] || ADX_META.overview)[0] + ' · Drafts Admin';
  const live = { overview: 1, reports: 1 };
  admHook = t => { adTabs(); if (live[adm.tab] && (!t || t === adm.tab || adm.tab === 'overview')) { $('adBody').classList.add('ad-quiet'); ADM_VIEWS[adm.tab]($('adBody'), adm.id, true); } };
  if (same && tab === 'members' && adm.select) { adm.id = id; adm.select(id); return; }
  adm.select = null; adm.id = id; window.scrollTo(0, 0);
  // a fresh pane for each page: a slow load from the page you just left then has nowhere visible to draw
  const bd = $('adBody').cloneNode(false); bd.classList.remove('ad-quiet'); $('adBody').replaceWith(bd);
  ADM_VIEWS[tab](bd, id, false);
}
function route() {
  const [, tab, id] = Route.hash.replace(/^#/, '').split('/');
  if (tab === 'tickets') return location.replace(ticketsUrl(id));
  showAdmin(ADM_TABS.some(t => t[0] === tab) ? tab : 'overview', id || '');
}

(async () => {
  const allowed = u => !!u.is_admin, denied = 'This area is for Drafts admins.';
  if (!(await enter(allowed, denied))) return;
  await Promise.all([load(), counts(), loadMaint(), loadAnnouncement()]);
  { const mw = $('adMe'); const av = avatar(me); av.onclick = null; const t = el('div', 'adx-me-t'); t.append(el('b', null, me.display_name || me.handle), el('small', null, '@' + me.handle)); mw.append(av, t); }
  $('adRefresh').onclick = async () => { const b = $('adRefresh'); if (b.classList.contains('spin')) return; b.classList.add('spin'); await Promise.all([load(), counts(), loadMaint(), loadAnnouncement()]); adm.select = null; const t = adm.tab; adm.tab = ''; showAdmin(t, adm.id); b.classList.remove('spin'); };
  document.body.classList.add('ready', 'boot'); setTimeout(() => document.body.classList.remove('boot'), 1500);
  addEventListener('hashchange', route); route();
  watchAccess(allowed, denied);
  sb.channel('admin-live').on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => counts().then(() => admHook && admHook('reports')))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, () => counts().then(() => admHook && admHook('tickets'))).subscribe();
})();
