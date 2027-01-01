const DRAFTS_LOGO = `
  <svg class="brand-logo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--accent)">
    <path d="M12 20h9"/>
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
  </svg>
`;
document.querySelectorAll('[data-brand-slot]').forEach(slot => slot.innerHTML = DRAFTS_LOGO);

const SUPABASE_URL = "https://pajasltjgebggwwlsjkb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_W0dEG2qWME1eUQq3ecTGYA_HruwYkEn";
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
const el = (t,c,x) => { const e=document.createElement(t); if(c)e.className=c; if(x!=null)e.textContent=x; return e; };

let me=null, posts=[], likes=[], follows=[], profilesById={}, profilesByHandle={};
let view={t:'all'}, profileTab='posts', detailSubView='replies';
const pendingNew = new Set();
let replyTo=null, quoteTarget=null, pending=null, modalPending=null, signup=false, timer=null;

const LOCAL_META_KEY = 'drafts_post_meta_v1';
function getLocalMeta() {
  try { return JSON.parse(localStorage.getItem(LOCAL_META_KEY) || '{}'); } catch { return {}; }
}
function setLocalMeta(postId, meta) {
  const m = getLocalMeta();
  m[postId] = { ...(m[postId] || {}), ...meta };
  localStorage.setItem(LOCAL_META_KEY, JSON.stringify(m));
}
function getRepostOfId(p) {
  return p.repost_of_id || getLocalMeta()[p.id]?.repost_of_id || null;
}
function getQuoteOfId(p) {
  return p.quote_of_id || getLocalMeta()[p.id]?.quote_of_id || null;
}

const BADGE_PATH = "M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.96-3.96-1.02-1.02-2.6-1.42-3.96-.96-.64-1.3-1.87-2.19-3.34-2.19s-2.7.89-3.33 2.2c-1.39-.46-2.9-.2-3.96.96-1.02 1.02-1.42 2.6-.96 3.96-1.3.64-2.19 1.87-2.19 3.34s.89 2.7 2.2 3.33c-.46 1.39-.2 2.9.96 3.96 1.02 1.02 2.6 1.42 3.96.96.64 1.3 1.87 2.19 3.34 2.19s2.7-.89 3.33-2.2c1.39.46 2.9.2 3.96-.96 1.02-1.02 1.42-2.6.96-3.96 1.3-.63 2.19-1.86 2.19-3.33zM9.74 15.92l-3.17-3.17 1.41-1.41 1.76 1.76 4.41-4.41 1.41 1.41-5.82 5.82z";

const BADGE_OUTER = BADGE_PATH.split("z")[0] + "z"; // outline only, the tick is drawn separately
const ICONS = {
  badgeBlue: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1d9bf0" d="${BADGE_OUTER}"/><path d="M8.3 12.4l2.5 2.5 4.9-5.3" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  badgeGold: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f4b400" d="${BADGE_OUTER}"/><path d="M8.3 12.4l2.5 2.5 4.9-5.3" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  heart: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  heartFill: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  reply: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  repost: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  quote: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
  trash: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  calendar: `<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  arrowLeft: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`
};

const ACCENTS = [['blue','Blue','#38bdf8'],['ocean','Ocean','#0284c7'],['cyan','Cyan','#06b6d4'],['teal','Teal','#14b8a6'],['emerald','Emerald','#10b981'],['green','Green','#22c55e'],['lime','Lime','#84cc16'],['yellow','Yellow','#eab308'],['amber','Amber','#f59e0b'],['orange','Orange','#f97316'],['coral','Coral','#ff6b57'],['red','Red','#ef4444'],['rose','Rose','#f43f5e'],['pink','Pink','#ec4899'],['fuchsia','Fuchsia','#d946ef'],['purple','Purple','#a855f7'],['violet','Violet','#8b5cf6'],['indigo','Indigo','#6366f1'],['slate','Slate','#94a3b8'],['sand','Sand','#c08a5b']];
function applyThemeState() {
  const savedBase = localStorage.getItem('drafts_theme') || localStorage.getItem('theme') || 'blue';
  const savedAccent = localStorage.getItem('drafts_accent') || 'blue';
  const html = document.documentElement;

  html.removeAttribute('data-theme');
  html.removeAttribute('data-accent');

  if (savedBase === 'light') {
    html.setAttribute('data-theme', 'light');
  } else if (savedBase === 'dark') {
    html.setAttribute('data-theme', 'dark');
  }

  if (savedAccent && savedAccent !== 'blue') {
    html.setAttribute('data-accent', savedAccent);
  }

  document.querySelectorAll('#themeSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === savedBase));
  const A = ACCENTS.find(a => a[0] === savedAccent); if ($('accName') && A) $('accName').textContent = A[1];
  const mo = (localStorage.getItem('drafts_motion') ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on')) === 'off', cp = localStorage.getItem('drafts_compact') === 'on';
  html.toggleAttribute('data-nomotion', mo); html.toggleAttribute('data-compact', cp);
  if ($('optMotion')) { $('optMotion').checked = mo; $('optCompact').checked = cp; }
  document.querySelectorAll('#accentSwatches .swatch-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.swatch === savedAccent);
  });
}

function setBaseTheme(val) {
  localStorage.setItem('drafts_theme', val);
  localStorage.setItem('theme', val === 'light' ? 'light' : 'dark');
  applyThemeState();
}

function setAccentColor(val) {
  localStorage.setItem('drafts_accent', val);
  applyThemeState();
}

(function () { const g = $('accentSwatches'); ACCENTS.forEach(([k, n, c]) => { const b = el('button', 'swatch-btn'); b.type = 'button'; b.dataset.swatch = k; b.title = n; b.style.background = c; b.onclick = () => setAccentColor(k); g.appendChild(b); }); })();
applyThemeState();

function forgetAccount(id) {   // drop an account from the switcher once its session is gone
  try { const a = JSON.parse(localStorage.getItem('accts')) || {}; delete a[id]; localStorage.setItem('accts', JSON.stringify(a)); } catch (e) {}
}
// clears everything that belongs to the signed-in person, so the next account on this device starts clean
function resetSession() {
  view = { t: 'all' }; profileTab = 'posts'; liveRendered = false; shownPage = '';
  posts = []; likes = []; follows = []; extraPosts.clear(); threadTried.clear(); pendingNew.clear();
  replyTo = null; quoteTarget = null; expandedPosts.clear(); srvNotifs = []; srvNotifOk = false;
  setAttachment(false, null); setAttachment(true, null);
  $('txt').value = ''; $('modalTxt').value = ''; updateQuotePreviews(); syncSend(false);
  $('feed').textContent = ''; document.title = 'Drafts';
}

async function logoutUser() {
  clearTimeout(timer);
  if (me) forgetAccount(me.id);
  closeSettings();
  closeCompose();
  try {
    if ($('editD')?.open) $('editD').close();
    adminHide();
  } catch (_) {}

  try {
    await sb.auth.signOut({ scope: 'local' });
  } catch (_) {
    try { await sb.auth.signOut(); } catch (_) {}
  }

  Object.keys(localStorage).forEach(k => {
    if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
      localStorage.removeItem(k);
    }
  });

  me = null; booted = false;
  resetSession();
  Route.replace('');
  clearInterval(modTick); modSig = '';
  $('banView').classList.add('hide');
  setSignup(false);
  $('aPass').value = '';
  $('aPass').type = 'password'; $('aShow').textContent = 'Show';
  $('aErr').textContent = '';
  showAuth(true);
}

function getVerifyType(p) {
  if (!p) return 'none';
  if (p.verify_type === 'gold' || p.verify_type === 'blue') return p.verify_type;
  return p.verified ? 'blue' : 'none';
}

function verifyBadgeEl(p) {
  if (!p || p.show_badge === false) return null;
  const vt = getVerifyType(p) === 'none' && p.is_plus ? 'blue' : getVerifyType(p);
  if (vt === 'none') return null;
  const s = el('span', 'check check-' + (vt === 'gold' ? 'gold' : 'blue'));
  s.title = vt === 'gold' ? 'Verified organization' : 'Verified';
  s.innerHTML = vt === 'gold' ? ICONS.badgeGold : ICONS.badgeBlue;
  return s;
}

function affiliatedEl(p) {
  const raw = (p?.affiliated_handle || '').replace(/^@+/, '').trim().toLowerCase();
  if (!raw) return null;
  const target = profilesByHandle[raw];
  const mark = el('span', 'aff-avatar-only');
  mark.title = `Affiliated with @${raw}`;
  if (target?.avatar_url) {
    mark.style.backgroundImage = `url("${target.avatar_url}")`;
  } else {
    mark.textContent = (target?.display_name || raw)[0].toUpperCase();
  }
  mark.onclick = e => { e.stopPropagation(); openProfile(raw); };
  return mark;
}

const DEFAULT_AVATAR = `#cfd9de url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='%23657786'%3E%3Ccircle cx='50' cy='39' r='18'/%3E%3Cpath d='M16 100c0-24 15-37 34-37s34 13 34 37z'/%3E%3C/g%3E%3C/svg%3E") center / cover`;

function avatar(p, node, big=false) {
  const safeP = p || { display_name: '?', handle: '' };
  const a = node || el('div', big ? 'profile-avatar' : 'avatar');
  if (!node) a.className = big ? 'profile-avatar' : 'avatar';
  a.dataset.shape = safeP.avatar_shape || 'circle';
  if (safeP.avatar_url) {
    a.style.backgroundImage = `url("${safeP.avatar_url}")`;
    a.textContent = '';
  } else {
    a.style.background = DEFAULT_AVATAR;
    a.style.boxShadow = '';
    a.textContent = '';
  }
  if (!big && safeP.handle) {
    a.onclick = e => { e.stopPropagation(); openProfile(safeP.handle); };
  }
  return a;
}

function nameLine(p) {
  const safeP = p || { display_name: 'Unknown', handle: 'unknown' };
  const wrap = el('div','post-header');
  const n = el('span','name', safeP.display_name);
  n.onclick = e => { e.stopPropagation(); if (safeP.handle) openProfile(safeP.handle); };
  wrap.appendChild(n);
  const vb = verifyBadgeEl(safeP);
  if (vb) wrap.appendChild(vb);
  const aff = affiliatedEl(safeP);
  if (aff) wrap.appendChild(aff);
  if (safeP.badge) wrap.appendChild(el('span','badge', safeP.badge));
  wrap.appendChild(el('span','handle', '@'+safeP.handle));
  return wrap;
}

function ago(t) {
  const s = (Date.now()-new Date(t))/1000;
  if (s<60) return 'now';
  if (s<3600) return Math.floor(s/60)+'m';
  if (s<86400) return Math.floor(s/3600)+'h';
  const d = new Date(t);
  return d.toLocaleDateString('en-US', d.getFullYear() === new Date().getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatFullTime(t) {
  const d = new Date(t);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' · ' +
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

let booted = false, liveCh = null, modTick = null, modSig = '';

// which full-screen notice (if any) this profile has to see: 'ban' | 'warning' | 'unban' | null
function modKind(p) {
  if (!p) return null;
  if (isCurrentlyBanned(p)) return 'ban';
  if (p.under_review) return 'review';
  if (p.notice_kind === 'warning') return 'warning';
  if (p.notice_kind === 'unban' || p.is_banned) return 'unban'; // lifted by an admin, or a timed ban that ran out
  return null;
}

async function syncModeration() {
  if (!me) return;
  const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
  if (data) applyProfileRow(data);
}
async function banGuard() {
  if (!me) return true;
  const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
  const k = modKind(data);
  if (k) { me = { ...me, ...data }; showModScreen(data, k); return true; }
  return false;
}
function applyProfileRow(row) {
  me = { ...me, ...row };
  if ($('admBtn')) $('admBtn').classList.toggle('hide', !(me.is_admin || me.is_bug_tester));
  applyOfficial();
  const k = modKind(me);
  if (k) showModScreen(me, k);
  else if (!$('banView').classList.contains('hide')) boot(me.id);
}
setInterval(() => { if (me) syncModeration(); }, 20000);

const MOD_ICONS = {
  ban: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>',
  warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  unban: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>'
};
MOD_ICONS.review = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const MOD_COPY = {
  warning: { pill: 'Official warning', title: 'You’ve received a warning', lead: 'A moderator reviewed your account and left you a warning. It isn’t a ban, but further violations can lead to a suspension.', rl: 'Message from the moderators', ack: 'I have read and understood this warning', btn: 'I understand, continue' },
  unban: { pill: 'Restriction lifted', title: 'Welcome back', lead: 'Your account is active again. Please keep the community rules in mind so it stays that way.', rl: 'Note from the moderators', ack: 'I understand and will follow the rules', btn: 'Back to Drafts' }
};

function showModScreen(p, kind) {
  try { closeCompose(); closeSettings(); } catch (e) {}
  $('authView').classList.add('hide');
  $('appView').classList.add('hide');
  const v = $('banView');
  const sig = [kind, p.ban_reason, p.banned_until, p.notice_kind, p.notice_text].join('|');
  const fresh = v.classList.contains('hide') || modSig !== sig;
  v.classList.remove('hide', 'leaving');
  v.dataset.kind = kind;
  if (!fresh) return;
  modSig = sig;
  clearInterval(modTick);

  const permanent = kind === 'ban' && !p.banned_until;
  const copy = MOD_COPY[kind];
  $('modIcon').innerHTML = MOD_ICONS[kind];
  $('modErr').textContent = '';
  $('modAckCb').checked = false;
  $('modContinue').disabled = true;
  $('modContinue').textContent = copy ? copy.btn : '';

  if (kind === 'ban') {
    $('modPill').textContent = permanent ? 'Permanent ban' : 'Temporary ban';
    $('modTitle').textContent = 'Your account is suspended';
    $('modLead').textContent = permanent
      ? 'You can no longer post, reply or interact on Drafts with this account.'
      : 'You can’t post, reply or interact on Drafts until this suspension ends. You’ll get back in automatically.';
    $('modReasonLbl').textContent = 'Reason from the moderators';
    $('modReasonTxt').textContent = p.ban_reason || 'No reason was provided.';
    $('modReason').classList.remove('hide');
    $('modAck').classList.add('hide'); $('modContinue').classList.add('hide');
    $('modFoot').classList.remove('hide');
    $('modFoot').innerHTML = 'This restriction was applied by the Drafts moderators.<br>If you think this is a mistake, please contact an admin.';
    $('modTime').classList.toggle('hide', permanent);
    if (!permanent) {
      $('modUntil').textContent = 'Ends ' + new Date(p.banned_until).toLocaleString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      const end = new Date(p.banned_until).getTime();
      const tick = () => {
        const ms = end - Date.now();
        if (ms <= 0) { clearInterval(modTick); syncModeration(); return; }
        const s = Math.floor(ms / 1000);
        const set = (id, n) => { $(id).textContent = String(n).padStart(2, '0'); };
        set('cdD', Math.floor(s / 86400)); set('cdH', Math.floor(s % 86400 / 3600)); set('cdM', Math.floor(s % 3600 / 60)); set('cdS', s % 60);
      };
      tick(); modTick = setInterval(tick, 1000);
    }
  } else if (kind === 'review') {
    $('modPill').textContent = 'Under review';
    $('modTitle').textContent = 'Your account is under review';
    $('modLead').textContent = 'Your account is temporarily deactivated because of activity that may violate the rules of Drafts.';
    $('modReasonLbl').textContent = 'Note from the moderators';
    $('modReasonTxt').textContent = p.notice_text || '';
    $('modReason').classList.toggle('hide', !p.notice_text);
    $('modTime').classList.add('hide');
    $('modAck').classList.add('hide'); $('modContinue').classList.add('hide');
    $('modFoot').classList.remove('hide');
    $('modFoot').textContent = 'A moderator is looking into your account. You’ll get back in once the review is finished.';
  } else {
    $('modPill').textContent = copy.pill;
    $('modTitle').textContent = copy.title;
    $('modLead').textContent = copy.lead;
    $('modReasonLbl').textContent = copy.rl;
    $('modReasonTxt').textContent = p.notice_text || '';
    $('modReason').classList.toggle('hide', !p.notice_text);
    $('modTime').classList.add('hide');
    $('modFoot').classList.add('hide');
    $('modAckTxt').textContent = copy.ack;
    $('modAck').classList.remove('hide'); $('modContinue').classList.remove('hide');
  }
  // replay the entrance animation
  const card = v.querySelector('.mod-card');
  card.style.animation = 'none'; card.querySelectorAll(':scope > *').forEach(c => c.style.animation = 'none');
  void card.offsetWidth;
  card.style.animation = ''; card.querySelectorAll(':scope > *').forEach(c => c.style.animation = '');
}

$('modAckCb').onchange = () => { $('modContinue').disabled = !$('modAckCb').checked; };
$('modContinue').onclick = async () => {
  if (!$('modAckCb').checked) return;
  const btn = $('modContinue'); btn.disabled = true; btn.textContent = 'One moment…';
  const { error } = await sb.rpc('ack_notice');
  if (error) { $('modErr').textContent = error.message; btn.disabled = false; btn.textContent = 'Try again'; return; }
  $('banView').classList.add('leaving');
  await new Promise(r => setTimeout(r, 360));
  modSig = '';
  boot(me.id);
};
$('modLogout').onclick = () => logoutUser();

function isCurrentlyBanned(profile) {
  if (!profile || !profile.is_banned) return false;
  if (!profile.banned_until) return true;
  return new Date(profile.banned_until) > new Date();
}

// ===== v4: toasts, report counter, username change =====
function toast(msg, kind = 'ok') {
  let host = $('toastHost');
  if (!host) {
    host = el('div', 'toast-host'); host.id = 'toastHost';
    if (host.showPopover) host.popover = 'manual'; else host.classList.add('fb');
    document.body.appendChild(host);
  }
  const t = el('div', 'toast ' + kind);
  const i = el('i', null, kind === 'err' ? '!' : '✓');
  t.append(i, el('span', null, msg));
  host.appendChild(t);
  try { host.hidePopover(); host.showPopover(); } catch (e) {}   // pop to the front, even above open dialogs
  setTimeout(() => { t.classList.add('out'); setTimeout(() => { t.remove(); try { if (!host.children.length) host.hidePopover(); } catch (e) {} }, 320); }, kind === 'err' ? 4200 : 2600);
}

function animNum(node, to) {
  const from = +node.dataset.v || 0; node.dataset.v = to;
  if (from === to) { node.textContent = to; return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / 550); node.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

let reportCount = 0, tkOpen = 0, navTotal = 0;
async function refreshTicketCount() {
  if (!isStaff()) { tkOpen = 0; setReportCount(reportCount); return; }
  const { count, error } = await sb.from('tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'progress']);
  if (!error) { tkOpen = count || 0; setReportCount(reportCount); }
}
function setReportCount(n) {
  reportCount = n;
  const tot = n + (isStaff() ? tkOpen : 0), changed = tot !== navTotal; navTotal = tot;
  const b = $('admCount');
  if (b) {
    b.textContent = tot > 99 ? '99+' : String(tot);
    b.classList.toggle('hide', tot === 0);
    if (changed && tot > 0) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  }
  document.querySelectorAll('[data-rep-count]').forEach(x => { x.textContent = n; x.classList.toggle('hide', n === 0); });
  document.querySelectorAll('[data-rep-num]').forEach(x => animNum(x, n));
}
async function refreshReportCount() {
  if (!me || !me.is_admin) return;
  const { count, error } = await sb.from('reports').select('id', { count: 'exact', head: true }).or('resolved.is.null,resolved.eq.false');
  if (!error) setReportCount(count || 0);
}

/* ===== Direct messages (needs sql/update13_dms.sql) ===== */
const dm = { convs: [], mem: {}, unread: {}, msgs: [], list: null, replyTo: null, more: false, ch: null, loaded: false, urls: {}, seq: 0, last: null, split: null, shown: '', ready: null, pend: [], drawList: null, titleEl: null, react: {}, typCh: null, typReady: false, typers: {}, typEl: null, typSent: 0 };
// true while the Messages view is on screen and already built for the conversation in the URL
const dmOpen = () => !!(dm.split && dm.split.isConnected && dm.shown === (view.cid || ''));
const mySeat = id => (dm.mem[id] || []).find(m => m.user_id === me.id) || {};
const otherOf = c => (dm.mem[c.id] || []).map(m => profilesById[m.user_id]).find(p => p && p.id !== me.id);
const dmTitle = c => c.is_group ? (c.name || 'Group') : (otherOf(c)?.display_name || 'Unknown');
const dmAv = c => avatar(c.is_group ? { display_name: c.name || 'G', avatar_url: c.avatar_url, color: '#6366f1' } : otherOf(c));
const dmErr = e => toast((e && e.message) || 'Something went wrong', 'err');
const scrollEnd = () => { if (dm.list) dm.list.scrollTop = dm.list.scrollHeight; };
function loadDMs() { const my = ++dm.seq; return (dm.last = dmFetch(my)); }
async function dmFetch(my) {
  const [c, m, u] = await Promise.all([sb.from('dm_conversations').select('*').order('last_message_at', { ascending: false }), sb.from('dm_members').select('*'), sb.rpc('dm_unread')]);
  if (my !== dm.seq) return dm.last;   // a newer load is in flight: ignore this stale answer, wait for the newer one
  if (c.error || m.error) { dm.loaded = true; return; }   // keep what we already have rather than show a half-empty inbox
  dm.convs = c.data || []; dm.mem = {}; (m.data || []).forEach(x => (dm.mem[x.conversation_id] ||= []).push(x));
  if (!u.error) { dm.unread = {}; (u.data || []).forEach(x => dm.unread[x.conversation_id] = x.unread); }
  dm.loaded = true; dmBadge();
}
function dmBadge() {
  const b = $('dmCount'); if (!b) return;
  const n = dm.convs.reduce((a, c) => a + (mySeat(c.id).muted ? 0 : dm.unread[c.id] || 0), 0);
  b.textContent = n > 99 ? '99+' : n; b.classList.toggle('hide', !n);
  updateTitle();
}
function dmPicker({ title, confirm: cta, exclude = [], grouping, onDone }) {
  const d = makeDlg('dmPick'), sel = new Set();
  d.innerHTML = '<div class="dm-dlg"><h3></h3><input class="dm-in dm-gn" maxlength="50" placeholder="Group name (needed for 2+ people)"><input class="dm-in dm-q" placeholder="Search people"><div class="dm-chips"></div><div class="dm-ul"></div><button class="btn-post dm-go" disabled></button></div>';
  const q = s => d.querySelector(s), list = q('.dm-ul'), go = q('.dm-go');
  q('h3').textContent = title; go.textContent = cta; q('.dm-gn').classList.toggle('hide', !grouping);
  const draw = () => {
    const s = q('.dm-q').value.trim().toLowerCase().replace(/^@/, ''); list.textContent = '';
    Object.values(profilesById).filter(p => p.id !== me.id && !exclude.includes(p.id) && !isHiddenUser(p.id) && (!s || (p.handle || '').toLowerCase().includes(s) || (p.display_name || '').toLowerCase().includes(s))).slice(0, 40).forEach(p => {
      const r = el('button', 'dm-u' + (sel.has(p.id) ? ' on' : '')); r.type = 'button'; r.appendChild(avatar(p));
      const t = el('div'); t.append(el('b', '', p.display_name), el('small', '', '@' + p.handle)); r.appendChild(t);
      r.onclick = () => { sel.has(p.id) ? sel.delete(p.id) : sel.add(p.id); draw(); }; list.appendChild(r);
    });
    q('.dm-chips').textContent = [...sel].map(id => profilesById[id]?.display_name).join(', '); go.disabled = !sel.size;
  };
  q('.dm-q').oninput = draw;
  go.onclick = async () => { go.disabled = true; try { await onDone([...sel], q('.dm-gn').value.trim()); d.close(); } catch (e) { dmErr(e); go.disabled = false; } };
  draw(); d.showModal();
}
function dmNew() {
  dmPicker({ title: 'New message', confirm: 'Chat', grouping: true, onDone: async (ids, name) => {
    let r;
    if (ids.length === 1 && !name) r = await sb.rpc('dm_start', { other: ids[0] });
    else { if (!name) throw { message: 'Give your group a name' }; r = await sb.rpc('dm_create_group', { p_name: name, p_members: ids }); }
    if (r.error) throw r.error; await loadDMs(); Route.hash = '#/messages/' + r.data;
  } });
}
function dmRefresh() {
  if (view.t !== 'dm' || !dm.paneL) return;
  if (dm.drawList && dm.paneL.isConnected) dm.drawList(); else dmList(dm.paneL);   // redraw rows only, so a search box keeps focus
}
function dmHead() {   // refresh the chat title/avatar in place (names can change); never touches the composer
  const c = dm.convs.find(x => x.id === view.cid); if (!c || !dm.titleEl || !dm.titleEl.isConnected) return;
  dmFillTitle(dm.titleEl, c);
}
function dmEmptyPane(right) {
  const n = el('div', 'dm-none');
  n.append(el('b', '', 'Select a message'), el('p', '', 'Choose from your conversations, or start a new one.'));
  right.appendChild(n);
}
function dmSwitchPane() {
  const split = dm.split; if (!split || !split.isConnected) return;
  const right = split.querySelector('.dm-right');
  split.classList.toggle('has-chat', !!view.cid);
  dm.shown = view.cid || '';
  dm.list = null; dm.ready = null; dm.msgs = []; dm.titleEl = null; dm.replyTo = null; dm.pend = []; dm.react = {}; dmTypeStop();
  dmRefresh();
  if (!right) return;
  right.textContent = '';
  right.classList.remove('dm-swap'); void right.offsetWidth; right.classList.add('dm-swap');
  if (view.cid) renderChat(right); else dmEmptyPane(right);
}
function renderDM(feed, tabs, topbar) {
  tabs.textContent = ''; $('head').textContent = ''; topbar.textContent = ''; feed.textContent = '';
  window.scrollTo(0, 0);
  const split = el('div', 'dm-split' + (view.cid ? ' has-chat' : '')), left = el('div', 'dm-left'), right = el('div', 'dm-right');
  split.append(left, right); feed.appendChild(split);
  dmTypeStop(); dm.paneL = left; dm.split = split; dm.shown = view.cid || ''; dm.drawList = null;
  const go = () => {
    if (view.t !== 'dm' || dm.split !== split) return; dmList(left);
    if (view.cid) renderChat(right); else dmEmptyPane(right);
  };
  dm.loaded ? go() : loadDMs().then(go);
}
/* ===== DM visual pass: icons + conversation list ===== */
const DM_SVG = (d, w = 20) => '<svg viewBox="0 0 24 24" width="' + w + '" height="' + w + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const DM_ICO = {
  compose: DM_SVG('<path d="M21 12v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h8"/><path d="m3 7 9 6 5-3.3"/><path d="M19 2v6M16 5h6"/>', 22),
  bellOff: DM_SVG('<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/><line x1="3" y1="3" x2="21" y2="21"/>', 16),
  info: DM_SVG('<circle cx="12" cy="12" r="9.5"/><line x1="12" y1="11" x2="12" y2="17"/><circle cx="12" cy="7.5" r=".6" fill="currentColor"/>', 24),
  image: DM_SVG('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>', 22),
  smile: DM_SVG('<circle cx="12" cy="12" r="9.5"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/>', 22),
  send: DM_SVG('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>', 22),
  more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  reply: DM_SVG('<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>', 20),
  copy: DM_SVG('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>', 20),
  trash: DM_SVG('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 20)
};
function dmStack(c) {   // two overlapping member avatars for a group without its own picture; plain avatar otherwise
  if (c.is_group && !c.avatar_url) {
    const ps = (dm.mem[c.id] || []).map(m => profilesById[m.user_id]).filter(p => p && p.id !== me.id).slice(0, 2);
    if (ps.length === 2) { const s = el('div', 'dm-stack'); ps.forEach(p => { const a = avatar(p); a.onclick = null; s.appendChild(a); }); return s; }
  }
  const a = dmAv(c); a.onclick = null; return a;
}
function dmFillTitle(tt, c) {   // chat header text: big name (+ verified badge) with @handle / member count underneath
  tt.textContent = '';
  const o = c.is_group ? null : otherOf(c), nm = el('div', 'dm-tn'); nm.appendChild(el('b', '', dmTitle(c)));
  const vb = o && verifyBadgeEl(o); if (vb) nm.appendChild(vb);
  tt.appendChild(nm);
  const sub = c.is_group ? (dm.mem[c.id] || []).length + ' members' : (o ? '@' + o.handle : '');
  if (sub) tt.appendChild(el('small', 'dm-th', sub));
}
function dmList(L) {
  L.textContent = '';
  const hd = el('div', 'dm-lh'), nb = el('button', 'dm-round dm-newb');
  nb.type = 'button'; nb.title = 'New message'; nb.setAttribute('aria-label', 'New message'); nb.innerHTML = DM_ICO.compose; nb.onclick = dmNew;
  hd.append(el('b', '', 'Messages'), nb);
  const fl = el('div', 'dm-fl'), chips = {};
  [['all', 'All'], ['unread', 'Unread'], ['groups', 'Groups']].forEach(([k, l]) => {
    const b = el('button', 'dm-fc' + ((dm.filter || 'all') === k ? ' on' : ''), l); b.type = 'button';
    b.onclick = () => { dm.filter = k; Object.entries(chips).forEach(([kk, bb]) => bb.classList.toggle('on', kk === k)); draw(); };
    chips[k] = b; fl.appendChild(b);
  });
  const sw = el('label', 'dm-search'); sw.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input placeholder="Search" autocomplete="off">';
  const q = sw.querySelector('input'), list = el('div', 'dm-clist'); q.value = dm.q || ''; L.append(hd, sw, fl, list);
  const draw = () => {
    dm.q = q.value; list.textContent = ''; const s = q.value.trim().toLowerCase(), f = dm.filter || 'all';
    const cs = dm.convs.filter(c => (!s || dmTitle(c).toLowerCase().includes(s) || (!c.is_group && ((otherOf(c) || {}).handle || '').toLowerCase().includes(s))) && (f !== 'unread' || dm.unread[c.id]) && (f !== 'groups' || c.is_group));
    cs.forEach(c => {
      const o = c.is_group ? null : otherOf(c), seat = mySeat(c.id), u = dm.unread[c.id];
      const r = el('div', 'dm-row' + (c.id === view.cid ? ' on' : '')), b = el('div', 'dm-rb'), top = el('div', 'dm-rt'), nm = el('div', 'dm-rn');
      r.appendChild(dmStack(c));
      nm.appendChild(el('b', '', dmTitle(c)));
      const vb = o && verifyBadgeEl(o); if (vb) nm.appendChild(vb);
      if (o) nm.appendChild(el('span', 'dm-rh', '@' + o.handle));
      top.append(nm, el('span', 'dm-rtm', ago(c.last_message_at)));
      const bot = el('div', 'dm-rb2'); bot.appendChild(el('div', 'dm-prev', c.last_preview || 'No messages yet'));
      if (seat.muted) { const bl = el('span', 'dm-bell'); bl.title = 'Muted'; bl.innerHTML = DM_ICO.bellOff; bot.appendChild(bl); }
      if (u) bot.appendChild(el('i', 'dm-dot', seat.muted ? '' : u > 99 ? '99+' : u));
      b.append(top, bot); r.appendChild(b);
      r.onclick = () => { Route.hash = '#/messages/' + c.id; }; list.appendChild(r);
    });
    const have = new Set(dm.convs.filter(c => !c.is_group).map(c => (otherOf(c) || {}).id));
    const sug = s || f !== 'all' ? [] : follows.filter(x => x.follower === me.id).map(x => profilesById[x.followee]).filter(x => x && !have.has(x.id) && !isHiddenUser(x.id)).slice(0, 5);
    if (sug.length) list.appendChild(el('div', 'dm-sh', 'Suggested'));
    sug.forEach(x => {
      const r = el('div', 'dm-row'), b = el('div', 'dm-rb'), go = el('button', 'dm-pill sm', 'Chat'); r.appendChild(avatar(x)); b.append(el('b', '', x.display_name), el('div', 'dm-prev', 'You follow them')); r.append(b, go);
      go.onclick = async () => { go.disabled = true; const res = await sb.rpc('dm_start', { other: x.id }); if (res.error) { go.disabled = false; return dmErr(res.error); } await loadDMs(); Route.hash = '#/messages/' + res.data; };
      list.appendChild(r);
    });
    if (!cs.length && !sug.length) list.appendChild(el('div', 'empty', dm.convs.length ? 'No matches.' : 'No messages yet. Tap the compose button to start a chat or a group.'));
  };
  q.oninput = draw; draw(); dm.drawList = draw;
}
async function renderChat(R) {
  const cid = view.cid, c = dm.convs.find(x => x.id === cid);
  if (!c) { R.appendChild(el('div', 'dm-none', 'Conversation not found.')); return; }
  const hd = el('div', 'dm-ch'), back = el('button', 'dm-round dm-back'), tt = el('div', 'dm-tt'), info = el('button', 'dm-round dm-info');
  back.title = 'Back'; back.innerHTML = ICONS.arrowLeft; back.onclick = () => { Route.hash = '#/messages'; };
  dmFillTitle(tt, c); info.title = 'Details'; info.setAttribute('aria-label', 'Details'); info.innerHTML = DM_ICO.info; info.onclick = () => dmInfo(cid);
  hd.append(back, tt, info); const form = el('div', 'dm-form'); dm.list = el('div', 'dm-msgs'); dm.replyTo = null; R.append(hd, dm.list, form);
  dm.titleEl = tt; dm.msgs = []; dm.more = false; dm.ready = null; dm.pend = []; dm.react = {};
  
  form.innerHTML = '<div class="dm-reply hide"></div><div class="dm-emoji hide" role="dialog" aria-label="Emoji picker"></div><div class="dm-bar"><label class="dm-att" title="Send a photo" aria-label="Send a photo">' + DM_ICO.image + '<input type="file" accept="image/*" hidden></label><div class="dm-pill2"><textarea rows="1" maxlength="2000" placeholder="Start a new message"></textarea><button type="button" class="dm-emo" title="Emoji" aria-label="Emoji" aria-expanded="false">' + DM_ICO.smile + '</button></div><button class="btn-post dm-send" disabled title="Send" aria-label="Send">' + DM_ICO.send + '</button></div>';
  const ta = form.querySelector('textarea'), go = form.querySelector('.btn-post'), fi = form.querySelector('input');
  const ty = el('div', 'dm-typing hide'); ty.setAttribute('aria-live', 'polite'); form.insertBefore(ty, form.querySelector('.dm-bar')); dmTypeStart(cid, ty);
  dmEmojiInit(form.querySelector('.dm-emoji'), form.querySelector('.dm-emo'), ta);
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; go.disabled = !ta.value.trim(); dmTypeSend(cid, ta); };
  let sending = false;
  const send = async img => {
    const body = ta.value.trim(); if ((!body && !img) || (sending && !img)) return; go.disabled = true; sending = true;
    const { data, error } = await sb.from('dm_messages').insert({ conversation_id: cid, body, image_url: img || null, reply_to: dm.replyTo ? dm.replyTo.id : null }).select().single();
    sending = false;
    if (error) { dmErr(error); go.disabled = !ta.value.trim(); return; }
    if (ta.value.trim() === body) { ta.value = ''; ta.style.height = 'auto'; } else go.disabled = false;   // keep anything typed while sending
    dmReply(null); dmPush(data, true);
  };
  go.onclick = () => send();
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (ta.value.trim()) send(); } };
  fi.onchange = async () => {
    const f = fi.files[0]; fi.value = ''; if (!f) return;
    if (!f.type.startsWith('image/') || f.size > 5e6) return toast('Pick an image under 5 MB', 'err');
    const path = cid + '/' + crypto.randomUUID() + '.' + ((f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg');
    const up = await sb.storage.from('dm-media').upload(path, f, { contentType: f.type }); if (up.error) return dmErr(up.error); send(path);
  };
  const { data, error } = await sb.from('dm_messages').select('*').eq('conversation_id', cid).order('created_at', { ascending: false }).limit(60);
  if (view.cid !== cid) return;
  if (error) { dm.list.appendChild(el('div', 'empty', error.message)); return; }
  dm.msgs = (data || []).reverse(); dm.more = (data || []).length === 60;
  await dmLoadReacts(dm.msgs); if (view.cid !== cid) return;
  dm.pend.forEach(p => { if (p.conversation_id === cid && !dm.msgs.some(x => x.id === p.id)) dm.msgs.push(p); }); dm.pend = []; dm.ready = cid;   // realtime messages that arrived mid-load
  drawMsgs(); scrollEnd(); dmRead(cid); ta.focus();
}
const dmStamp = t => { const d = new Date(t), y = d.getFullYear() !== new Date().getFullYear(); return d.toLocaleDateString([], y ? { day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' }) + ' at ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); };
function dmIntro(c) {
  const w = el('div', 'dm-intro'), p = c.is_group ? null : otherOf(c);
  if (!p) { w.appendChild(el('span', 'dm-sub', (dm.mem[c.id] || []).length + ' members')); return w; }
  if (p.created_at) w.appendChild(el('span', 'dm-sub', 'Joined ' + new Date(p.created_at).toLocaleDateString([], { month: 'long', year: 'numeric' })));
  const n = follows.filter(f => f.followee === p.id).length; w.appendChild(el('span', 'dm-sub', n + (n === 1 ? ' Follower' : ' Followers')));
  const b = el('button', 'dm-pill', 'View Profile'); b.onclick = () => openProfile(p.handle); w.appendChild(b); return w;
}
/* ===== DM visual pass: message helpers (links, action menu, long-press, emoji picker) ===== */
const dmTime = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function dmText(box, text) {   // plain text with clickable, underlined http(s) links (no HTML injection: text nodes only)
  String(text).split(/(https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"])/g).forEach((s, i) => {
    if (i % 2) { const a = el('a', 'dm-link', s); a.href = s; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.onclick = e => e.stopPropagation(); box.appendChild(a); }
    else if (s) box.appendChild(document.createTextNode(s));
  });
}
/* ----- DM reactions + typing indicator ----- */
const DM_REACTS = ['\uD83D\uDC4D', '\u2764\uFE0F', '\uD83D\uDE02', '\uD83D\uDE2E', '\uD83D\uDE22', '\uD83D\uDD25'];
function dmSetReact(mid, uid, emoji) {
  const a = (dm.react[mid] || []).filter(r => r.user_id !== uid); if (emoji) a.push({ user_id: uid, emoji });
  dm.react[mid] = a;
}
async function dmLoadReacts(msgs) {
  const cid = view.cid, ids = msgs.map(x => x.id); if (!ids.length) return;
  const { data } = await sb.from('dm_reactions').select('message_id,user_id,emoji').in('message_id', ids);
  if (view.cid !== cid) return;
  (data || []).forEach(r => dmSetReact(r.message_id, r.user_id, r.emoji));
}
async function dmReact(m, emoji) {
  dmMenuClose();
  const { data, error } = await sb.rpc('dm_react', { p_message: m.id, p_emoji: emoji });
  if (error) return dmErr(error);
  dmSetReact(m.id, me.id, data === 'removed' ? null : emoji); drawMsgs();
}
function dmTypeStop() {
  if (dm.typCh) { sb.removeChannel(dm.typCh); dm.typCh = null; }
  dm.typReady = false; Object.values(dm.typers).forEach(clearTimeout); dm.typers = {};
  if (dm.typEl) { dm.typEl.classList.add('hide'); dm.typEl = null; }
}
function dmTypeStart(cid, box) {
  dmTypeStop(); dm.typEl = box; dm.typSent = 0;
  dm.typCh = sb.channel('typing:' + cid, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      const u = payload && payload.uid;
      if (!u || u === me.id || view.t !== 'dm' || view.cid !== cid || !(dm.mem[cid] || []).some(x => x.user_id === u)) return;
      clearTimeout(dm.typers[u]); dm.typers[u] = setTimeout(() => dmTypeDrop(u), 4000); dmTypeShow();
    })
    .subscribe(st => { dm.typReady = st === 'SUBSCRIBED'; });
}
function dmTypeSend(cid, ta) {
  if (!dm.typReady || !dm.typCh || !ta.value.trim() || Date.now() - dm.typSent < 2500) return;
  dm.typSent = Date.now(); dm.typCh.send({ type: 'broadcast', event: 'typing', payload: { uid: me.id } });
}
function dmTypeDrop(u) { if (!(u in dm.typers)) return; clearTimeout(dm.typers[u]); delete dm.typers[u]; dmTypeShow(); }
function dmTypeShow() {
  if (!dm.typEl) return;
  const n = Object.keys(dm.typers).map(u => profilesById[u]?.display_name || 'Someone');
  dm.typEl.textContent = !n.length ? '' : n.length === 1 ? n[0] + ' is typing…' : n.length === 2 ? n[0] + ' and ' + n[1] + ' are typing…' : 'Several people are typing…';
  dm.typEl.classList.toggle('hide', !n.length);
}
function dmMenuClose() { if (dm.menu) { dm.menu.remove(); dm.menu = null; } }
function dmMenu(anchor, m) {   // Reply / Copy / Delete popup, opened from the "..." button, long-press or right-click
  dmMenuClose(); if (!m || m.deleted_at) return;
  const mine = m.sender_id === me.id, items = [['Reply', DM_ICO.reply, () => dmReply(m)]];
  if (m.body) items.push(['Copy', DM_ICO.copy, async () => { try { await navigator.clipboard.writeText(m.body); toast('Copied'); } catch (e) { toast('Couldn’t copy that message', 'err'); } }]);
  if (mine) items.push(['Delete', DM_ICO.trash, () => dmDelete(m), true]);
  const menu = el('div', 'dm-menu'); menu.setAttribute('role', 'menu');
  const myRx = (dm.react[m.id] || []).find(r => r.user_id === me.id), rxRow = el('div', 'dm-rx-row');
  DM_REACTS.forEach(e => { const b = el('button', 'dm-rx-b' + (myRx && myRx.emoji === e ? ' on' : ''), e); b.type = 'button'; b.setAttribute('aria-label', 'React ' + e); b.onclick = ev => { ev.stopPropagation(); dmReact(m, e); }; rxRow.appendChild(b); });
  menu.appendChild(rxRow);
  items.forEach(([label, ico, fn, danger]) => {
    const b = el('button', 'dm-mi' + (danger ? ' danger' : '')); b.type = 'button'; b.setAttribute('role', 'menuitem');
    const i = el('span', 'dm-mi-i'); i.innerHTML = ico; b.append(el('span', '', label), i);
    b.onclick = e => { e.stopPropagation(); dmMenuClose(); fn(); }; menu.appendChild(b);
  });
  document.body.appendChild(menu); dm.menu = menu; dm.menuAt = Date.now();
  const r = anchor.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  let top = r.bottom + 8; if (top + h > innerHeight - 8) top = r.top - h - 8;
  menu.style.left = Math.max(8, Math.min(mine ? r.right - w : r.left, innerWidth - w - 8)) + 'px'; menu.style.top = Math.max(8, top) + 'px';
}
document.addEventListener('click', e => { if (dm.menu && Date.now() - dm.menuAt > 350 && !dm.menu.contains(e.target)) dmMenuClose(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { dmMenuClose(); document.querySelectorAll('.dm-emoji').forEach(p => p.classList.add('hide')); } }, true);
window.addEventListener('scroll', dmMenuClose, true); window.addEventListener('resize', dmMenuClose); window.addEventListener('hashchange', dmMenuClose);
function dmLongPress(bub, m) {   // 450 ms press (touch) opens the menu; right-click does the same on desktop
  let t = null, fired = false, sx = 0, sy = 0;
  bub.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; fired = false; t = setTimeout(() => { t = null; fired = true; dmMenu(bub, m); }, 450); }, { passive: true });
  bub.addEventListener('touchmove', e => { if (t && Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) { clearTimeout(t); t = null; } }, { passive: true });
  bub.addEventListener('touchend', e => { clearTimeout(t); t = null; if (fired) { e.preventDefault(); fired = false; } });
  bub.addEventListener('touchcancel', () => { clearTimeout(t); t = null; fired = false; });
  bub.addEventListener('contextmenu', e => { e.preventDefault(); dmMenu(bub, m); });
}
/* ===== Emoji: Twemoji rendering (visual only) =====
   The DB, the composer and the clipboard always hold the real Unicode characters. Twemoji only swaps text nodes for
   <img alt="😀"> in the DOM (never in textarea/input). If the library or an image fails, the native emoji stays. */
const TW_FAILED = new Set();
function twFail() { const img = this; try { TW_FAILED.add((img.src.split('/').pop() || '').replace(/\.\w+$/, '')); } catch (e) {} if (img.parentNode) img.parentNode.replaceChild(document.createTextNode(img.alt || ''), img); }
function renderEmoji(root, lazy) {
  if (!window.twemoji || !root || root.nodeType !== 1) return;
  try { twemoji.parse(root, { folder: 'svg', ext: '.svg', className: 'emoji', onerror: twFail, callback: (icon, o) => TW_FAILED.has(icon) ? false : o.base + o.size + '/' + icon + o.ext, attributes: () => lazy ? { draggable: 'false', loading: 'lazy' } : { draggable: 'false' } }); } catch (e) {}
}
(function twemojiLive() {   // keeps everything on the site (posts, DMs, bios, toasts, picker) rendered with Twemoji as it appears
  if (!window.twemoji) return;
  const SKIP = /^(TEXTAREA|SCRIPT|STYLE|SELECT|OPTION|INPUT|NOSCRIPT)$/; let q = new Set(), raf = 0;
  const flush = () => { raf = 0; const items = [...q]; q = new Set(); items.forEach(n => { if (n.isConnected && !SKIP.test(n.nodeName)) renderEmoji(n); }); };
  new MutationObserver(ms => {
    for (const m of ms) { if (m.type === 'characterData') { if (m.target.parentNode) q.add(m.target.parentNode); } else m.addedNodes.forEach(n => { const t = n.nodeType === 3 ? n.parentNode : n.nodeType === 1 ? n : null; if (t) q.add(t); }); }
    if (!raf && q.size) raf = requestAnimationFrame(flush);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  renderEmoji(document.body);
})();

/* ===== Emoji picker data (generated from emoji-datasource 16.0; Unicode code points, '*' = supports skin tones) ===== */
const DM_EMOJI_BASES = new Set('1F44B 1F91A 1F590 270B 1F596 1FAF1 1FAF2 1FAF3 1FAF4 1FAF7 1FAF8 1F44C 1F90C 1F90F 270C 1F91E 1FAF0 1F91F 1F918 1F919 1F448 1F449 1F446 1F595 1F447 261D 1FAF5 1F44D 1F44E 270A 1F44A 1F91B 1F91C 1F44F 1F64C 1FAF6 1F450 1F932 1F91D 1F64F 270D 1F485 1F933 1F4AA 1F9B5 1F9B6 1F442 1F9BB 1F443 1F476 1F9D2 1F466 1F467 1F9D1 1F471 1F468 1F9D4 1F469 1F9D3 1F474 1F475 1F64D 1F64E 1F645 1F646 1F481 1F64B 1F9CF 1F647 1F926 1F937 1F46E 1F575 1F482 1F977 1F477 1FAC5 1F934 1F478 1F473 1F472 1F9D5 1F935 1F470 1F930 1FAC3 1FAC4 1F931 1F47C 1F385 1F936 1F9B8 1F9B9 1F9D9 1F9DA 1F9DB 1F9DC 1F9DD 1F486 1F487 1F6B6 1F9CD 1F9CE 1F3C3 1F483 1F57A 1F574 1F9D6 1F9D7 1F3C7 1F3C2 1F3CC 1F3C4 1F6A3 1F3CA 26F9 1F3CB 1F6B4 1F6B5 1F938 1F93D 1F93E 1F939 1F9D8 1F6C0 1F6CC 1F46D 1F46B 1F46C 1F48F 1F491'.split(' '));
const DM_EMOJI = [
  ['😀', 'Smileys', '1F600 1F603 1F604 1F601 1F606 1F605 1F923 1F602 1F642 1F643 1FAE0 1F609 1F60A 1F607 1F970 1F60D 1F929 1F618 1F617 263A-FE0F 1F61A 1F619 1F972 1F60B 1F61B 1F61C 1F92A 1F61D 1F911 1F917 1F92D 1FAE2 1FAE3 1F92B 1F914 1FAE1 1F910 1F928 1F610 1F611 1F636 1FAE5 1F636-200D-1F32B-FE0F 1F60F 1F612 1F644 1F62C 1F62E-200D-1F4A8 1F925 1FAE8 1F642-200D-2194-FE0F 1F642-200D-2195-FE0F 1F60C 1F614 1F62A 1F924 1F634 1FAE9 1F637 1F912 1F915 1F922 1F92E 1F927 1F975 1F976 1F974 1F635 1F635-200D-1F4AB 1F92F 1F920 1F973 1F978 1F60E 1F913 1F9D0 1F615 1FAE4 1F61F 1F641 2639-FE0F 1F62E 1F62F 1F632 1F633 1F97A 1F979 1F626 1F627 1F628 1F630 1F625 1F622 1F62D 1F631 1F616 1F623 1F61E 1F613 1F629 1F62B 1F971 1F624 1F621 1F620 1F92C 1F608 1F47F 1F480 2620-FE0F 1F4A9 1F921 1F479 1F47A 1F47B 1F47D 1F47E 1F916 1F63A 1F638 1F639 1F63B 1F63C 1F63D 1F640 1F63F 1F63E 1F648 1F649 1F64A 1F48C 1F498 1F49D 1F496 1F497 1F493 1F49E 1F495 1F49F 2763-FE0F 1F494 2764-FE0F-200D-1F525 2764-FE0F-200D-1FA79 2764-FE0F 1FA77 1F9E1 1F49B 1F49A 1F499 1FA75 1F49C 1F90E 1F5A4 1FA76 1F90D 1F48B 1F4AF 1F4A2 1F4A5 1F4AB 1F4A6 1F4A8 1F573-FE0F 1F4AC 1F441-FE0F-200D-1F5E8-FE0F 1F5E8-FE0F 1F5EF-FE0F 1F4AD 1F4A4'],
  ['👋', 'People', '1F44B* 1F91A* 1F590-FE0F* 270B* 1F596* 1FAF1* 1FAF2* 1FAF3* 1FAF4* 1FAF7* 1FAF8* 1F44C* 1F90C* 1F90F* 270C-FE0F* 1F91E* 1FAF0* 1F91F* 1F918* 1F919* 1F448* 1F449* 1F446* 1F595* 1F447* 261D-FE0F* 1FAF5* 1F44D* 1F44E* 270A* 1F44A* 1F91B* 1F91C* 1F44F* 1F64C* 1FAF6* 1F450* 1F932* 1F91D* 1F64F* 270D-FE0F* 1F485* 1F933* 1F4AA* 1F9BE 1F9BF 1F9B5* 1F9B6* 1F442* 1F9BB* 1F443* 1F9E0 1FAC0 1FAC1 1F9B7 1F9B4 1F440 1F441-FE0F 1F445 1F444 1FAE6 1F476* 1F9D2* 1F466* 1F467* 1F9D1* 1F471* 1F468* 1F9D4* 1F9D4-200D-2642-FE0F* 1F9D4-200D-2640-FE0F* 1F468-200D-1F9B0* 1F468-200D-1F9B1* 1F468-200D-1F9B3* 1F468-200D-1F9B2* 1F469* 1F469-200D-1F9B0* 1F9D1-200D-1F9B0* 1F469-200D-1F9B1* 1F9D1-200D-1F9B1* 1F469-200D-1F9B3* 1F9D1-200D-1F9B3* 1F469-200D-1F9B2* 1F9D1-200D-1F9B2* 1F471-200D-2640-FE0F* 1F471-200D-2642-FE0F* 1F9D3* 1F474* 1F475* 1F64D* 1F64D-200D-2642-FE0F* 1F64D-200D-2640-FE0F* 1F64E* 1F64E-200D-2642-FE0F* 1F64E-200D-2640-FE0F* 1F645* 1F645-200D-2642-FE0F* 1F645-200D-2640-FE0F* 1F646* 1F646-200D-2642-FE0F* 1F646-200D-2640-FE0F* 1F481* 1F481-200D-2642-FE0F* 1F481-200D-2640-FE0F* 1F64B* 1F64B-200D-2642-FE0F* 1F64B-200D-2640-FE0F* 1F9CF* 1F9CF-200D-2642-FE0F* 1F9CF-200D-2640-FE0F* 1F647* 1F647-200D-2642-FE0F* 1F647-200D-2640-FE0F* 1F926* 1F926-200D-2642-FE0F* 1F926-200D-2640-FE0F* 1F937* 1F937-200D-2642-FE0F* 1F937-200D-2640-FE0F* 1F9D1-200D-2695-FE0F* 1F468-200D-2695-FE0F* 1F469-200D-2695-FE0F* 1F9D1-200D-1F393* 1F468-200D-1F393* 1F469-200D-1F393* 1F9D1-200D-1F3EB* 1F468-200D-1F3EB* 1F469-200D-1F3EB* 1F9D1-200D-2696-FE0F* 1F468-200D-2696-FE0F* 1F469-200D-2696-FE0F* 1F9D1-200D-1F33E* 1F468-200D-1F33E* 1F469-200D-1F33E* 1F9D1-200D-1F373* 1F468-200D-1F373* 1F469-200D-1F373* 1F9D1-200D-1F527* 1F468-200D-1F527* 1F469-200D-1F527* 1F9D1-200D-1F3ED* 1F468-200D-1F3ED* 1F469-200D-1F3ED* 1F9D1-200D-1F4BC* 1F468-200D-1F4BC* 1F469-200D-1F4BC* 1F9D1-200D-1F52C* 1F468-200D-1F52C* 1F469-200D-1F52C* 1F9D1-200D-1F4BB* 1F468-200D-1F4BB* 1F469-200D-1F4BB* 1F9D1-200D-1F3A4* 1F468-200D-1F3A4* 1F469-200D-1F3A4* 1F9D1-200D-1F3A8* 1F468-200D-1F3A8* 1F469-200D-1F3A8* 1F9D1-200D-2708-FE0F* 1F468-200D-2708-FE0F* 1F469-200D-2708-FE0F* 1F9D1-200D-1F680* 1F468-200D-1F680* 1F469-200D-1F680* 1F9D1-200D-1F692* 1F468-200D-1F692* 1F469-200D-1F692* 1F46E* 1F46E-200D-2642-FE0F* 1F46E-200D-2640-FE0F* 1F575-FE0F* 1F575-FE0F-200D-2642-FE0F* 1F575-FE0F-200D-2640-FE0F* 1F482* 1F482-200D-2642-FE0F* 1F482-200D-2640-FE0F* 1F977* 1F477* 1F477-200D-2642-FE0F* 1F477-200D-2640-FE0F* 1FAC5* 1F934* 1F478* 1F473* 1F473-200D-2642-FE0F* 1F473-200D-2640-FE0F* 1F472* 1F9D5* 1F935* 1F935-200D-2642-FE0F* 1F935-200D-2640-FE0F* 1F470* 1F470-200D-2642-FE0F* 1F470-200D-2640-FE0F* 1F930* 1FAC3* 1FAC4* 1F931* 1F469-200D-1F37C* 1F468-200D-1F37C* 1F9D1-200D-1F37C* 1F47C* 1F385* 1F936* 1F9D1-200D-1F384* 1F9B8* 1F9B8-200D-2642-FE0F* 1F9B8-200D-2640-FE0F* 1F9B9* 1F9B9-200D-2642-FE0F* 1F9B9-200D-2640-FE0F* 1F9D9* 1F9D9-200D-2642-FE0F* 1F9D9-200D-2640-FE0F* 1F9DA* 1F9DA-200D-2642-FE0F* 1F9DA-200D-2640-FE0F* 1F9DB* 1F9DB-200D-2642-FE0F* 1F9DB-200D-2640-FE0F* 1F9DC* 1F9DC-200D-2642-FE0F* 1F9DC-200D-2640-FE0F* 1F9DD* 1F9DD-200D-2642-FE0F* 1F9DD-200D-2640-FE0F* 1F9DE 1F9DE-200D-2642-FE0F 1F9DE-200D-2640-FE0F 1F9DF 1F9DF-200D-2642-FE0F 1F9DF-200D-2640-FE0F 1F9CC 1F486* 1F486-200D-2642-FE0F* 1F486-200D-2640-FE0F* 1F487* 1F487-200D-2642-FE0F* 1F487-200D-2640-FE0F* 1F6B6* 1F6B6-200D-2642-FE0F* 1F6B6-200D-2640-FE0F* 1F6B6-200D-27A1-FE0F* 1F6B6-200D-2640-FE0F-200D-27A1-FE0F* 1F6B6-200D-2642-FE0F-200D-27A1-FE0F* 1F9CD* 1F9CD-200D-2642-FE0F* 1F9CD-200D-2640-FE0F* 1F9CE* 1F9CE-200D-2642-FE0F* 1F9CE-200D-2640-FE0F* 1F9CE-200D-27A1-FE0F* 1F9CE-200D-2640-FE0F-200D-27A1-FE0F* 1F9CE-200D-2642-FE0F-200D-27A1-FE0F* 1F9D1-200D-1F9AF* 1F9D1-200D-1F9AF-200D-27A1-FE0F* 1F468-200D-1F9AF* 1F468-200D-1F9AF-200D-27A1-FE0F* 1F469-200D-1F9AF* 1F469-200D-1F9AF-200D-27A1-FE0F* 1F9D1-200D-1F9BC* 1F9D1-200D-1F9BC-200D-27A1-FE0F* 1F468-200D-1F9BC* 1F468-200D-1F9BC-200D-27A1-FE0F* 1F469-200D-1F9BC* 1F469-200D-1F9BC-200D-27A1-FE0F* 1F9D1-200D-1F9BD* 1F9D1-200D-1F9BD-200D-27A1-FE0F* 1F468-200D-1F9BD* 1F468-200D-1F9BD-200D-27A1-FE0F* 1F469-200D-1F9BD* 1F469-200D-1F9BD-200D-27A1-FE0F* 1F3C3* 1F3C3-200D-2642-FE0F* 1F3C3-200D-2640-FE0F* 1F3C3-200D-27A1-FE0F* 1F3C3-200D-2640-FE0F-200D-27A1-FE0F* 1F3C3-200D-2642-FE0F-200D-27A1-FE0F* 1F483* 1F57A* 1F574-FE0F* 1F46F 1F46F-200D-2642-FE0F 1F46F-200D-2640-FE0F 1F9D6* 1F9D6-200D-2642-FE0F* 1F9D6-200D-2640-FE0F* 1F9D7* 1F9D7-200D-2642-FE0F* 1F9D7-200D-2640-FE0F* 1F93A 1F3C7* 26F7-FE0F 1F3C2* 1F3CC-FE0F* 1F3CC-FE0F-200D-2642-FE0F* 1F3CC-FE0F-200D-2640-FE0F* 1F3C4* 1F3C4-200D-2642-FE0F* 1F3C4-200D-2640-FE0F* 1F6A3* 1F6A3-200D-2642-FE0F* 1F6A3-200D-2640-FE0F* 1F3CA* 1F3CA-200D-2642-FE0F* 1F3CA-200D-2640-FE0F* 26F9-FE0F* 26F9-FE0F-200D-2642-FE0F* 26F9-FE0F-200D-2640-FE0F* 1F3CB-FE0F* 1F3CB-FE0F-200D-2642-FE0F* 1F3CB-FE0F-200D-2640-FE0F* 1F6B4* 1F6B4-200D-2642-FE0F* 1F6B4-200D-2640-FE0F* 1F6B5* 1F6B5-200D-2642-FE0F* 1F6B5-200D-2640-FE0F* 1F938* 1F938-200D-2642-FE0F* 1F938-200D-2640-FE0F* 1F93C 1F93C-200D-2642-FE0F 1F93C-200D-2640-FE0F 1F93D* 1F93D-200D-2642-FE0F* 1F93D-200D-2640-FE0F* 1F93E* 1F93E-200D-2642-FE0F* 1F93E-200D-2640-FE0F* 1F939* 1F939-200D-2642-FE0F* 1F939-200D-2640-FE0F* 1F9D8* 1F9D8-200D-2642-FE0F* 1F9D8-200D-2640-FE0F* 1F6C0* 1F6CC* 1F9D1-200D-1F91D-200D-1F9D1* 1F46D* 1F46B* 1F46C* 1F48F* 1F469-200D-2764-FE0F-200D-1F48B-200D-1F468* 1F468-200D-2764-FE0F-200D-1F48B-200D-1F468* 1F469-200D-2764-FE0F-200D-1F48B-200D-1F469* 1F491* 1F469-200D-2764-FE0F-200D-1F468* 1F468-200D-2764-FE0F-200D-1F468* 1F469-200D-2764-FE0F-200D-1F469* 1F468-200D-1F469-200D-1F466 1F468-200D-1F469-200D-1F467 1F468-200D-1F469-200D-1F467-200D-1F466 1F468-200D-1F469-200D-1F466-200D-1F466 1F468-200D-1F469-200D-1F467-200D-1F467 1F468-200D-1F468-200D-1F466 1F468-200D-1F468-200D-1F467 1F468-200D-1F468-200D-1F467-200D-1F466 1F468-200D-1F468-200D-1F466-200D-1F466 1F468-200D-1F468-200D-1F467-200D-1F467 1F469-200D-1F469-200D-1F466 1F469-200D-1F469-200D-1F467 1F469-200D-1F469-200D-1F467-200D-1F466 1F469-200D-1F469-200D-1F466-200D-1F466 1F469-200D-1F469-200D-1F467-200D-1F467 1F468-200D-1F466 1F468-200D-1F466-200D-1F466 1F468-200D-1F467 1F468-200D-1F467-200D-1F466 1F468-200D-1F467-200D-1F467 1F469-200D-1F466 1F469-200D-1F466-200D-1F466 1F469-200D-1F467 1F469-200D-1F467-200D-1F466 1F469-200D-1F467-200D-1F467 1F5E3-FE0F 1F464 1F465 1FAC2 1F46A 1F9D1-200D-1F9D1-200D-1F9D2 1F9D1-200D-1F9D1-200D-1F9D2-200D-1F9D2 1F9D1-200D-1F9D2 1F9D1-200D-1F9D2-200D-1F9D2 1F463 1FAC6'],
  ['🐻', 'Animals & nature', '1F435 1F412 1F98D 1F9A7 1F436 1F415 1F9AE 1F415-200D-1F9BA 1F429 1F43A 1F98A 1F99D 1F431 1F408 1F408-200D-2B1B 1F981 1F42F 1F405 1F406 1F434 1FACE 1FACF 1F40E 1F984 1F993 1F98C 1F9AC 1F42E 1F402 1F403 1F404 1F437 1F416 1F417 1F43D 1F40F 1F411 1F410 1F42A 1F42B 1F999 1F992 1F418 1F9A3 1F98F 1F99B 1F42D 1F401 1F400 1F439 1F430 1F407 1F43F-FE0F 1F9AB 1F994 1F987 1F43B 1F43B-200D-2744-FE0F 1F428 1F43C 1F9A5 1F9A6 1F9A8 1F998 1F9A1 1F43E 1F983 1F414 1F413 1F423 1F424 1F425 1F426 1F427 1F54A-FE0F 1F985 1F986 1F9A2 1F989 1F9A4 1FAB6 1F9A9 1F99A 1F99C 1FABD 1F426-200D-2B1B 1FABF 1F426-200D-1F525 1F438 1F40A 1F422 1F98E 1F40D 1F432 1F409 1F995 1F996 1F433 1F40B 1F42C 1F9AD 1F41F 1F420 1F421 1F988 1F419 1F41A 1FAB8 1FABC 1F980 1F99E 1F990 1F991 1F9AA 1F40C 1F98B 1F41B 1F41C 1F41D 1FAB2 1F41E 1F997 1FAB3 1F577-FE0F 1F578-FE0F 1F982 1F99F 1FAB0 1FAB1 1F9A0 1F490 1F338 1F4AE 1FAB7 1F3F5-FE0F 1F339 1F940 1F33A 1F33B 1F33C 1F337 1FABB 1F331 1FAB4 1F332 1F333 1F334 1F335 1F33E 1F33F 2618-FE0F 1F340 1F341 1F342 1F343 1FAB9 1FABA 1F344 1FABE'],
  ['🍔', 'Food & drink', '1F347 1F348 1F349 1F34A 1F34B 1F34B-200D-1F7E9 1F34C 1F34D 1F96D 1F34E 1F34F 1F350 1F351 1F352 1F353 1FAD0 1F95D 1F345 1FAD2 1F965 1F951 1F346 1F954 1F955 1F33D 1F336-FE0F 1FAD1 1F952 1F96C 1F966 1F9C4 1F9C5 1F95C 1FAD8 1F330 1FADA 1FADB 1F344-200D-1F7EB 1FADC 1F35E 1F950 1F956 1FAD3 1F968 1F96F 1F95E 1F9C7 1F9C0 1F356 1F357 1F969 1F953 1F354 1F35F 1F355 1F32D 1F96A 1F32E 1F32F 1FAD4 1F959 1F9C6 1F95A 1F373 1F958 1F372 1FAD5 1F963 1F957 1F37F 1F9C8 1F9C2 1F96B 1F371 1F358 1F359 1F35A 1F35B 1F35C 1F35D 1F360 1F362 1F363 1F364 1F365 1F96E 1F361 1F95F 1F960 1F961 1F366 1F367 1F368 1F369 1F36A 1F382 1F370 1F9C1 1F967 1F36B 1F36C 1F36D 1F36E 1F36F 1F37C 1F95B 2615 1FAD6 1F375 1F376 1F37E 1F377 1F378 1F379 1F37A 1F37B 1F942 1F943 1FAD7 1F964 1F9CB 1F9C3 1F9C9 1F9CA 1F962 1F37D-FE0F 1F374 1F944 1F52A 1FAD9 1F3FA'],
  ['⚽', 'Activities', '1F383 1F384 1F386 1F387 1F9E8 2728 1F388 1F389 1F38A 1F38B 1F38D 1F38E 1F38F 1F390 1F391 1F9E7 1F380 1F381 1F397-FE0F 1F39F-FE0F 1F3AB 1F396-FE0F 1F3C6 1F3C5 1F947 1F948 1F949 26BD 26BE 1F94E 1F3C0 1F3D0 1F3C8 1F3C9 1F3BE 1F94F 1F3B3 1F3CF 1F3D1 1F3D2 1F94D 1F3D3 1F3F8 1F94A 1F94B 1F945 26F3 26F8-FE0F 1F3A3 1F93F 1F3BD 1F3BF 1F6F7 1F94C 1F3AF 1FA80 1FA81 1F52B 1F3B1 1F52E 1FA84 1F3AE 1F579-FE0F 1F3B0 1F3B2 1F9E9 1F9F8 1FA85 1FAA9 1FA86 2660-FE0F 2665-FE0F 2666-FE0F 2663-FE0F 265F-FE0F 1F0CF 1F004 1F3B4 1F3AD 1F5BC-FE0F 1F3A8 1F9F5 1FAA1 1F9F6 1FAA2'],
  ['🚗', 'Travel & places', '1F30D 1F30E 1F30F 1F310 1F5FA-FE0F 1F5FE 1F9ED 1F3D4-FE0F 26F0-FE0F 1F30B 1F5FB 1F3D5-FE0F 1F3D6-FE0F 1F3DC-FE0F 1F3DD-FE0F 1F3DE-FE0F 1F3DF-FE0F 1F3DB-FE0F 1F3D7-FE0F 1F9F1 1FAA8 1FAB5 1F6D6 1F3D8-FE0F 1F3DA-FE0F 1F3E0 1F3E1 1F3E2 1F3E3 1F3E4 1F3E5 1F3E6 1F3E8 1F3E9 1F3EA 1F3EB 1F3EC 1F3ED 1F3EF 1F3F0 1F492 1F5FC 1F5FD 26EA 1F54C 1F6D5 1F54D 26E9-FE0F 1F54B 26F2 26FA 1F301 1F303 1F3D9-FE0F 1F304 1F305 1F306 1F307 1F309 2668-FE0F 1F3A0 1F6DD 1F3A1 1F3A2 1F488 1F3AA 1F682 1F683 1F684 1F685 1F686 1F687 1F688 1F689 1F68A 1F69D 1F69E 1F68B 1F68C 1F68D 1F68E 1F690 1F691 1F692 1F693 1F694 1F695 1F696 1F697 1F698 1F699 1F6FB 1F69A 1F69B 1F69C 1F3CE-FE0F 1F3CD-FE0F 1F6F5 1F9BD 1F9BC 1F6FA 1F6B2 1F6F4 1F6F9 1F6FC 1F68F 1F6E3-FE0F 1F6E4-FE0F 1F6E2-FE0F 26FD 1F6DE 1F6A8 1F6A5 1F6A6 1F6D1 1F6A7 2693 1F6DF 26F5 1F6F6 1F6A4 1F6F3-FE0F 26F4-FE0F 1F6E5-FE0F 1F6A2 2708-FE0F 1F6E9-FE0F 1F6EB 1F6EC 1FA82 1F4BA 1F681 1F69F 1F6A0 1F6A1 1F6F0-FE0F 1F680 1F6F8 1F6CE-FE0F 1F9F3 231B 23F3 231A 23F0 23F1-FE0F 23F2-FE0F 1F570-FE0F 1F55B 1F567 1F550 1F55C 1F551 1F55D 1F552 1F55E 1F553 1F55F 1F554 1F560 1F555 1F561 1F556 1F562 1F557 1F563 1F558 1F564 1F559 1F565 1F55A 1F566 1F311 1F312 1F313 1F314 1F315 1F316 1F317 1F318 1F319 1F31A 1F31B 1F31C 1F321-FE0F 2600-FE0F 1F31D 1F31E 1FA90 2B50 1F31F 1F320 1F30C 2601-FE0F 26C5 26C8-FE0F 1F324-FE0F 1F325-FE0F 1F326-FE0F 1F327-FE0F 1F328-FE0F 1F329-FE0F 1F32A-FE0F 1F32B-FE0F 1F32C-FE0F 1F300 1F308 1F302 2602-FE0F 2614 26F1-FE0F 26A1 2744-FE0F 2603-FE0F 26C4 2604-FE0F 1F525 1F4A7 1F30A'],
  ['💡', 'Objects', '1F453 1F576-FE0F 1F97D 1F97C 1F9BA 1F454 1F455 1F456 1F9E3 1F9E4 1F9E5 1F9E6 1F457 1F458 1F97B 1FA71 1FA72 1FA73 1F459 1F45A 1FAAD 1F45B 1F45C 1F45D 1F6CD-FE0F 1F392 1FA74 1F45E 1F45F 1F97E 1F97F 1F460 1F461 1FA70 1F462 1FAAE 1F451 1F452 1F3A9 1F393 1F9E2 1FA96 26D1-FE0F 1F4FF 1F484 1F48D 1F48E 1F507 1F508 1F509 1F50A 1F4E2 1F4E3 1F4EF 1F514 1F515 1F3BC 1F3B5 1F3B6 1F399-FE0F 1F39A-FE0F 1F39B-FE0F 1F3A4 1F3A7 1F4FB 1F3B7 1FA97 1F3B8 1F3B9 1F3BA 1F3BB 1FA95 1F941 1FA98 1FA87 1FA88 1FA89 1F4F1 1F4F2 260E-FE0F 1F4DE 1F4DF 1F4E0 1F50B 1FAAB 1F50C 1F4BB 1F5A5-FE0F 1F5A8-FE0F 2328-FE0F 1F5B1-FE0F 1F5B2-FE0F 1F4BD 1F4BE 1F4BF 1F4C0 1F9EE 1F3A5 1F39E-FE0F 1F4FD-FE0F 1F3AC 1F4FA 1F4F7 1F4F8 1F4F9 1F4FC 1F50D 1F50E 1F56F-FE0F 1F4A1 1F526 1F3EE 1FA94 1F4D4 1F4D5 1F4D6 1F4D7 1F4D8 1F4D9 1F4DA 1F4D3 1F4D2 1F4C3 1F4DC 1F4C4 1F4F0 1F5DE-FE0F 1F4D1 1F516 1F3F7-FE0F 1F4B0 1FA99 1F4B4 1F4B5 1F4B6 1F4B7 1F4B8 1F4B3 1F9FE 1F4B9 2709-FE0F 1F4E7 1F4E8 1F4E9 1F4E4 1F4E5 1F4E6 1F4EB 1F4EA 1F4EC 1F4ED 1F4EE 1F5F3-FE0F 270F-FE0F 2712-FE0F 1F58B-FE0F 1F58A-FE0F 1F58C-FE0F 1F58D-FE0F 1F4DD 1F4BC 1F4C1 1F4C2 1F5C2-FE0F 1F4C5 1F4C6 1F5D2-FE0F 1F5D3-FE0F 1F4C7 1F4C8 1F4C9 1F4CA 1F4CB 1F4CC 1F4CD 1F4CE 1F587-FE0F 1F4CF 1F4D0 2702-FE0F 1F5C3-FE0F 1F5C4-FE0F 1F5D1-FE0F 1F512 1F513 1F50F 1F510 1F511 1F5DD-FE0F 1F528 1FA93 26CF-FE0F 2692-FE0F 1F6E0-FE0F 1F5E1-FE0F 2694-FE0F 1F4A3 1FA83 1F3F9 1F6E1-FE0F 1FA9A 1F527 1FA9B 1F529 2699-FE0F 1F5DC-FE0F 2696-FE0F 1F9AF 1F517 26D3-FE0F-200D-1F4A5 26D3-FE0F 1FA9D 1F9F0 1F9F2 1FA9C 1FA8F 2697-FE0F 1F9EA 1F9EB 1F9EC 1F52C 1F52D 1F4E1 1F489 1FA78 1F48A 1FA79 1FA7C 1FA7A 1FA7B 1F6AA 1F6D7 1FA9E 1FA9F 1F6CF-FE0F 1F6CB-FE0F 1FA91 1F6BD 1FAA0 1F6BF 1F6C1 1FAA4 1FA92 1F9F4 1F9F7 1F9F9 1F9FA 1F9FB 1FAA3 1F9FC 1FAE7 1FAA5 1F9FD 1F9EF 1F6D2 1F6AC 26B0-FE0F 1FAA6 26B1-FE0F 1F9FF 1FAAC 1F5FF 1FAA7 1FAAA'],
  ['❤️', 'Symbols', '1F3E7 1F6AE 1F6B0 267F 1F6B9 1F6BA 1F6BB 1F6BC 1F6BE 1F6C2 1F6C3 1F6C4 1F6C5 26A0-FE0F 1F6B8 26D4 1F6AB 1F6B3 1F6AD 1F6AF 1F6B1 1F6B7 1F4F5 1F51E 2622-FE0F 2623-FE0F 2B06-FE0F 2197-FE0F 27A1-FE0F 2198-FE0F 2B07-FE0F 2199-FE0F 2B05-FE0F 2196-FE0F 2195-FE0F 2194-FE0F 21A9-FE0F 21AA-FE0F 2934-FE0F 2935-FE0F 1F503 1F504 1F519 1F51A 1F51B 1F51C 1F51D 1F6D0 269B-FE0F 1F549-FE0F 2721-FE0F 2638-FE0F 262F-FE0F 271D-FE0F 2626-FE0F 262A-FE0F 262E-FE0F 1F54E 1F52F 1FAAF 2648 2649 264A 264B 264C 264D 264E 264F 2650 2651 2652 2653 26CE 1F500 1F501 1F502 25B6-FE0F 23E9 23ED-FE0F 23EF-FE0F 25C0-FE0F 23EA 23EE-FE0F 1F53C 23EB 1F53D 23EC 23F8-FE0F 23F9-FE0F 23FA-FE0F 23CF-FE0F 1F3A6 1F505 1F506 1F4F6 1F6DC 1F4F3 1F4F4 2640-FE0F 2642-FE0F 26A7-FE0F 2716-FE0F 2795 2796 2797 1F7F0 267E-FE0F 203C-FE0F 2049-FE0F 2753 2754 2755 2757 3030-FE0F 1F4B1 1F4B2 2695-FE0F 267B-FE0F 269C-FE0F 1F531 1F4DB 1F530 2B55 2705 2611-FE0F 2714-FE0F 274C 274E 27B0 27BF 303D-FE0F 2733-FE0F 2734-FE0F 2747-FE0F 00A9-FE0F 00AE-FE0F 2122-FE0F 1FADF 0023-FE0F-20E3 002A-FE0F-20E3 0030-FE0F-20E3 0031-FE0F-20E3 0032-FE0F-20E3 0033-FE0F-20E3 0034-FE0F-20E3 0035-FE0F-20E3 0036-FE0F-20E3 0037-FE0F-20E3 0038-FE0F-20E3 0039-FE0F-20E3 1F51F 1F520 1F521 1F522 1F523 1F524 1F170-FE0F 1F18E 1F171-FE0F 1F191 1F192 1F193 2139-FE0F 1F194 24C2-FE0F 1F195 1F196 1F17E-FE0F 1F197 1F17F-FE0F 1F198 1F199 1F19A 1F201 1F202-FE0F 1F237-FE0F 1F236 1F22F 1F250 1F239 1F21A 1F232 1F251 1F238 1F234 1F233 3297-FE0F 3299-FE0F 1F23A 1F235 1F534 1F7E0 1F7E1 1F7E2 1F535 1F7E3 1F7E4 26AB 26AA 1F7E5 1F7E7 1F7E8 1F7E9 1F7E6 1F7EA 1F7EB 2B1B 2B1C 25FC-FE0F 25FB-FE0F 25FE 25FD 25AA-FE0F 25AB-FE0F 1F536 1F537 1F538 1F539 1F53A 1F53B 1F4A0 1F518 1F533 1F532'],
  ['🏳️', 'Flags', '1F3C1 1F6A9 1F38C 1F3F4 1F3F3-FE0F 1F3F3-FE0F-200D-1F308 1F3F3-FE0F-200D-26A7-FE0F 1F3F4-200D-2620-FE0F 1F1E6-1F1E8 1F1E6-1F1E9 1F1E6-1F1EA 1F1E6-1F1EB 1F1E6-1F1EC 1F1E6-1F1EE 1F1E6-1F1F1 1F1E6-1F1F2 1F1E6-1F1F4 1F1E6-1F1F6 1F1E6-1F1F7 1F1E6-1F1F8 1F1E6-1F1F9 1F1E6-1F1FA 1F1E6-1F1FC 1F1E6-1F1FD 1F1E6-1F1FF 1F1E7-1F1E6 1F1E7-1F1E7 1F1E7-1F1E9 1F1E7-1F1EA 1F1E7-1F1EB 1F1E7-1F1EC 1F1E7-1F1ED 1F1E7-1F1EE 1F1E7-1F1EF 1F1E7-1F1F1 1F1E7-1F1F2 1F1E7-1F1F3 1F1E7-1F1F4 1F1E7-1F1F6 1F1E7-1F1F7 1F1E7-1F1F8 1F1E7-1F1F9 1F1E7-1F1FB 1F1E7-1F1FC 1F1E7-1F1FE 1F1E7-1F1FF 1F1E8-1F1E6 1F1E8-1F1E8 1F1E8-1F1E9 1F1E8-1F1EB 1F1E8-1F1EC 1F1E8-1F1ED 1F1E8-1F1EE 1F1E8-1F1F0 1F1E8-1F1F1 1F1E8-1F1F2 1F1E8-1F1F3 1F1E8-1F1F4 1F1E8-1F1F5 1F1E8-1F1F6 1F1E8-1F1F7 1F1E8-1F1FA 1F1E8-1F1FB 1F1E8-1F1FC 1F1E8-1F1FD 1F1E8-1F1FE 1F1E8-1F1FF 1F1E9-1F1EA 1F1E9-1F1EC 1F1E9-1F1EF 1F1E9-1F1F0 1F1E9-1F1F2 1F1E9-1F1F4 1F1E9-1F1FF 1F1EA-1F1E6 1F1EA-1F1E8 1F1EA-1F1EA 1F1EA-1F1EC 1F1EA-1F1ED 1F1EA-1F1F7 1F1EA-1F1F8 1F1EA-1F1F9 1F1EA-1F1FA 1F1EB-1F1EE 1F1EB-1F1EF 1F1EB-1F1F0 1F1EB-1F1F2 1F1EB-1F1F4 1F1EB-1F1F7 1F1EC-1F1E6 1F1EC-1F1E7 1F1EC-1F1E9 1F1EC-1F1EA 1F1EC-1F1EB 1F1EC-1F1EC 1F1EC-1F1ED 1F1EC-1F1EE 1F1EC-1F1F1 1F1EC-1F1F2 1F1EC-1F1F3 1F1EC-1F1F5 1F1EC-1F1F6 1F1EC-1F1F7 1F1EC-1F1F8 1F1EC-1F1F9 1F1EC-1F1FA 1F1EC-1F1FC 1F1EC-1F1FE 1F1ED-1F1F0 1F1ED-1F1F2 1F1ED-1F1F3 1F1ED-1F1F7 1F1ED-1F1F9 1F1ED-1F1FA 1F1EE-1F1E8 1F1EE-1F1E9 1F1EE-1F1EA 1F1EE-1F1F1 1F1EE-1F1F2 1F1EE-1F1F3 1F1EE-1F1F4 1F1EE-1F1F6 1F1EE-1F1F7 1F1EE-1F1F8 1F1EE-1F1F9 1F1EF-1F1EA 1F1EF-1F1F2 1F1EF-1F1F4 1F1EF-1F1F5 1F1F0-1F1EA 1F1F0-1F1EC 1F1F0-1F1ED 1F1F0-1F1EE 1F1F0-1F1F2 1F1F0-1F1F3 1F1F0-1F1F5 1F1F0-1F1F7 1F1F0-1F1FC 1F1F0-1F1FE 1F1F0-1F1FF 1F1F1-1F1E6 1F1F1-1F1E7 1F1F1-1F1E8 1F1F1-1F1EE 1F1F1-1F1F0 1F1F1-1F1F7 1F1F1-1F1F8 1F1F1-1F1F9 1F1F1-1F1FA 1F1F1-1F1FB 1F1F1-1F1FE 1F1F2-1F1E6 1F1F2-1F1E8 1F1F2-1F1E9 1F1F2-1F1EA 1F1F2-1F1EB 1F1F2-1F1EC 1F1F2-1F1ED 1F1F2-1F1F0 1F1F2-1F1F1 1F1F2-1F1F2 1F1F2-1F1F3 1F1F2-1F1F4 1F1F2-1F1F5 1F1F2-1F1F6 1F1F2-1F1F7 1F1F2-1F1F8 1F1F2-1F1F9 1F1F2-1F1FA 1F1F2-1F1FB 1F1F2-1F1FC 1F1F2-1F1FD 1F1F2-1F1FE 1F1F2-1F1FF 1F1F3-1F1E6 1F1F3-1F1E8 1F1F3-1F1EA 1F1F3-1F1EB 1F1F3-1F1EC 1F1F3-1F1EE 1F1F3-1F1F1 1F1F3-1F1F4 1F1F3-1F1F5 1F1F3-1F1F7 1F1F3-1F1FA 1F1F3-1F1FF 1F1F4-1F1F2 1F1F5-1F1E6 1F1F5-1F1EA 1F1F5-1F1EB 1F1F5-1F1EC 1F1F5-1F1ED 1F1F5-1F1F0 1F1F5-1F1F1 1F1F5-1F1F2 1F1F5-1F1F3 1F1F5-1F1F7 1F1F5-1F1F8 1F1F5-1F1F9 1F1F5-1F1FC 1F1F5-1F1FE 1F1F6-1F1E6 1F1F7-1F1EA 1F1F7-1F1F4 1F1F7-1F1F8 1F1F7-1F1FA 1F1F7-1F1FC 1F1F8-1F1E6 1F1F8-1F1E7 1F1F8-1F1E8 1F1F8-1F1E9 1F1F8-1F1EA 1F1F8-1F1EC 1F1F8-1F1ED 1F1F8-1F1EE 1F1F8-1F1EF 1F1F8-1F1F0 1F1F8-1F1F1 1F1F8-1F1F2 1F1F8-1F1F3 1F1F8-1F1F4 1F1F8-1F1F7 1F1F8-1F1F8 1F1F8-1F1F9 1F1F8-1F1FB 1F1F8-1F1FD 1F1F8-1F1FE 1F1F8-1F1FF 1F1F9-1F1E6 1F1F9-1F1E8 1F1F9-1F1E9 1F1F9-1F1EB 1F1F9-1F1EC 1F1F9-1F1ED 1F1F9-1F1EF 1F1F9-1F1F0 1F1F9-1F1F1 1F1F9-1F1F2 1F1F9-1F1F3 1F1F9-1F1F4 1F1F9-1F1F7 1F1F9-1F1F9 1F1F9-1F1FB 1F1F9-1F1FC 1F1F9-1F1FF 1F1FA-1F1E6 1F1FA-1F1EC 1F1FA-1F1F2 1F1FA-1F1F3 1F1FA-1F1F8 1F1FA-1F1FE 1F1FA-1F1FF 1F1FB-1F1E6 1F1FB-1F1E8 1F1FB-1F1EA 1F1FB-1F1EC 1F1FB-1F1EE 1F1FB-1F1F3 1F1FB-1F1FA 1F1FC-1F1EB 1F1FC-1F1F8 1F1FD-1F1F0 1F1FE-1F1EA 1F1FE-1F1F9 1F1FF-1F1E6 1F1FF-1F1F2 1F1FF-1F1FC 1F3F4-E0067-E0062-E0065-E006E-E0067-E007F 1F3F4-E0067-E0062-E0073-E0063-E0074-E007F 1F3F4-E0067-E0062-E0077-E006C-E0073-E007F']
];
const DM_TONES = ['', '1F3FB', '1F3FC', '1F3FD', '1F3FE', '1F3FF'], DM_TONE_NAMES = ['Default', 'Light', 'Medium-light', 'Medium', 'Medium-dark', 'Dark'];
const dmCp = code => String.fromCodePoint(...code.split('-').map(h => parseInt(h, 16)));
function dmTone(code, t) {   // add skin-tone modifier after every person/hand in the sequence (families, couples, handshakes included)
  if (!t) return dmCp(code); const p = code.split('-'), out = [];
  for (let i = 0; i < p.length; i++) { out.push(p[i]); if (DM_EMOJI_BASES.has(p[i]) && !(p[i] === '1F91D' && p[i - 1] === '200D')) { if (p[i + 1] === 'FE0F') i++; out.push(DM_TONES[t]); } }
  return dmCp(out.join('-'));
}
function dmEmojiInit(panel, btn, ta) {   // built-in emoji picker; keeps the textarea focused and inserts at the caret
  const REC = 'drafts_dm_emoji', SKIN = 'drafts_dm_skin'; let recents = [], cat = 'Smileys', tone = 0;
  try { recents = JSON.parse(localStorage.getItem(REC) || '[]').slice(0, 24); } catch (e) {}
  try { tone = Math.max(0, Math.min(5, parseInt(localStorage.getItem(SKIN), 10) || 0)); } catch (e) {}
  const tabs = el('div', 'dm-etabs'), grid = el('div', 'dm-egrid'), skin = el('div', 'dm-eskin'); panel.append(tabs, grid, skin);
  const put = ch => {
    const s = ta.selectionStart, e = ta.selectionEnd;
    if (ta.value.length - (e - s) + ch.length > (ta.maxLength > 0 ? ta.maxLength : 2000)) return;
    ta.setRangeText(ch, s, e, 'end'); ta.dispatchEvent(new Event('input'));
    recents = [ch].concat(recents.filter(x => x !== ch)).slice(0, 24); try { localStorage.setItem(REC, JSON.stringify(recents)); } catch (err) {}
    ta.focus();
  };
  const draw = () => {
    const all = (recents.length ? [['🕘', 'Recent', recents, false]] : []).concat(DM_EMOJI.map(([i, n, s]) => { const codes = s.split(' '); return [i, n, codes, codes.some(c => c.endsWith('*'))]; }));
    if (!all.some(c => c[1] === cat)) cat = all[0][1];
    tabs.textContent = ''; grid.textContent = ''; skin.textContent = '';
    all.forEach(([ic, n]) => { const t = el('button', 'dm-etab' + (n === cat ? ' on' : ''), ic); t.type = 'button'; t.title = n; t.setAttribute('aria-label', n); t.onmousedown = e => e.preventDefault(); t.onclick = () => { cat = n; grid.scrollTop = 0; draw(); }; tabs.appendChild(t); });
    const cur = all.find(c => c[1] === cat), list = cur[0] === '🕘' ? cur[2] : cur[2].map(c => c.endsWith('*') ? dmTone(c.slice(0, -1), tone) : dmCp(c));
    list.forEach(ch => { const b = el('button', 'dm-eb', ch); b.type = 'button'; b.onmousedown = e => e.preventDefault(); b.onclick = () => put(ch); grid.appendChild(b); });
    skin.classList.toggle('hide', !cur[3]);
    if (cur[3]) {
      skin.appendChild(el('small', '', 'Skin tone'));
      DM_TONES.forEach((_, i) => { const b = el('button', 'dm-esk' + (i === tone ? ' on' : ''), dmTone('270B', i)); b.type = 'button'; b.title = DM_TONE_NAMES[i]; b.setAttribute('aria-label', DM_TONE_NAMES[i] + ' skin tone'); b.setAttribute('aria-pressed', i === tone ? 'true' : 'false'); b.onmousedown = e => e.preventDefault(); b.onclick = () => { tone = i; try { localStorage.setItem(SKIN, String(i)); } catch (err) {} draw(); }; skin.appendChild(b); });
    }
    renderEmoji(panel, true);
  };
  btn.onmousedown = e => e.preventDefault();
  btn.onclick = () => { const open = panel.classList.contains('hide'); panel.classList.toggle('hide', !open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) draw(); ta.focus(); };
}
document.addEventListener('click', e => { const p = document.querySelector('.dm-emoji:not(.hide)'); if (!p) return; const path = e.composedPath ? e.composedPath() : []; if (!path.includes(p) && !path.some(n => n.classList && n.classList.contains('dm-emo'))) p.classList.add('hide'); });   /* composedPath: tab/tone buttons are rebuilt on click, so e.target is already detached here */
function drawMsgs() {
  const L = dm.list; if (!L) return; const keep = L.scrollTop; L.textContent = '';
  if (dm.more) { const b = el('button', 'dm-ab', 'Load older messages'); b.onclick = dmOlder; L.appendChild(b); }
  const c = dm.convs.find(x => x.id === view.cid); let prev = null;
  if (c && !dm.more) L.appendChild(dmIntro(c));
  const gapOf = (a, b) => !a || new Date(b.created_at) - new Date(a.created_at) > 108e5;   // same 3-hour rule as the time separators
  dm.msgs.forEach((m, i) => {
    const gap = gapOf(prev, m);
    if (gap) L.appendChild(el('div', 'dm-sep', dmStamp(m.created_at)));
    const nxt = dm.msgs[i + 1], mine = m.sender_id === me.id, same = !!prev && prev.sender_id === m.sender_id && !gap;
    const last = !nxt || nxt.sender_id !== m.sender_id || gapOf(m, nxt);
    const line = el('div', 'dm-line' + (mine ? ' me' : '') + (same ? '' : ' first') + (last ? ' last' : ''));
    if (!mine) { const slot = el('div', 'dm-avs'); if (last) { const p = profilesById[m.sender_id]; if (p) slot.appendChild(avatar(p)); } line.appendChild(slot); }
    const row = el('div', 'dm-m' + (mine ? ' me' : '') + (same ? ' cont' : '')), bub = el('div', 'dm-b' + (m.deleted_at ? ' gone' : '') + (m.image_url && !m.body && !m.reply_to && !m.deleted_at ? ' img' : ''));
    if (c && c.is_group && !mine && !same) row.appendChild(el('small', 'dm-who', profilesById[m.sender_id]?.display_name || 'Unknown'));
    if (m.reply_to) { const q = dm.msgs.find(x => x.id === m.reply_to); bub.appendChild(el('div', 'dm-q2', q ? (q.deleted_at ? 'Deleted message' : q.body || 'Photo') : 'Earlier message')); }
    if (m.deleted_at) bub.appendChild(document.createTextNode('Message deleted'));
    else { if (m.image_url) dmImg(m.image_url, bub); if (m.body) dmText(bub, m.body); }
    row.appendChild(bub);
    if (!m.deleted_at && (dm.react[m.id] || []).length) {
      const box = el('div', 'dm-rx'), cnt = {}; (dm.react[m.id]).forEach(r => { cnt[r.emoji] = (cnt[r.emoji] || 0) + 1; });
      const mineE = ((dm.react[m.id]).find(r => r.user_id === me.id) || {}).emoji;
      DM_REACTS.filter(e => cnt[e]).forEach(e => { const c = el('button', 'dm-chip' + (mineE === e ? ' on' : ''), e + ' ' + cnt[e]); c.type = 'button'; c.onclick = ev => { ev.stopPropagation(); dmReact(m, e); }; box.appendChild(c); });
      row.appendChild(box);
    }
    if (!m.deleted_at) {
      const act = el('div', 'dm-act'), more = el('button', 'dm-ab dm-more'); more.type = 'button'; more.title = 'More'; more.setAttribute('aria-label', 'Message actions'); more.innerHTML = DM_ICO.more;
      more.onclick = e => { e.stopPropagation(); dmMenu(more, m); }; act.appendChild(more); row.appendChild(act); dmLongPress(bub, m);
    }
    line.appendChild(row); L.appendChild(line);
    if (last) L.appendChild(el('div', 'dm-time' + (mine ? ' me' : ''), dmTime(m.created_at) + (mine && !m.deleted_at ? ' ✓' : '')));
    prev = m;
  });
  const lm = [...dm.msgs].reverse().find(x => !x.deleted_at);
  if (lm && lm.sender_id === me.id) { const o = (dm.mem[view.cid] || []).filter(x => x.user_id !== me.id); if (o.length && o.every(x => new Date(x.last_read_at) >= new Date(lm.created_at))) L.appendChild(el('div', 'dm-seen', 'Seen')); }
  L.scrollTop = keep;
}
async function dmImg(path, bub) {
  const im = el('img', 'dm-img'); im.alt = 'Photo'; bub.appendChild(im);
  if (!dm.urls[path]) { const { data } = await sb.storage.from('dm-media').createSignedUrl(path, 3600); dm.urls[path] = data && data.signedUrl; }
  if (dm.urls[path]) { im.src = dm.urls[path]; im.onclick = () => window.open(dm.urls[path], '_blank', 'noopener'); } else im.remove();
}
async function dmOlder() {
  const first = dm.msgs[0]; if (!first) return;
  const { data } = await sb.from('dm_messages').select('*').eq('conversation_id', view.cid).lt('created_at', first.created_at).order('created_at', { ascending: false }).limit(60);
  const older = (data || []).reverse(); await dmLoadReacts(older); dm.msgs = older.concat(dm.msgs); dm.more = (data || []).length === 60; drawMsgs();
}
function dmPush(m, mine) {
  if (view.t !== 'dm' || view.cid !== m.conversation_id || !dm.list) return;
  if (!mine) dmTypeDrop(m.sender_id);
  if (dm.ready !== m.conversation_id) { dm.pend.push(m); return; }   // chat still loading: merge once the history arrives
  if (dm.msgs.some(x => x.id === m.id)) return;
  const near = mine || dm.list.scrollHeight - dm.list.scrollTop - dm.list.clientHeight < 220; dm.msgs.push(m); drawMsgs(); if (near) scrollEnd();
}
async function dmRead(cid) {
  const last = dm.msgs[dm.msgs.length - 1], t = new Date(Math.max(Date.now(), last ? new Date(last.created_at).getTime() : 0)).toISOString();
  dm.unread[cid] = 0; dmBadge();
  await sb.from('dm_members').update({ last_read_at: t }).eq('conversation_id', cid).eq('user_id', me.id);
}
function dmReply(m) {
  dm.replyTo = m; const r = document.querySelector('.dm-reply'); if (!r) return; r.textContent = ''; r.classList.toggle('hide', !m); if (!m) return;
  r.appendChild(el('span', '', 'Replying to ' + (profilesById[m.sender_id]?.display_name || '') + ': ' + (m.body || 'Photo').slice(0, 60)));
  const x = el('button', '', '×'); x.onclick = () => dmReply(null); r.appendChild(x); document.querySelector('.dm-form textarea').focus();
}
async function dmDelete(m) {
  if (!await confirmX('Delete message?', 'It will be deleted for everyone in the conversation.', 'Delete', true)) return;
  const ts = new Date().toISOString(), { data: done, error } = await sb.from('dm_messages').update({ deleted_at: ts }).eq('id', m.id).select('id');
  if (error) return dmErr(error);
  if (!done || !done.length) return dmErr({ message: 'Couldn\u2019t delete that message' }); Object.assign(m, { deleted_at: ts, body: '', image_url: null }); drawMsgs();
}
function dmInfo(cid) {
  const c = dm.convs.find(x => x.id === cid); if (!c) return;
  const d = makeDlg('dmInfo'), box = el('div', 'dm-dlg'), owner = mySeat(cid).role === 'owner', mem = dm.mem[cid] || []; d.appendChild(box);
  box.appendChild(el('h3', '', c.is_group ? 'Group details' : 'Conversation'));
  if (c.is_group && owner) {
    const n = el('input', 'dm-in'); n.value = c.name || ''; n.maxLength = 50; const s = el('button', 'btn-post', 'Rename');
    s.onclick = async () => { const v = n.value.trim(); if (!v) return; const r = await sb.from('dm_conversations').update({ name: v }).eq('id', cid); if (r.error) return dmErr(r.error); c.name = v; toast('Renamed'); d.close(); dmHead(); dmRefresh(); };
    box.append(n, s);
  }
  mem.forEach(m => {
    const p = profilesById[m.user_id]; if (!p) return; const r = el('div', 'dm-u'), t = el('div'); r.appendChild(avatar(p));
    t.append(el('b', '', p.display_name + (m.role === 'owner' && c.is_group ? ' · owner' : '')), el('small', '', '@' + p.handle)); r.appendChild(t);
    if (c.is_group && owner && m.user_id !== me.id) { const x = el('button', 'dm-ab', 'Remove'); x.onclick = async () => { const r2 = await sb.rpc('dm_remove_member', { cid, uid: m.user_id }); if (r2.error) return dmErr(r2.error); await loadDMs(); dmInfo(cid); }; r.appendChild(x); }
    box.appendChild(r);
  });
  const mu = el('button', 'dm-ab', mySeat(cid).muted ? 'Unmute notifications' : 'Mute notifications');
  mu.onclick = async () => { const v = !mySeat(cid).muted, r = await sb.from('dm_members').update({ muted: v }).eq('conversation_id', cid).eq('user_id', me.id); if (r.error) return dmErr(r.error); mySeat(cid).muted = v; dmBadge(); d.close(); };
  box.appendChild(mu);
  if (c.is_group) {
    if (owner) { const a = el('button', 'dm-ab', 'Add people'); a.onclick = () => { d.close(); dmPicker({ title: 'Add people', confirm: 'Add', exclude: mem.map(m => m.user_id), onDone: async ids => { const r = await sb.rpc('dm_add_members', { cid, uids: ids }); if (r.error) throw r.error; await loadDMs(); } }); }; box.appendChild(a); }
    const l = el('button', 'dm-ab danger', 'Leave group');
    l.onclick = async () => { d.close(); if (!await confirmX('Leave this group?', 'You won’t get any more messages from it.', 'Leave', true)) return; const r = await sb.rpc('dm_remove_member', { cid, uid: me.id }); if (r.error) return dmErr(r.error); await loadDMs(); d.close(); Route.hash = '#/messages'; };
    box.appendChild(l);
  }
  d.showModal();
}
function startDMLive() {
  if (dm.ch || !me) return;
  loadDMs().then(() => { dmRefresh(); });
  dm.ch = sb.channel('dm')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages' }, async pl => {
      const m = pl.new; if (!dm.convs.some(c => c.id === m.conversation_id)) await loadDMs();
      const c = dm.convs.find(x => x.id === m.conversation_id); if (!c) return;
      c.last_message_at = m.created_at; c.last_preview = (m.body || 'Photo').slice(0, 80); dm.convs.sort((a, b) => new Date(b.last_message_at) - new Date(a.last_message_at));
      if (view.t === 'dm' && view.cid === c.id && (!document.hidden || m.sender_id === me.id)) { dmPush(m, m.sender_id === me.id); if (m.sender_id !== me.id) dmRead(c.id); }
      else if (m.sender_id !== me.id) { if (view.t === 'dm' && view.cid === c.id) dmPush(m, false); dm.unread[c.id] = (dm.unread[c.id] || 0) + 1; if (!mySeat(c.id).muted) toast('New message from ' + (profilesById[m.sender_id]?.display_name || 'someone')); }
      dmBadge(); dmRefresh();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'dm_messages' }, pl => { const x = dm.msgs.find(q => q.id === pl.new.id); if (x && pl.new.deleted_at) { Object.assign(x, pl.new); drawMsgs(); } })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'dm_members' }, pl => { const m = (dm.mem[pl.new.conversation_id] || []).find(x => x.user_id === pl.new.user_id); if (m) { Object.assign(m, pl.new); if (view.t === 'dm' && view.cid === pl.new.conversation_id) drawMsgs(); } })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_reactions' }, pl => {
      const del = pl.eventType === 'DELETE', r = del ? pl.old : pl.new;   // DELETE carries only the primary key; ignored unless the message is open here
      if (!r || !r.message_id || !dm.msgs.some(x => x.id === r.message_id)) return;
      dmSetReact(r.message_id, r.user_id, del ? null : r.emoji); drawMsgs();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_members' }, () => loadDMs().then(() => { dmRefresh(); }))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'dm_members' }, pl => {
      const o = pl.old || {}; if (!o.conversation_id || !dm.convs.some(c => c.id === o.conversation_id)) return;   // DELETE events aren't RLS-filtered: ignore other people's chats
      loadDMs().then(() => {
        if (view.t === 'dm' && view.cid && !dm.convs.some(c => c.id === view.cid)) { toast('You are no longer in this conversation'); Route.hash = '#/messages'; }
        else dmRefresh();
      });
    })
    .subscribe();
}

// messages that arrived while the tab was in the background are read once you come back to the chat
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && view.t === 'dm' && view.cid && dm.unread[view.cid]) dmRead(view.cid); });

let admHook = null;
function ensureLive() {
  if (liveCh) return;
  liveCh = sb.channel('live').on('postgres_changes', { event: '*', schema: 'public' }, pl => {
    if (pl.table && pl.table.startsWith('dm_')) return;
    if (pl.table === 'profiles' && pl.new && me && pl.new.id === me.id) applyProfileRow(pl.new);
    if (pl.table === 'tickets') refreshTicketCount().then(() => admHook && admHook('tickets'));
    if (pl.table === 'announcements') loadAnnouncement();
    if (pl.table === 'site_state') loadMaint();
    if (pl.table === 'reports') { refreshReportCount(); if (admHook) admHook('reports'); }
    if (!booted) return;
    clearTimeout(timer); timer = setTimeout(load, 300);
  }).subscribe();
  startDMLive();
}

function openChangeUsername() {
  closeSettings();
  const wrap = el('div');
  const p = el('p', null, 'Your username is how people find and @mention you. Your old one becomes available to others straight away.');
  p.style.cssText = 'color:var(--muted);font-size:14px;line-height:1.5;margin-bottom:14px';
  const row = el('div', 'uname-row'); const at = el('span', null, '@');
  const inp = el('input'); inp.value = me.handle; inp.maxLength = 20; inp.autocomplete = 'off'; inp.spellcheck = false;
  row.append(at, inp);
  const hint = el('div', 'uname-hint', '2–20 letters, numbers or _');
  wrap.append(p, row, hint);
  let ok = true;
  const check = () => {
    const raw = inp.value.trim().replace(/^@+/, ''), v = raw.toLowerCase();
    const taken = profilesByHandle[v] && profilesByHandle[v].id !== me.id;
    if (raw === me.handle) { ok = false; hint.className = 'uname-hint'; hint.textContent = 'That’s already your username'; }
    else if (!/^\w{2,20}$/.test(v)) { ok = false; hint.className = 'uname-hint bad'; hint.textContent = '2–20 letters, numbers or _'; }
    else if (taken) { ok = false; hint.className = 'uname-hint bad'; hint.textContent = '@' + v + ' is already taken'; }
    else { ok = true; hint.className = 'uname-hint good'; hint.textContent = '@' + raw + ' is available'; }
  };
  inp.oninput = check;
  mkModal('Change username', wrap, [['Cancel', 'btn-outline', c => c()], ['Save', 'btn-post', async (c, bt) => {
    check(); if (!ok) return;
    const v = inp.value.trim().replace(/^@+/, '');
    bt.disabled = true;
    const { error } = await sb.rpc('change_username', { new_handle: v });
    if (error) { hint.className = 'uname-hint bad'; hint.textContent = error.message; bt.disabled = false; return; }
    const old = me.handle;
    if (Route.hash.toLowerCase() === '#/profile/' + old.toLowerCase()) Route.replace('#/profile/' + v);
    c(); toast('Username changed to @' + v);
    boot(me.id);
  }]]);
  setTimeout(() => { inp.focus(); inp.select(); }, 60);
}

function showAuth(on){ $('authView').classList.toggle('hide',!on); $('appView').classList.toggle('hide',on); }
let step = 1, pendingPhoto = null, pickedPhoto = null;
function setSignup(v){
  signup=v; pickedPhoto = null;
  $('aPhoto').value = ''; $('aPhotoPrev').style.backgroundImage = ''; $('aPhotoPrev').classList.remove('has');
  $('aSwap').textContent = v ? 'Already have an account? Sign in' : 'Create an account';
  $('aPass').autocomplete = v ? 'new-password' : 'current-password';
  $('aEmailLbl').textContent = v ? 'Email' : 'Email or username';
  showStep(1);
}
function showStep(n){
  const back = n < step;
  step = n;
  const off = (id, x) => $(id).classList.toggle('hide', x);
  off('signupFields', !signup || n !== 1);
  off('aEmailWrap', signup && n !== 2);
  off('aPwWrap', signup && n !== 1);
  off('aPhotoStep', !signup || n !== 3);
  off('aSteps', !signup);
  off('aBack', !signup || n === 1);
  off('aSwap', signup && n !== 1);
  [...$('aSteps').children].forEach((el, i) => el.classList.toggle('on', i < n));
  $('authSub').textContent = !signup ? 'Sign in to Drafts' : ['Create your account', 'What’s your email?', 'Add a profile picture'][n - 1];
  $('aGo').textContent = !signup ? 'Sign in' : n < 3 ? 'Next' : pickedPhoto ? 'Create account' : 'Skip and create account';
  $('aErr').textContent = '';
  const form = $('aGo').parentElement;
  form.classList.remove('slide', 'slide-back'); void form.offsetWidth; form.classList.add(back ? 'slide-back' : 'slide');
}
$('aBack').onclick = () => showStep(step - 1);
$('aPhoto').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  if (!f.type.startsWith('image/')) { $('aErr').textContent = 'Pick an image file.'; return; }
  pickedPhoto = f;
  $('aPhotoPrev').style.backgroundImage = `url("${URL.createObjectURL(f)}")`;
  $('aPhotoPrev').classList.add('has');
  $('aGo').textContent = 'Create account'; $('aErr').textContent = '';
};

// intro plays once per visit; after that the screen just appears
(() => {
  const view = $('authView'), lines = [...view.querySelectorAll('.signin-drafts li')];
  let seen = false;
  try { seen = !!sessionStorage.getItem('drafts_intro'); sessionStorage.setItem('drafts_intro', '1'); } catch (e) {}
  if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) { view.classList.add('seen'); return; }
  const text = lines.map(li => li.textContent);
  const nodes = lines.map(li => li.querySelector('s') || li);
  nodes.forEach(n => { n.textContent = ''; n.classList.add('waiting'); });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  (async () => {
    await wait(500);
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].classList.add('typing');
      for (const ch of text[i]) { nodes[i].textContent += ch; await wait(i === 2 ? 70 : 28); }
      await wait(250);
      nodes[i].classList.remove('typing', 'waiting');
      await wait(350);
    }
    view.classList.add('seen');
  })();
})();
$('aSwap').onclick = () => setSignup(!signup);
$('aShow').onclick = () => {
  const show = $('aPass').type === 'password';
  $('aPass').type = show ? 'text' : 'password';
  $('aShow').textContent = show ? 'Hide' : 'Show';
  $('aShow').setAttribute('aria-pressed', show);
};
$('authView').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') $('aGo').click(); });
async function authSubmit() {
  const email=$('aEmail').value.trim(), password=$('aPass').value, err=$('aErr');
  err.textContent='';
  if (!signup) {
    let loginEmail = email;
    if (!email.includes('@')) {
      const { data: found, error: le } = await sb.rpc('login_email', { h: email, pw: password });
      if (le) { err.textContent = le.message; return; }
      if (!found) { err.textContent = 'Wrong username or password.'; return; }
      loginEmail = found;
    }
    const {error} = await sb.auth.signInWithPassword({email: loginEmail, password});
    if (error) err.textContent=error.message;
    return;
  }
  const handle = $('aHandle').value.trim().replace(/^@+/, ''), name = $('aName').value.trim();
  if (step === 1) {
    if (!name) { err.textContent = 'Enter a display name.'; return; }
    if (!/^\w{2,20}$/.test(handle)) { err.textContent = 'Username: 2-20 letters, numbers or _'; return; }
    if (password.length < 6) { err.textContent = 'Password needs at least 6 characters.'; return; }
    const {data: problem} = await sb.rpc('handle_problem', {p_handle: handle});
    if (problem) { err.textContent = problem; return; }
    showStep(2); $('aEmail').focus(); return;
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) { showStep(2); err.textContent = 'Enter a valid email.'; return; }
  if (step === 2) { showStep(3); return; }
  pendingPhoto = pickedPhoto;
  const {data, error} = await sb.auth.signUp({email, password, options: {data: {handle, name, color: '#38bdf8'}}});
  if (error) { pendingPhoto = null; showStep(2); err.textContent = error.message; }
  else if (!data.session) {
    pendingPhoto = null; setSignup(false);
    err.textContent = 'Check your email to confirm, then sign in. You can add a photo from your profile.';
  }
}
$('aGo').onclick = async () => {
  if ($('aGo').disabled) return;
  $('aGo').disabled = true;
  try { await authSubmit(); } finally { $('aGo').disabled = false; }
};
sb.auth.onAuthStateChange((_e,s)=>{ if(s) { if (booted && me && me.id===s.user.id) return; boot(s.user.id); } else { booted=false; me=null; resetSession(); if (liveCh) { sb.removeChannel(liveCh); liveCh=null; } if (dm.ch) { sb.removeChannel(dm.ch); dm.ch = null; } dmTypeStop(); dm.react = {}; dm.convs = []; dm.mem = {}; dm.unread = {}; dm.loaded = false; dm.split = null; dm.list = null; dm.msgs = []; dm.urls = {}; dm.replyTo = null; showAuth(true); clearInterval(modTick); modSig = ''; $('banView').classList.add('hide'); } });

let mfaBusy = null;   // uid being booted / verified: extra auth events for it must not start a second boot()
async function boot(uid) {
  if (mfaBusy === uid) return;
  mfaBusy = uid;
  try { if (!(await mfaGate())) return; await bootMain(uid); }
  finally { setTimeout(() => { if (mfaBusy === uid) mfaBusy = null; }, 800); }
}
async function bootMain(uid) {
  const {data,error} = await sb.from('profiles').select('*').eq('id',uid).maybeSingle();
  if (!data) { showAuth(true); $('aErr').textContent='Profile missing. '+(error?.message||''); return; }
  if (pendingPhoto) {
    const file = pendingPhoto; pendingPhoto = null; me = data;
    const url = await upl(file);
    if (url) {
      const { error: e } = await sb.from('profiles').update({ avatar_url: url }).eq('id', uid);
      if (e) alert('Your account was made, but the photo didn’t save: ' + e.message); else data.avatar_url = url;
    }
  }
  me = data; await loadMaint();
  if (maint.on && !data.is_admin) { booted = false; ensureLive(); return; }
  const mk = modKind(data);
  if (mk) { me = data; booted = false; ensureLive(); showModScreen(data, mk); return; }
  me=data; booted=true;
  $('banView').classList.add('hide'); $('banView').classList.remove('leaving');
  showAuth(false);
  $('admBtn').classList.toggle('hide', !(me.is_admin || me.is_bug_tester));
  $('admLbl').textContent = me.is_admin ? 'Admin' : 'Tickets';
  plusRefresh(); setTimeout(plusWatch, 800);
  applyOfficial();
  if (me.is_admin) refreshReportCount(); else setReportCount(0);
  refreshTicketCount();
  avatar(me, $('composerAv'));
  avatar(me, $('modalAv'));
  const pill=$('mePill'); pill.innerHTML='';
  const pillAv = avatar(me);
  pillAv.onclick = null;
  pill.appendChild(pillAv);
  const meta=el('div','meta');
  meta.innerHTML=`<div style="font-weight:700;font-size:14px">${esc(me.display_name)}</div><div style="color:var(--muted);font-size:12px">@${esc(me.handle)}</div>`;
  pill.appendChild(meta);
  const dots=el('span','pill-more'); dots.innerHTML=X_ICO.more; pill.appendChild(dots);
  restoreDraft();
  await load();
  handleRoute();
  clearTimeout(timer);
  ensureLive();
}

/* ---- pagination: the feed loads a growing window of newest posts; likes are fetched only for loaded posts ---- */
const POST_PAGE = 100, POST_SEL = '*, profiles!posts_user_id_fkey(*)';
let postWindow = POST_PAGE, postsEnd = false, loadingMore = false;
const extraPosts = new Map(), threadTried = new Set(), threadPending = new Set();
let loadSeq = 0, lastLoad = null, windowFloor = 0;
const byNewest = (a, b) => new Date(b.created_at) - new Date(a.created_at);
async function fetchLikesFor(ids) {
  const chunks = []; for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80));
  const res = await Promise.all(chunks.map(c => sb.from('likes').select('*').in('post_id', c)));
  return res.flatMap(r => r.data || []);
}
function updateMore() {
  const m = $('feedMore'); if (!m) return;
  m.classList.toggle('hide', postsEnd || !['all', 'following', 'user', 'search', 'bookmarks'].includes(view.t) || document.body.classList.contains('on-admin'));
}
async function loadMorePosts() {
  for (let i = 0; i < 5 && !loadingMore && !postsEnd; i++) {
    loadingMore = true; postWindow += POST_PAGE;
    try { await load(); } catch (e) { postWindow -= POST_PAGE; postsEnd = false; } finally { loadingMore = false; }
    const m = $('feedMore'); if (!m || m.classList.contains('hide') || m.getBoundingClientRect().top > innerHeight + 600) break;
  }
}
async function ensureThread(id) {
  if (!id || threadTried.has(id)) return; threadTried.add(id); threadPending.add(id);
  try { await fetchThread(id); }
  finally { threadPending.delete(id); if (view.t === 'post' && view.postId === id) render(false); }
}
async function fetchThread(id) {
  const [a, r] = await Promise.all([
    sb.from('posts').select(POST_SEL).eq('id', id).maybeSingle(),
    sb.from('posts').select(POST_SEL).eq('parent_id', id).order('created_at', { ascending: false }).limit(100)
  ]);
  const add = [...(a.data ? [a.data] : []), ...(r.data || [])];
  let cur = a.data;
  for (let i = 0; cur && cur.parent_id && i < 10; i++) {
    const have = posts.find(x => x.id === cur.parent_id); if (have) { cur = have; continue; }
    const { data } = await sb.from('posts').select(POST_SEL).eq('id', cur.parent_id).maybeSingle();
    if (!data) break; add.push(data); cur = data;
  }
  const fresh = add.filter(x => !posts.some(q => q.id === x.id) && !isHiddenUser(x.user_id));
  if (!fresh.length) return;
  fresh.forEach(x => { if (!x.profiles && profilesById[x.user_id]) x.profiles = profilesById[x.user_id]; extraPosts.set(x.id, x); posts.push(x); });
  posts.sort(byNewest);
  (await fetchLikesFor(fresh.map(x => x.id))).forEach(l => { if (!likes.some(q => q.post_id === l.post_id && q.user_id === l.user_id)) likes.push(l); });
}
// posts that are needed but older than the loaded window (repost/quote sources, bookmarks, pins)
async function fetchPostsByIds(ids) {
  const chunks = []; for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80));
  const res = await Promise.all(chunks.map(c => sb.from('posts').select(POST_SEL).in('id', c)));
  return { data: res.flatMap(r => r.data || []), error: res.find(r => r.error)?.error || null };
}
function load() { const my = ++loadSeq; return (lastLoad = runLoad(my)); }
async function runLoad(my) {
  if (!me) return;
  if (!liveRendered) showSkeleton();
  const [p,f,pr] = await Promise.all([
    sb.from('posts')
      .select(POST_SEL)
      .order('created_at',{ascending:false})
      .limit(postWindow),
    sb.from('follows').select('*'),
    sb.from('profiles').select('*')
  ]);
  if (my !== loadSeq) return lastLoad;   // a newer load is in flight: its answer wins
  if (p.error || f.error || pr.error) {   // keep what's on screen instead of showing an empty site
    if (!liveRendered) $('feed').textContent = '';
    toast('Couldn’t load the latest posts. Check your connection.', 'err'); return;
  }
  await Promise.all([loadBookmarks(), loadBlocks(), loadPolls()]);
  const recent = p.data || [];
  const have = new Set(recent.map(x => String(x.id)));
  const wanted = [...extraPosts.keys(), ...recent.map(getRepostOfId), ...recent.map(getQuoteOfId), ...bookmarkIds, ...(pr.data || []).map(u => u.pinned_post_id)];
  const older = await fetchPostsByIds([...new Set(wanted.filter(Boolean).map(String))].filter(id => !have.has(id)));
  const all = recent.concat(older.data);
  const freshLikes = await fetchLikesFor(all.map(x => x.id));
  if (my !== loadSeq || !me) return lastLoad;

  postsEnd = recent.length < postWindow;
  windowFloor = postsEnd || !recent.length ? 0 : new Date(recent[recent.length - 1].created_at).getTime();
  const prevIds = new Set(posts.map(x => x.id));
  extraPosts.clear(); older.data.forEach(x => extraPosts.set(x.id, x));
  likes = freshLikes;
  follows = f.data || [];
  profilesById = {};
  profilesByHandle = {};
  (pr.data || []).forEach(u => {
    if (u.id) profilesById[u.id] = u;
    if (u.handle) profilesByHandle[u.handle.toLowerCase()] = u;
  });
  all.forEach(post => { if (!post.profiles && profilesById[post.user_id]) post.profiles = profilesById[post.user_id]; });
  posts = all.filter(x => !isHiddenUser(x.user_id) && (x.user_id === me.id || !myWords.length || !wordMuted(x.body))).sort(byNewest);
  if (!older.error) {   // a repost of something deleted, blocked or muted must not show up as the reposter's own words
    const visible = new Set(posts.map(x => String(x.id)));
    posts = posts.filter(x => !getRepostOfId(x) || visible.has(String(getRepostOfId(x))));
  }
  if (view.t === 'user' && view.u && profilesById[view.u.id]) view.u = profilesById[view.u.id];
  loadTrending(); loadNotifs();
  renderTrending(); loadAnnouncement(); updateNotifBadge(); renderWhoToFollow();
  if (liveRendered && (view.t === 'all' || view.t === 'following')) recent.forEach(x => { if (!prevIds.has(x.id) && x.user_id !== me.id && !x.parent_id) pendingNew.add(x.id); });
  render(!liveRendered);
  liveRendered = true;
  updateMore();
}
new IntersectionObserver(es => { if (es[0].isIntersecting) loadMorePosts(); }, { rootMargin: '600px' }).observe($('feedMore'));
window.addEventListener('hashchange', () => setTimeout(updateMore, 0));
function showSkeleton() {
  const f = $('feed'); if (!f || f.children.length) return;
  for (let i = 0; i < 5; i++) { const r = el('div', 'sk-post'); r.innerHTML = '<div class="sk sk-av"></div><div class="sk-body"><div class="sk sk-l1"></div><div class="sk sk-l2"></div><div class="sk sk-l3"></div></div>'; f.appendChild(r); }
}
function updateNewBar(on) {
  const bar = $('newBar'); if (!bar) return;
  let n = 0;
  if (on) {
    const fol = new Set(follows.filter(x => x.follower === me.id).map(x => x.followee));
    pendingNew.forEach(id => { const p = posts.find(x => x.id === id); if (!p) { pendingNew.delete(id); return; } if (view.t === 'following' && !fol.has(p.user_id)) return; n++; });
  }
  bar.classList.toggle('hide', n === 0);
  if (n) $('newBarBtn').textContent = n === 1 ? 'Show 1 post' : 'Show ' + n + ' posts';
}
function revealNew() { pendingNew.clear(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }

function rich(box, text, linkClass = 'tag') {
  (text || '').split(/(https?:\/\/[^\s<]*[^\s<.,;:!?)\]]|#\w+|@\w+)/g).forEach(s=>{
    if (/^https?:\/\//.test(s)) {
      const a = el('a', linkClass, s);
      a.href = s; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.onclick = e => e.stopPropagation();
      box.appendChild(a);
    } else if (/^[#@]\w+$/.test(s)) {
      const a=el('span', linkClass, s);
      a.onclick=e=>{ e.stopPropagation(); s[0]==='#' ? openTag(s) : openProfile(s.slice(1).toLowerCase()); };
      box.appendChild(a);
    } else box.appendChild(document.createTextNode(s));
  });
}

const busyLikes = new Set();
async function toggleLike(postId) {
  if (busyLikes.has(postId)) return;
  busyLikes.add(postId);
  const liked = likes.some(x => x.post_id === postId && x.user_id === me.id);
  // show it straight away; load() corrects it if the server disagrees
  likes = liked ? likes.filter(x => !(x.post_id === postId && x.user_id === me.id)) : likes.concat({ post_id: postId, user_id: me.id, created_at: new Date().toISOString() });
  render(false);
  try {
    const { error } = liked ? await sb.from('likes').delete().match({ user_id: me.id, post_id: postId }) : await sb.from('likes').insert({ user_id: me.id, post_id: postId });
    if (error) toast(error.message, 'err');
    await load();
  } finally { busyLikes.delete(postId); }
}
async function toggleFollow(id) {
  const isF = follows.some(x => x.follower === me.id && x.followee === id);
  const { error } = isF ? await sb.from('follows').delete().match({ follower: me.id, followee: id }) : await sb.from('follows').insert({ follower: me.id, followee: id });
  if (error) toast(error.message, 'err');
  await load();
}
async function deletePost(id) {
  if (!await confirmX('Delete post?', 'This can’t be undone and it will be removed from your profile, the timeline and search results.', 'Delete', true)) return false;
  const { error } = await sb.from('posts').delete().eq('id', id);
  if (error) { toast(error.message, 'err'); return false; }
  const m = getLocalMeta(); delete m[id]; localStorage.setItem(LOCAL_META_KEY, JSON.stringify(m));
  extraPosts.delete(id); posts = posts.filter(x => x.id !== id);
  render(false); load();
  return true;
}
const canEditPost = p => !getRepostOfId(p) && ((p.user_id === me.id && Date.now() - new Date(p.created_at) < (me.is_plus ? 60 : 15) * 60e3) || me.is_admin);
async function startDM(userId) {
  const res = await sb.rpc('dm_start', { other: userId });
  if (res.error) return dmErr(res.error);
  await loadDMs(); Route.hash = '#/messages/' + res.data;
}

function startReplyTo(targetPost) {
  openCompose({ replyTarget: targetPost });
}

function startQuotePost(targetPost) {
  openCompose({ quote: targetPost });
}

const busyReposts = new Set();
async function toggleRepost(targetPost) {
  if (busyReposts.has(targetPost.id)) return;
  busyReposts.add(targetPost.id);
  try {
    const existing = posts.find(p => p.user_id === me.id && getRepostOfId(p) === targetPost.id);
    if (existing) {
      const { error } = await sb.from('posts').delete().eq('id', existing.id);
      if (error) return toast(error.message, 'err');
      const m = getLocalMeta(); delete m[existing.id]; localStorage.setItem(LOCAL_META_KEY, JSON.stringify(m));
      extraPosts.delete(existing.id); posts = posts.filter(x => x.id !== existing.id);
    } else {
      if (await banGuard()) return;
      // a repost is only a pointer: the text and photo are always read from the original
      const { error } = await sb.from('posts').insert({ user_id: me.id, body: '', parent_id: null, image_url: null, repost_of_id: targetPost.id });
      if (error) return toast(error.message, 'err');
      toast('Reposted');
    }
    await load();
  } finally { busyReposts.delete(targetPost.id); }
}

function buildQuoteCard(qPost) {
  const card = el('div', 'quote-card');
  if (!qPost) {
    card.appendChild(el('div', 'quote-deleted', 'Original post unavailable'));
    return card;
  }
  card.onclick = e => {
    e.stopPropagation();
    openPostDetail(qPost.id);
  };
  const qAuthor = qPost.profiles || profilesById[qPost.user_id] || { display_name: 'Unknown', handle: 'unknown' };
  const qHdr = el('div', 'quote-header');
  const qAv = el('span', 'quote-avatar'); qAv.dataset.shape = qAuthor.avatar_shape || 'circle';
  if (qAuthor.avatar_url) {
    qAv.style.backgroundImage = `url("${qAuthor.avatar_url}")`;
  } else {
    qAv.style.background = DEFAULT_AVATAR;
  }
  qHdr.appendChild(qAv);
  qHdr.appendChild(el('strong', null, qAuthor.display_name));
  const vb = verifyBadgeEl(qAuthor);
  if (vb) qHdr.appendChild(vb);
  const aff = affiliatedEl(qAuthor);
  if (aff) qHdr.appendChild(aff);
  qHdr.appendChild(el('span', 'handle', '@' + qAuthor.handle + ' · ' + ago(qPost.created_at)));
  card.appendChild(qHdr);

  if (qPost.body) {
    const qBody = el('div', 'quote-body');
    renderBody(qBody, qPost.body, qPost.user_id);
    card.appendChild(qBody);
  }
  if (qPost.image_url) {
    const qImg = el('img', 'post-img');
    qImg.src = qPost.image_url;
    qImg.alt = qPost.image_alt || 'Image attached to post';
    card.appendChild(qImg);
  }
  return card;
}

function updateQuotePreviews() {
  const box = $('modalQuotePreview');
  box.innerHTML = '';
  if (quoteTarget) box.appendChild(buildQuoteCard(quoteTarget));
}

/* ===== Icons used by posts and menus ===== */
const XI = (d, cls = 'xi') => '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const HEART_D = '<path d="M12 20.500S3 15.300 3 8.900A4.900 4.900 0 0 1 12 6.200a4.900 4.900 0 0 1 9 2.700c0 6.400-9 11.600-9 11.600z"/>';
const BM_D = '<path d="M6 3.500h12a1 1 0 0 1 1 1V21l-7-4.500L5 21V4.500a1 1 0 0 1 1-1z"/>';
const X_ICO = {
  reply: XI('<path d="M3 11.500C3 6.800 7 3.500 12 3.500s9 3.300 9 8-4 8-9 8c-.9 0-1.800-.1-2.600-.3L4.500 21.500l1.200-4.200C4 15.800 3 13.800 3 11.500z"/>'),
  repost: XI('<path d="M4 9.500 7 6.500l3 3M7 7v8a3 3 0 0 0 3 3h3M20 14.500l-3 3-3-3M17 17V9a3 3 0 0 0-3-3h-3"/>'),
  like: XI(HEART_D), liked: XI(HEART_D, 'xi solid'), bm: XI(BM_D), bmOn: XI(BM_D, 'xi solid'),
  share: XI('<path d="M12 15V3.500M7.500 8 12 3.500 16.500 8M4 14v5a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-5"/>'),
  more: XI('<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3"/>'),
  quote: XI('<path d="M12 20h9M16.500 3.500a2.100 2.100 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  link: XI('<path d="M10 13a5 5 0 0 0 7.500.5l3-3a5 5 0 0 0-7-7l-1.700 1.700M14 11a5 5 0 0 0-7.500-.5l-3 3a5 5 0 0 0 7 7l1.700-1.700"/>'),
  mail: XI('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.500 7 8.500 6 8.500-6"/>'),
  trash: XI('<path d="M3.500 6h17M8 6V4.500A1.500 1.500 0 0 1 9.500 3h5A1.500 1.500 0 0 1 16 4.500V6M6 6l1 14.500h10L18 6M10 10v7M14 10v7"/>'),
  pin: XI('<path d="M9 3.500h6M10 3.500v6L6.500 13v2h11v-2L14 9.500v-6M12 15v6"/>'),
  follow: XI('<circle cx="9" cy="8" r="3.500"/><path d="M3 20c.4-4 2.700-5.800 6-5.800s5.600 1.800 6 5.800M19 8v6M16 11h6"/>'),
  unfollow: XI('<circle cx="9" cy="8" r="3.500"/><path d="M3 20c.4-4 2.700-5.800 6-5.800s5.600 1.800 6 5.800M16 11h6"/>'),
  mute: XI('<path d="M11 5 6.500 9H3v6h3.500L11 19zM16 9.500l5 5M21 9.500l-5 5"/>'),
  block: XI('<circle cx="12" cy="12" r="9"/><path d="m5.700 5.700 12.600 12.600"/>'),
  flag: XI('<path d="M5 21V4h11l-1 4 4 0v7H9l-1-2H5"/>'),
  stats: XI('<path d="M5 20V10M12 20V4M19 20v-6"/>'),
  user: XI('<circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4.500 3.500-6.500 8-6.500s7.500 2 8 6.500z"/>'),
  gear: XI('<circle cx="12" cy="12" r="3"/><path d="M19.400 13.500a7.700 7.700 0 0 0 0-3l2-1.500-2-3.500-2.400 1a7.600 7.600 0 0 0-2.600-1.500L14 2.500h-4L9.600 5A7.600 7.600 0 0 0 7 6.500l-2.400-1-2 3.500 2 1.500a7.700 7.700 0 0 0 0 3l-2 1.500 2 3.500 2.400-1A7.600 7.600 0 0 0 9.600 19l.4 2.500h4l.4-2.500a7.600 7.600 0 0 0 2.600-1.500l2.400 1 2-3.500z"/>'),
  blog: XI('<rect x="4" y="3.500" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  install: XI('<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>'),
  palette: XI('<path d="M12 3a9 9 0 1 0 0 18c1 0 1.600-.8 1.600-1.600 0-1.200-1-1.400-1-2.4 0-.8.7-1.500 1.500-1.500H16a5 5 0 0 0 5-5c0-4.200-4-7.500-9-7.500z"/><path d="M7.500 11h.01M10.500 7.500h.01M15 7.500h.01" stroke-width="2.6"/>'),
  out: XI('<path d="M9 4H5.500A1.500 1.500 0 0 0 4 5.500v13A1.500 1.500 0 0 0 5.500 20H9M16 16l4-4-4-4M20 12H9"/>'),
  plusSeal: XI('<path d="M12 2.800l2.300 1.900 3 .1.800 2.900 2.4 1.700-1 2.800 1 2.800-2.400 1.700-.8 2.900-3 .1-2.3 1.900-2.3-1.9-3-.1-.8-2.900-2.4-1.700 1-2.8-1-2.8 2.400-1.700.8-2.900 3-.1z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>'),
  grid: XI('<rect x="3.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="3.500" y="13.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="13.500" width="7" height="7" rx="1.500"/>')
};

// X-style confirmation card
function confirmX(title, text, ok, danger) {
  return new Promise(resolve => {
    const d = makeDlg('confirmD'), box = el('div', 'cf-box');
    const yes = el('button', 'cf-ok' + (danger ? ' danger' : ''), ok), no = el('button', 'cf-no', 'Cancel');
    yes.type = no.type = 'button';
    box.append(el('h2', null, title), el('p', null, text), yes, no); d.appendChild(box);
    let answer = false;
    yes.onclick = () => { answer = true; d.close(); }; no.onclick = () => d.close();
    d.addEventListener('close', () => resolve(answer), { once: true });
    d.showModal();
  });
}

// full-screen photo viewer
function openLightbox(src, alt) {
  const d = makeDlg('lightD'), x = el('button', 'lb-x', '✕'), im = el('img');
  x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => d.close();
  im.src = src; im.alt = alt || 'Photo';
  d.append(x, im); d.onclick = e => { if (e.target !== im) d.close(); }; d.showModal();
}

const authorOf = p => p.profiles || profilesById[p.user_id] || { display_name: 'Unknown', handle: 'unknown' };
const amFollowing = id => follows.some(x => x.follower === me.id && x.followee === id);
const fmtCount = n => n < 1000 ? String(n) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
const expandedPosts = new Set();

async function sharePostByDM(url) {
  dmPicker({ title: 'Send post', confirm: 'Send', onDone: async ids => {
    for (const id of ids) {
      const r = await sb.rpc('dm_start', { other: id }); if (r.error) throw r.error;
      const s = await sb.from('dm_messages').insert({ conversation_id: r.data, body: url, reply_to: null }); if (s.error) throw s.error;
    }
    await loadDMs(); toast('Your post was sent');
  } });
}

function openShareMenu(anchor, post) {
  const url = Route.full('#/post/' + post.id);
  const items = [['Copy link', () => copyPostLink(post.id), false, X_ICO.link], ['Send via Direct Message', () => sharePostByDM(url), false, X_ICO.mail]];
  if (navigator.share) items.push(['Share post via…', () => navigator.share({ url }).catch(() => {}), false, X_ICO.share]);
  popMenu(anchor, items);
}

function openPostMenu(anchor, p, shown, author, focused) {
  const items = [], mine = shown.user_id === me.id;
  const del = async () => { if (await deletePost(shown.id) && view.t === 'post' && view.postId === shown.id) goBack(); };
  if (mine) {
    items.push(['Delete', del, true, X_ICO.trash]);
    if (canEditPost(shown)) items.push(['Edit post', () => openPostEditor(shown), false, X_ICO.quote]);
    if (!shown.parent_id) { const pinned = String(me.pinned_post_id) === String(shown.id); items.push([pinned ? 'Unpin from profile' : 'Pin to your profile', () => pinPost(pinned ? null : shown.id), false, X_ICO.pin]); }
  } else {
    const f = amFollowing(shown.user_id);
    items.push([(f ? 'Unfollow @' : 'Follow @') + author.handle, () => toggleFollow(shown.user_id), false, f ? X_ICO.unfollow : X_ICO.follow]);
    items.push(['Mute @' + author.handle, () => setBlock(shown.user_id, 'mute'), false, X_ICO.mute], ['Block @' + author.handle, () => setBlock(shown.user_id, 'block'), false, X_ICO.block]);
  }
  items.push(['View post quotes', () => { openPostDetail(shown.id); detailSubView = 'quotes'; if (focused) render(); }, false, X_ICO.stats]);
  if (!mine) items.push(['Report post', () => openReport({ post_id: shown.id }), false, X_ICO.flag]);
  if (!mine && me.is_admin) { if (canEditPost(shown)) items.push(['Edit post (admin)', () => openPostEditor(shown), false, X_ICO.quote]); items.push(['Delete post (admin)', del, true, X_ICO.trash]); }
  popMenu(anchor, items);
}

function openRepostMenu(anchor, post, done) {
  popMenu(anchor, [
    [done ? 'Undo repost' : 'Repost', () => toggleRepost(post), false, X_ICO.repost],
    ['Quote', () => startQuotePost(post), false, X_ICO.quote]]);
}

function actionBar(shown, author, focused) {
  const nLikes = likes.filter(x => x.post_id === shown.id).length;
  const liked = likes.some(x => x.post_id === shown.id && x.user_id === me.id);
  const replies = posts.filter(x => x.parent_id === shown.id).length;
  const reposts = posts.filter(x => getRepostOfId(x) === shown.id);
  const nRep = reposts.length + posts.filter(x => getQuoteOfId(x) === shown.id).length;
  const done = reposts.some(x => x.user_id === me.id), saved = bookmarkIds.has(String(shown.id));
  const bar = el('div', focused ? 'actions detail-actions-bar' : 'actions');
  bar.onclick = e => e.stopPropagation();
  const act = (cls, icon, n, label, fn) => {
    const b = el('button', 'act ' + cls); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label + (n ? ', ' + n : ''));
    const i = el('span', 'act-i'); i.innerHTML = icon; b.appendChild(i);
    if (n !== null) b.appendChild(el('span', 'act-n', n ? fmtCount(n) : ''));
    const pk = shown.id + ' ' + cls.split(' ')[0];
    if (lastPop.k === pk && Date.now() - lastPop.t < 500) i.firstElementChild?.classList.add('pop');
    b.onclick = e => { e.stopPropagation(); lastPop = { k: pk, t: Date.now() }; fn(b); };
    return b;
  };
  bar.append(
    act('a-reply', X_ICO.reply, replies, 'Reply', () => startReplyTo({ ...shown, profiles: author })),
    act('a-repost' + (done ? ' reposted' : ''), X_ICO.repost, nRep, done ? 'Reposted' : 'Repost', b => openRepostMenu(b, shown, done)),
    act('a-like like-btn' + (liked ? ' liked' : ''), liked ? X_ICO.liked : X_ICO.like, nLikes, liked ? 'Unlike' : 'Like', () => toggleLike(shown.id)),
    act('a-bm' + (saved ? ' saved' : ''), saved ? X_ICO.bmOn : X_ICO.bm, null, saved ? 'Remove from Bookmarks' : 'Bookmark', () => toggleBookmark(shown.id)),
    act('a-share', X_ICO.share, null, 'Share', b => openShareMenu(b, shown)));
  return bar;
}

function postMedia(shown, focused) {
  const img = el('img', 'post-img');
  img.src = shown.image_url; img.alt = shown.image_alt || 'Image attached to post';
  if (!focused) img.loading = 'lazy';
  img.onclick = e => { e.stopPropagation(); openLightbox(shown.image_url, shown.image_alt); };
  const wrap = el('div', 'post-media'); wrap.appendChild(img);
  if (shown.image_alt) { const a = el('button', 'alt-tag', 'ALT'); a.type = 'button'; a.title = shown.image_alt; a.onclick = e => { e.stopPropagation(); toast(shown.image_alt); }; wrap.appendChild(a); }
  return wrap;
}

function postText(shown, focused) {
  const content = el('div', 'content');
  const long = !focused && shown.body.length > 280 && !expandedPosts.has(shown.id) && !shown.body.startsWith('```changelog');
  renderBody(content, long ? shown.body.slice(0, 280).replace(/\s+\S*$/, '') + '…' : shown.body, shown.user_id);
  if (long) { const m = el('button', 'show-more', 'Show more'); m.type = 'button'; m.onclick = e => { e.stopPropagation(); expandedPosts.add(shown.id); render(false); }; content.appendChild(m); }
  return content;
}

function postExtras(body, shown, focused) {
  if (shown.body) body.appendChild(postText(shown, focused));
  if (shown.image_url) body.appendChild(postMedia(shown, focused));
  const pollBox = buildPollEl(shown); if (pollBox) body.appendChild(pollBox);
  const qId = getQuoteOfId(shown);
  if (qId) body.appendChild(buildQuoteCard(posts.find(x => x.id === qId)));
  if (!shown.image_url && !qId && !pollBox) {   // link preview card: only for plain text posts
    const lu = lpUrl(shown.body);
    if (lu) { const slot = el('div', 'lp-slot'); body.appendChild(slot); lpObserve(slot, lu.raw, lu.key); }
  }
}

function contextLine(icon, text, onClick) {
  const c = el('div', 'post-context'); const i = el('span', 'pc-i'); i.innerHTML = icon; const t = el('span', 'pc-t', text);
  c.append(i, t); if (onClick) t.onclick = e => { e.stopPropagation(); onClick(); };
  return c;
}

function postEl(p, opts = {}) {
  const { isReply = false, isFocused = false, showReplyContext = false, hasThreadTop = false, hasThreadBottom = false, pinned = false } = opts;
  const repostOfId = getRepostOfId(p);
  const source = repostOfId ? posts.find(x => x.id === repostOfId) : null;
  const shown = source || p;
  const author = authorOf(shown);

  const card = el('article', ['post', isFocused ? 'detail-focus' : '', hasThreadBottom ? 'line-below' : '', hasThreadTop ? 'line-above' : ''].filter(Boolean).join(' '));
  if (!isFocused) card.onclick = () => { if (!String(getSelection())) openPostDetail(shown.id); };

  if (pinned) card.appendChild(contextLine(X_ICO.pin, 'Pinned'));
  if (source) {
    const rp = authorOf(p);
    card.appendChild(contextLine(X_ICO.repost, (p.user_id === me.id ? 'You' : rp.display_name) + ' reposted', () => openProfile(rp.handle)));
  }

  const more = el('button', 'more-btn'); more.type = 'button'; more.title = 'More'; more.setAttribute('aria-label', 'More'); more.innerHTML = X_ICO.more;
  more.onclick = e => { e.stopPropagation(); openPostMenu(more, p, shown, author, isFocused); };

  let replyCtx = null;
  if ((isReply || showReplyContext) && shown.parent_id) {
    const parent = posts.find(x => x.id === shown.parent_id);
    const h = parent && authorOf(parent).handle;
    if (h) {
      replyCtx = el('div', 'reply-target-label', 'Replying to ');
      const s = el('span', 'reply-handle', '@' + h); s.onclick = e => { e.stopPropagation(); openProfile(h); }; replyCtx.appendChild(s);
    }
  }

  if (isFocused) {
    const top = el('div', 'focus-head');
    const avCol = el('div', 'post-av-col'); avCol.appendChild(avatar(author));
    const names = el('div', 'focus-names');
    const line = nameLine(author); line.classList.add('stacked'); names.appendChild(line);
    top.append(avCol, names);
    if (shown.user_id !== me.id && !amFollowing(shown.user_id)) top.appendChild(followBtn(author));
    top.appendChild(more);
    card.appendChild(top);
    const body = el('div', 'post-body');
    if (replyCtx) body.appendChild(replyCtx);
    postExtras(body, shown, true);
    body.appendChild(el('div', 'detail-meta-line', formatFullTime(shown.created_at) + (shown.edited_at ? ' · Edited' : '')));
    const nLikes = likes.filter(x => x.post_id === shown.id).length;
    const nRe = posts.filter(x => getRepostOfId(x) === shown.id).length;
    const nQ = posts.filter(x => getQuoteOfId(x) === shown.id).length;
    if (nLikes || nRe || nQ) {
      const st = el('div', 'detail-stats-bar');
      const stat = (n, one, many, fn) => { if (!n) return; const s = el('button'); s.type = 'button'; s.append(el('strong', null, fmtCount(n)), document.createTextNode(' ' + (n === 1 ? one : many))); if (fn) s.onclick = fn; st.appendChild(s); };
      stat(nRe, 'Repost', 'Reposts', () => openPeople('Reposted by', posts.filter(x => getRepostOfId(x) === shown.id).map(x => x.user_id)));
      stat(nQ, 'Quote', 'Quotes', () => { detailSubView = 'quotes'; render(); });
      stat(nLikes, 'Like', 'Likes', () => openPeople('Liked by', likes.filter(x => x.post_id === shown.id).map(x => x.user_id)));
      body.appendChild(st);
    }
    body.appendChild(actionBar(shown, author, true));
    card.appendChild(body);
    return card;
  }

  const row = el('div', 'post-row');
  const avCol = el('div', 'post-av-col'); avCol.appendChild(avatar(author)); row.appendChild(avCol);
  const body = el('div', 'post-body');
  const header = nameLine(author);
  const time = el('a', 'time', ago(shown.created_at)); time.href = '#/post/' + shown.id; time.title = formatFullTime(shown.created_at); time.onclick = e => e.stopPropagation();
  header.append(el('span', 'dot', '·'), time, more);
  body.appendChild(header);
  if (replyCtx) body.appendChild(replyCtx);
  postExtras(body, shown, false);
  body.appendChild(actionBar(shown, author, false));
  row.appendChild(body); card.appendChild(row);
  return card;
}

function renderSuspendedFeedNotice(review) {
  const box = el('div', 'profile-suspended-box');
  if (review) {
    box.appendChild(el('div', 'profile-suspended-title', 'Under review'));
    box.appendChild(el('div', 'profile-suspended-sub', 'This account is temporarily deactivated while Drafts reviews its activity.'));
    return box;
  }
  box.appendChild(el('div', 'profile-suspended-title', 'Account suspended'));

  const sub = el('div', 'profile-suspended-sub');
  sub.append(
    document.createTextNode('Drafts suspends accounts which violate the '),
    el('span', 'accent-link', 'Drafts Rules')
  );
  box.appendChild(sub);
  return box;
}

function getAncestorChain(postObj) {
  const chain = [];
  const seen = new Set([postObj.id]);
  let currId = postObj.parent_id;
  while (currId && !seen.has(currId)) {
    seen.add(currId);
    const parent = posts.find(x => x.id === currId);
    if (!parent) break;
    chain.unshift(parent);
    currId = parent.parent_id;
  }
  return chain;
}

function notFoundBox(title, sub) {
  const nf = el('div', 'empty nf-box');
  nf.append(el('div', 'nf-title', title), el('div', 'nf-sub', sub));
  const hb = el('button', 'tk-btn', 'Back to home'); hb.type = 'button'; hb.style.marginTop = '16px'; hb.onclick = goHome;
  nf.appendChild(hb);
  return nf;
}

function renderPostDetail(feed) {
  pageHead('Post');

  ensureThread(view.postId);
  const rawTarget = posts.find(p => p.id === view.postId);
  if (!rawTarget) {
    feed.appendChild(threadPending.has(view.postId) ? el('div', 'empty', 'Loading…') : notFoundBox('This post doesn’t exist', 'It may have been deleted, or you can’t see it.'));
    return;
  }

  const repostOfId = getRepostOfId(rawTarget);
  const target = (repostOfId && posts.find(x => x.id === repostOfId)) || rawTarget;

  // Render original / ancestor post(s) above the clicked reply with a connecting thread line
  const ancestors = getAncestorChain(target);
  ancestors.forEach((anc, idx) => {
    const isLastAncestor = idx === ancestors.length - 1;
    feed.appendChild(postEl(anc, {
      isReply: !!anc.parent_id,
      showReplyContext: !!anc.parent_id,
      hasThreadTop: idx > 0,
      hasThreadBottom: true
    }));
    if (isLastAncestor) {
      // ensure smooth connection into focused post below
    }
  });

  feed.appendChild(postEl(target, {
    isFocused: true,
    hasThreadTop: ancestors.length > 0
  }));

  if (detailSubView === 'quotes') {
    const bar = el('div', 'detail-subbar'), back = el('button', 'quotes-link', 'Back to replies'); back.type = 'button';
    back.onclick = () => { detailSubView = 'replies'; render(); };
    bar.append(el('b', null, 'Quotes'), back); feed.appendChild(bar);
    const quotes = posts
      .filter(p => getQuoteOfId(p) === target.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    if (!quotes.length) {
      feed.appendChild(el('div', 'empty', 'No quote posts yet.'));
    } else {
      quotes.forEach(q => feed.appendChild(postEl(q)));
    }
    return;
  }

  const quickBar = el('div', 'quick-reply-bar');
  const qAv = avatar(me);
  qAv.onclick = null;
  const qInput = el('input');
  qInput.placeholder = 'Post your reply';
  qInput.maxLength = maxLen(me);
  const qBtn = el('button', 'quick-reply-btn btn-post', 'Reply');
  qBtn.disabled = true;
  if (quickDraft.id !== target.id) quickDraft = { id: target.id, text: '', file: null, focus: false };
  let qUrl = '';
  const qFileIn = el('input'); qFileIn.type = 'file'; qFileIn.accept = 'image/*'; qFileIn.hidden = true;
  const qMedia = el('label', 'quick-media'); qMedia.title = 'Add photo';
  qMedia.innerHTML = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
  qMedia.appendChild(qFileIn);
  const qPrev = el('div', 'quick-preview hide');
  const refresh = () => { const ok = !!qInput.value.trim() || !!quickDraft.file; qBtn.disabled = !ok; qBtn.classList.toggle('ready', ok); };
  const showPrev = () => {
    qPrev.textContent = '';
    if (!quickDraft.file) { qPrev.classList.add('hide'); return; }
    if (qUrl) URL.revokeObjectURL(qUrl);
    qUrl = URL.createObjectURL(quickDraft.file);
    const im = el('img'); im.src = qUrl; im.alt = 'Selected photo';
    const x = el('button', 'quick-prev-x', '✕'); x.type = 'button'; x.title = 'Remove photo';
    x.onclick = () => { quickDraft.file = null; showPrev(); refresh(); };
    qPrev.append(im, x); qPrev.classList.remove('hide');
  };
  qInput.value = quickDraft.text; showPrev(); refresh();
  qInput.oninput = () => { quickDraft.text = qInput.value; refresh(); };
  qInput.onfocus = () => { quickDraft.focus = true; };
  qInput.onblur = () => { if (document.body.contains(qInput)) quickDraft.focus = false; };
  if (quickDraft.focus) setTimeout(() => { qInput.focus(); qInput.setSelectionRange(qInput.value.length, qInput.value.length); }, 0);
  qFileIn.onchange = () => {
    const f = qFileIn.files[0]; qFileIn.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { alert('Pick an image file'); return; }
    quickDraft.file = f; showPrev(); refresh();
  };
  qBtn.onclick = async () => {
    if (!qInput.value.trim() && !quickDraft.file) return;
    qBtn.disabled = true; qBtn.textContent = quickDraft.file ? 'Uploading…' : 'Reply';
    if (await banGuard()) return;
    let img = null;
    if (quickDraft.file) { img = await upl(quickDraft.file); if (!img) { qBtn.textContent = 'Reply'; refresh(); return; } }
    const { error } = await sb.from('posts').insert({
      user_id: me.id,
      body: qInput.value.trim(),
      parent_id: target.id,
      image_url: img
    });
    qBtn.textContent = 'Reply';
    if (error) { alert(error.message); refresh(); return; }
    quickDraft = { id: target.id, text: '', file: null, focus: false };
    qInput.value = ''; showPrev(); qBtn.classList.remove('ready'); qBtn.disabled = true;
    load();
  };
  qInput.onkeydown = e => { if (e.key === 'Enter' && !qBtn.disabled) qBtn.click(); };
  quickBar.append(qAv, qInput, qMedia, qBtn, qPrev);
  feed.appendChild(quickBar);

  const directReplies = posts
    .filter(p => p.parent_id === target.id)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  // a reply that has its own replies shows the first of them underneath, joined by a thread line
  directReplies.forEach(r => feed.appendChild(feedItem(r, true)));
  // open on the post you clicked, not on the top of its thread
  if (ancestors.length && detailKey !== view.postId) { detailKey = view.postId; requestAnimationFrame(() => { const f = feed.querySelector('.detail-focus'); if (f) window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 53); }); }
}

let quickDraft = { id: null, text: '', file: null, focus: false };
let liveRendered = false;
let shownPage = '', shownAt = 0;
let lastPop = { k: '', t: 0 };   // the action icon just pressed, so the redraw can pop it
let searchTab = 'top', detailKey = '';
const searched = new Set();

function emptyBox(title, sub) {
  const d = el('div', 'empty');
  d.append(el('b', null, title)); if (sub) d.append(el('span', null, sub));
  return d;
}

// topbar with a back arrow, a title and an optional second line
function pageHead(title, sub, back = true) {
  const bar = $('topbar'); bar.textContent = '';
  if (back) { const b = el('button', 'back'); b.type = 'button'; b.title = 'Back'; b.innerHTML = ICONS.arrowLeft; b.onclick = goBack; bar.appendChild(b); }
  else { const a = el('button', 'top-av'); a.type = 'button'; a.title = 'Menu'; const av = avatar(me); av.onclick = null; a.appendChild(av); a.onclick = openDrawer; bar.appendChild(a); }
  const t = el('div', 'top-t'); t.appendChild(el('h1', null, title)); if (sub) t.appendChild(el('small', null, sub)); bar.appendChild(t);
  if (!back && title === 'Home') { const l = el('span', 'top-logo'); l.innerHTML = DRAFTS_LOGO; bar.appendChild(l); }
}

function addTabs(list, current, pick) {
  const tabs = $('tabs');
  list.forEach(([k, l]) => { const b = el('button', current === k ? 'active' : ''); b.type = 'button'; b.appendChild(el('span', null, l)); b.onclick = () => pick(k); tabs.appendChild(b); });
}

// the search field sits in the right column, and moves to the top of Explore and search results
function placeSearch() {
  const box = $('searchBox'), bar = $('topbar');
  if (view.t === 'explore' || view.t === 'search') {
    if (box.parentNode !== bar) bar.appendChild(box);
  } else {
    const right = document.querySelector('.right');
    if (box.parentNode !== right) right.prepend(box);
  }
}

function feedItem(p, isHome) {
  const targetId = getRepostOfId(p) || p.id;
  const replies = isHome ? posts.filter(x => x.parent_id === targetId).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) : [];
  if (!replies.length) return postEl(p);
  const group = el('div', 'thread-group');
  group.appendChild(postEl(p, { hasThreadBottom: true }));
  group.appendChild(postEl(replies[0], { isReply: true, hasThreadTop: true }));
  if (replies.length > 1) {
    const more = el('button', 'more-replies-btn', 'Show ' + (replies.length - 1) + ' more ' + (replies.length === 2 ? 'reply' : 'replies'));
    more.onclick = e => { e.stopPropagation(); openPostDetail(targetId); };
    group.appendChild(more);
  }
  return group;
}

function renderHome(feed) {
  const fol = new Set(follows.filter(x => x.follower === me.id).map(x => x.followee)); fol.add(me.id);
  let top = posts.filter(p => !p.parent_id && new Date(p.created_at).getTime() >= windowFloor && !pendingNew.has(p.id));
  if (view.t === 'following') top = top.filter(p => fol.has(p.user_id));
  if (!top.length) {
    feed.appendChild(view.t === 'following' ? emptyBox('Welcome to Drafts!', 'When you follow people, their posts show up here.') : emptyBox('Welcome to Drafts!', 'No posts yet. Say something.'));
    return;
  }
  top.forEach(p => feed.appendChild(feedItem(p, true)));
}

function trendRowsNow() {
  if (trendRows) return trendRows;
  const c = {}, cut = Date.now() - 7 * 864e5;
  posts.forEach(p => { if (new Date(p.created_at) < cut) return; new Set((p.body || '').match(/#\w+/g) || []).forEach(t => { t = t.toLowerCase(); c[t] = (c[t] || 0) + 1; }); });
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([tag, n]) => ({ tag, n }));
}
function trendItem(t, i) {
  const r = el('button', 'trend-item'); r.type = 'button';
  r.append(el('small', null, (i + 1) + ' · Trending on Drafts'), el('b', null, t.tag), el('small', null, t.n + (t.n === 1 ? ' post' : ' posts')));
  r.onclick = () => openSearch(t.tag);
  return r;
}

function suggestedPeople(limit) {
  const fol = new Set(follows.filter(x => x.follower === me.id).map(x => x.followee)), cnt = id => follows.filter(x => x.followee === id).length;
  return Object.values(profilesById).filter(u => u.id !== me.id && !fol.has(u.id) && visibleUser(u)).sort((a, b) => cnt(b.id) - cnt(a.id)).slice(0, limit);
}

function renderExplore(feed) {
  const trends = trendRowsNow(), who = suggestedPeople(5);
  if (trends.length) { feed.appendChild(el('h2', 'sec-h', 'Trends for you')); trends.forEach((t, i) => feed.appendChild(trendItem(t, i))); }
  if (who.length) { const w = el('div', 'who-sec'); w.appendChild(el('h2', 'sec-h', 'Who to follow')); who.forEach(u => w.appendChild(personRow(u, true))); feed.appendChild(w); }
  const recent = posts.filter(p => !p.parent_id && !getRepostOfId(p) && p.user_id !== me.id).slice(0, 10);
  if (recent.length) { feed.appendChild(el('h2', 'sec-h', 'Latest posts')); recent.forEach(p => feed.appendChild(postEl(p))); }
  if (!trends.length && !who.length && !recent.length) feed.appendChild(emptyBox('Nothing to explore yet'));
}

async function searchServer(q) {
  if (searched.has(q)) return; searched.add(q);
  const like = '%' + q.replace(/^@/, '').replace(/[\\%_]/g, '\\$&') + '%';
  try {
    const { data } = await sb.from('posts').select(POST_SEL).ilike('body', like).order('created_at', { ascending: false }).limit(60);
    const fresh = (data || []).filter(x => !posts.some(p => p.id === x.id) && !isHiddenUser(x.user_id) && !x.repost_of_id && (x.user_id === me.id || !myWords.length || !wordMuted(x.body)));
    if (!fresh.length) return;
    fresh.forEach(x => { if (!x.profiles) x.profiles = profilesById[x.user_id]; extraPosts.set(x.id, x); posts.push(x); });
    posts.sort(byNewest);
    (await fetchLikesFor(fresh.map(x => x.id))).forEach(l => likes.push(l));
    if (view.t === 'search' && view.q.toLowerCase() === q) render(false);
  } catch (e) { searched.delete(q); }
}

function renderSearch(feed) {
  const q = view.q.toLowerCase(), bare = q.replace(/^@/, '');
  if (!q) return;
  searchServer(q);
  const people = Object.values(profilesById).filter(u => visibleUser(u) && ((u.handle || '') + ' ' + (u.display_name || '')).toLowerCase().includes(bare));
  const re = /^#\w+$/.test(q) ? new RegExp(q + '(?!\\w)', 'i') : null;
  let found = posts.filter(p => !getRepostOfId(p) && (re ? re.test(p.body || '') : (p.body || '').toLowerCase().includes(q) || (authorOf(p).handle || '').toLowerCase() === bare));
  if (searchTab === 'people') {
    if (!people.length) feed.appendChild(emptyBox('No results for “' + view.q + '”', 'Try searching for something else.'));
    else people.forEach(u => feed.appendChild(personRow(u, true)));
    return;
  }
  if (searchTab === 'media') found = found.filter(p => p.image_url);
  if (searchTab === 'top') {
    const score = p => likes.filter(l => l.post_id === p.id).length + 2 * posts.filter(x => getRepostOfId(x) === p.id).length;
    found = found.map(p => [score(p), p]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    if (people.length) { feed.appendChild(el('h2', 'sec-h', 'People')); people.slice(0, 3).forEach(u => feed.appendChild(personRow(u, true))); }
  }
  if (!found.length && !(searchTab === 'top' && people.length)) { feed.appendChild(emptyBox('No results for “' + view.q + '”', 'Try searching for something else.')); return; }
  found.forEach(p => feed.appendChild(postEl(p, { showReplyContext: true })));
}

function profileMoreMenu(anchor, u) {
  const url = Route.full('#/profile/' + u.handle);
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Copied to clipboard'), () => toast('Could not copy the link', 'err'));
  const items = [['Copy link to profile', copy, false, X_ICO.link]];
  if (u.id !== me.id) items.push(
    myMutes.has(u.id) ? ['Unmute @' + u.handle, () => clearBlock(u.id), false, X_ICO.mute] : ['Mute @' + u.handle, () => setBlock(u.id, 'mute'), false, X_ICO.mute],
    myBlocks.has(u.id) ? ['Unblock @' + u.handle, () => clearBlock(u.id), false, X_ICO.block] : ['Block @' + u.handle, () => setBlock(u.id, 'block'), false, X_ICO.block],
    ['Report @' + u.handle, () => openReport({ profile_id: u.id }), false, X_ICO.flag]);
  popMenu(anchor, items);
}

function renderProfile(feed, head) {
  const u = view.u;
  const uReview = !!u.under_review && !isCurrentlyBanned(u);
  const uBanned = isCurrentlyBanned(u) || uReview;
  const banner = el('div', 'profile-banner');
  if (u.banner_url) { banner.style.backgroundImage = `url("${u.banner_url}")`; banner.onclick = () => openLightbox(u.banner_url, 'Banner'); banner.classList.add('zoom'); }
  head.appendChild(banner);
  const header = el('div', 'profile-header');
  const avWrap = el('div', 'profile-avatar-wrap');
  const av = el('div', 'profile-avatar');
  avatar(u, av, true);
  if (u.avatar_url) { av.classList.add('zoom'); av.onclick = () => openLightbox(u.avatar_url, u.display_name); }
  avWrap.appendChild(av);
  const actions = el('div', 'profile-actions');
  if (u.id === me.id) {
    const editBtn = el('button', 'btn-outline', 'Edit profile'); editBtn.onclick = openEdit;
    actions.appendChild(editBtn);
  } else {
    const more = el('button', 'btn-round'); more.type = 'button'; more.title = 'More'; more.innerHTML = X_ICO.more;
    more.onclick = e => { e.stopPropagation(); profileMoreMenu(more, u); };
    actions.appendChild(more);
    if (!uBanned && !isHiddenUser(u.id)) {
      const msg = el('button', 'btn-round'); msg.type = 'button'; msg.title = 'Message'; msg.innerHTML = X_ICO.mail;
      msg.onclick = async () => { msg.disabled = true; await startDM(u.id); msg.disabled = false; };
      actions.appendChild(msg);
    }
    actions.appendChild(followBtn(u));
  }
  avWrap.appendChild(actions);
  header.appendChild(avWrap);

  const nameRow = el('div', 'profile-name');
  nameRow.appendChild(el('span', null, u.display_name));
  const vb = verifyBadgeEl(u); if (vb) nameRow.appendChild(vb);
  const aff = affiliatedEl(u); if (aff) nameRow.appendChild(aff);
  if (u.badge) nameRow.appendChild(el('span', 'badge', u.badge));
  header.appendChild(nameRow);
  const handleRow = el('div', 'profile-handle', '@' + u.handle);
  if (u.id !== me.id && follows.some(x => x.follower === u.id && x.followee === me.id)) handleRow.appendChild(el('span', 'follows-you', 'Follows you'));
  header.appendChild(handleRow);
  if (u.bio) { const bio = el('div', 'profile-bio'); rich(bio, u.bio, 'bio-link'); header.appendChild(bio); }
  const meta = el('div', 'profile-meta');
  const joined = new Date(u.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const item = (icon, node) => { const s = el('span', 'pm'); s.innerHTML = icon; s.appendChild(node); meta.appendChild(s); };
  if (u.location) item(EP_ICO.pin, el('span', null, u.location));
  const wu = webUrl(u.website);
  if (wu) { const a = el('a', 'bio-link', webShow(wu)); a.href = wu; a.target = '_blank'; a.rel = 'noopener nofollow'; item(EP_ICO.link, a); }
  item(ICONS.calendar, el('span', null, 'Joined ' + joined));
  header.appendChild(meta);

  const stats = el('div', 'profile-stats');
  const stat = (n, label, mode) => { const b = el('button', 'stat-link'); b.type = 'button'; b.append(el('strong', null, fmtCount(n)), document.createTextNode(' ' + label)); b.onclick = () => { Route.hash = '#/profile/' + u.handle + '/' + mode; }; stats.appendChild(b); };
  stat(follows.filter(x => x.follower === u.id).length, 'Following', 'following');
  const nf = follows.filter(x => x.followee === u.id).length;
  stat(nf, nf === 1 ? 'Follower' : 'Followers', 'followers');
  header.appendChild(stats);

  if (u.id !== me.id) {
    const mine = new Set(follows.filter(x => x.follower === me.id).map(x => x.followee));
    const mu = follows.filter(x => x.followee === u.id && mine.has(x.follower) && profilesById[x.follower] && visibleUser(profilesById[x.follower])).map(x => profilesById[x.follower]);
    if (mu.length) {
      const row = el('div', 'profile-mutual'), avs = el('span', 'mutual-avs');
      mu.slice(0, 3).forEach(x => avs.appendChild(avatar(x)));
      const rest = mu.length - 2;
      row.append(avs, el('span', null, 'Followed by ' + mu.slice(0, 2).map(x => x.display_name).join(rest > 0 ? ', ' : ' and ') + (rest > 0 ? ', and ' + rest + ' other' + (rest > 1 ? 's' : '') + ' you follow' : '')));
      header.appendChild(row);
    }
  }
  head.appendChild(header);

  const tabList = [['posts', 'Posts'], ['replies', 'Replies'], ['media', 'Media'], ...(u.id === me.id ? [['likes', 'Likes']] : [])];
  if (!tabList.some(t => t[0] === profileTab)) profileTab = 'posts';
  addTabs(tabList, profileTab, k => { profileTab = k; render(); });

  const total = posts.filter(p => p.user_id === u.id).length;
  pageHead(u.display_name, uBanned ? (uReview ? 'Under review' : 'Suspended') : total + (total === 1 ? ' post' : ' posts'));

  if (uBanned) { feed.appendChild(renderSuspendedFeedNotice(uReview)); return; }
  if (myBlocks.has(u.id) || blockedMe.has(u.id)) { feed.appendChild(myBlocks.has(u.id) ? emptyBox('@' + u.handle + ' is blocked', 'You can unblock them from the ⋯ menu.') : emptyBox('You’re blocked', 'You can’t see @' + u.handle + '’s posts.')); return; }
  if (myMutes.has(u.id)) { feed.appendChild(emptyBox('@' + u.handle + ' is muted', 'You can unmute them from the ⋯ menu.')); return; }

  const who = u.id === me.id ? 'You haven’t' : '@' + u.handle + ' hasn’t';
  let list = [], pin = null;
  if (profileTab === 'posts') {
    list = posts.filter(p => p.user_id === u.id && !p.parent_id);
    pin = u.pinned_post_id ? list.find(p => String(p.id) === String(u.pinned_post_id)) : null;
    if (pin) list = [pin, ...list.filter(p => p !== pin)];
  } else if (profileTab === 'replies') list = posts.filter(p => p.user_id === u.id && !!p.parent_id);
  else if (profileTab === 'media') list = posts.filter(p => p.user_id === u.id && p.image_url && !getRepostOfId(p));
  else list = likes.filter(l => l.user_id === u.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(l => posts.find(p => String(p.id) === String(l.post_id))).filter(Boolean);

  if (!list.length) {
    feed.appendChild(emptyBox(who + ({ posts: ' posted', replies: ' replied', media: ' posted any media', likes: ' liked any posts' })[profileTab] + ' yet'));
    return;
  }
  if (profileTab === 'media') {
    const grid = el('div', 'media-grid');
    list.forEach(p => { const b = el('button'); b.type = 'button'; b.title = p.image_alt || 'Open post'; const i = el('img'); i.src = p.image_url; i.alt = p.image_alt || ''; i.loading = 'lazy'; b.appendChild(i); b.onclick = () => openPostDetail(p.id); grid.appendChild(b); });
    feed.appendChild(grid); return;
  }
  list.forEach(p => feed.appendChild(postEl(p, { pinned: p === pin, isReply: profileTab === 'replies', showReplyContext: profileTab !== 'posts' })));
}

function renderFollows(feed) {
  const u = view.u, mode = view.mode;
  pageHead(u.display_name, '@' + u.handle);
  addTabs([['followers', 'Followers'], ['following', 'Following']], mode, k => { Route.hash = '#/profile/' + u.handle + '/' + k; });
  const ids = mode === 'following' ? follows.filter(x => x.follower === u.id).map(x => x.followee) : follows.filter(x => x.followee === u.id).map(x => x.follower);
  const people = ids.map(i => profilesById[i]).filter(x => x && visibleUser(x));
  if (!people.length) { feed.appendChild(mode === 'following' ? emptyBox('Not following anyone', 'Accounts they follow will be listed here.') : emptyBox('Looking for followers?', 'When someone follows this account, they’ll show up here.')); return; }
  people.forEach(x => feed.appendChild(personRow(x, true)));
}

function openPeople(title, ids) {
  const box = el('div', 'people-list');
  [...new Set(ids)].map(i => profilesById[i]).filter(x => x && visibleUser(x)).forEach(u => box.appendChild(personRow(u, true)));
  const close = mkModal(title, box, []);
  box.addEventListener('click', e => { if (e.target.closest('.pp') && !e.target.closest('button')) close(); });
}

function render(animate = true) {
  // Messages keeps its two-pane chrome. Background refreshes only redraw the conversation list.
  // Switching chats reuses the list pane so the composer draft and list scroll stay put.
  if (view.t === 'dm' && dm.split && dm.split.isConnected) {
    document.body.classList.toggle('on-dm', true);
    document.body.classList.toggle('dm-chat', !!view.cid);
    $('inlineComposer').classList.add('hide');
    if (dm.shown === (view.cid || '')) { dmRefresh(); dmHead(); return; }
    dmSwitchPane();
    return;
  }
  const feed = $('feed'), tabs = $('tabs'), head = $('head'), topbar = $('topbar');
  const isHome = view.t === 'all' || view.t === 'following';
  const page = [view.t, view.u?.id, view.postId, view.q, view.t === 'user' ? profileTab : '', view.t === 'post' ? detailSubView : '', view.t === 'search' ? searchTab : '', view.t === 'notifs' ? notifTab : ''].join('|');
  // only a real page change animates; 80ms covers the click + hashchange double render
  const wasHome = /^(all|following)\|/.test(shownPage || '');
  if (animate) {
    if (page !== shownPage) {
      shownPage = page; shownAt = Date.now();
      document.body.classList.toggle('intro-head', !wasHome);
    } else if (Date.now() - shownAt > 80) animate = false;
  }
  if (!animate) document.body.classList.remove('intro-head');
  feed.classList.remove('stagger');
  if (animate) { void feed.offsetWidth; feed.classList.add('stagger'); }
  document.body.dataset.view = view.t;
  if (view.t !== 'search' && document.activeElement !== $('searchInput')) $('searchInput').value = '';
  document.body.classList.toggle('on-dm', view.t === 'dm'); document.body.classList.toggle('dm-chat', view.t === 'dm' && !!view.cid);
  // the search box may be inside the topbar: keep it (and its focus) while the rest is rebuilt
  const typing = document.activeElement === $('searchInput');
  if (view.t !== 'explore' && view.t !== 'search') placeSearch();
  tabs.textContent = ''; head.textContent = '';
  updateNewBar(isHome);
  $('inlineComposer').classList.toggle('hide', !isHome);

  if (view.t === 'notifs') { renderNotifs(feed, tabs, topbar); return; }
  if (view.t === 'dm') { topbar.textContent = ''; renderDM(feed, tabs, topbar); return; }
  feed.textContent = '';

  if (isHome) {
    pageHead('Home', '', false);
    addTabs([['all', 'For you'], ['following', 'Following']], view.t, k => {
      if (view.t === k) { revealNew(); return; }
      localStorage.setItem('drafts_home_tab', k); pendingNew.clear(); view = { t: k }; Route.hash = k === 'all' ? '' : '#/following'; render();
    });
    renderHome(feed);
  } else if (view.t === 'explore' || view.t === 'search') {
    const box = $('searchBox');
    [...topbar.children].forEach(c => { if (c !== box) c.remove(); });
    if (view.t === 'search') { const b = el('button', 'back'); b.type = 'button'; b.title = 'Back'; b.innerHTML = ICONS.arrowLeft; b.onclick = goBack; topbar.prepend(b); }
    placeSearch();
    if (typing) $('searchInput').focus();
    if (view.t === 'search') {
      if (document.activeElement !== $('searchInput')) $('searchInput').value = view.q;
      addTabs([['top', 'Top'], ['latest', 'Latest'], ['people', 'People'], ['media', 'Media']], searchTab, k => { searchTab = k; render(); });
      renderSearch(feed);
    } else renderExplore(feed);
  } else if (view.t === 'bookmarks') {
    pageHead('Bookmarks', '@' + me.handle);
    const saved = posts.filter(p => bookmarkIds.has(String(p.id)));
    if (!saved.length) feed.appendChild(emptyBox('Save posts for later', 'Bookmark posts to easily find them again.'));
    else saved.forEach(p => feed.appendChild(postEl(p, { showReplyContext: true })));
  } else if (view.t === 'missing') {
    pageHead('Profile');
    feed.appendChild(notFoundBox('This account doesn’t exist', 'Try searching for another.'));
  } else if (view.t === 'post') {
    renderPostDetail(feed);
  } else if (view.t === 'user') {
    renderProfile(feed, head);
  } else if (view.t === 'follows') {
    renderFollows(feed);
  }
}

(function () {
  const inp = $('searchInput'), box = $('sugg');
  function draw() {
    const raw = inp.value.trim(), q = raw.toLowerCase().replace(/^[#@]/, '');
    box.textContent = '';
    if (document.activeElement !== inp) { box.classList.add('hide'); return; }
    if (!q) { box.appendChild(el('div', 'sugg-empty', 'Try searching for people or posts')); box.classList.remove('hide'); return; }
    const row = (icon, title, sub, fn) => { const r = el('div', 'sugg-row'); r.setAttribute('role', 'option'); const t = el('div'); t.appendChild(el('b', null, title)); if (sub) t.appendChild(el('small', null, sub)); r.append(icon, t); r.onmousedown = e => { e.preventDefault(); inp.blur(); fn(); }; box.appendChild(r); };
    const lens = () => { const i = el('div', 'sugg-tag'); i.innerHTML = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4.500 4.500"/></svg>'; return i; };
    row(lens(), 'Search for “' + raw + '”', '', () => openSearch(raw));
    const tags = new Map();
    posts.forEach(p => ((p.body || '').match(/#\w+/g) || []).forEach(t => { const k = t.toLowerCase(); if (k.includes(q)) tags.set(k, (tags.get(k) || 0) + 1); }));
    [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([t, n]) => row(el('div', 'sugg-tag', '#'), t, n + (n === 1 ? ' post' : ' posts'), () => openSearch(t)));
    Object.values(profilesById).filter(u => visibleUser(u) && ((u.handle || '').toLowerCase().includes(q) || (u.display_name || '').toLowerCase().includes(q))).slice(0, 5)
      .forEach(u => { const a = avatar(u); a.onclick = null; row(a, u.display_name || u.handle, '@' + u.handle, () => { inp.value = ''; openProfile(u.handle); }); });
    box.classList.remove('hide');
  }
  inp.addEventListener('input', draw); inp.addEventListener('focus', draw);
  inp.addEventListener('blur', () => setTimeout(() => box.classList.add('hide'), 120));
  inp.addEventListener('keydown', e => {
    if (e.key === 'Escape') { box.classList.add('hide'); inp.blur(); }
    if (e.key === 'Enter' && inp.value.trim()) { const v = inp.value.trim(); inp.blur(); openSearch(v); }
  });
})();

/* accessibility: labels for icon-only buttons, tooltips on the nav, keyboard-openable posts, Esc closes menus */
(function () {
  document.querySelectorAll('.nav button').forEach(b => { const t = (b.querySelector('span') || {}).textContent; if (t) { b.title = t; b.setAttribute('aria-label', t); } });
  let raf = 0;
  function pass() {
    raf = 0;
    document.querySelectorAll('button:not([aria-label]), a:not([aria-label])').forEach(b => { const t = b.getAttribute('title'); if (t && !b.textContent.trim()) b.setAttribute('aria-label', t); });
    document.querySelectorAll('.post:not(.detail-focus):not([tabindex])').forEach(p => p.setAttribute('tabindex', '0'));
  }
  new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(pass); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.mn-pop').forEach(n => n.remove());
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('post')) e.target.click();
  });
  pass();
})();

// remember where each page was scrolled, so Back returns you to the same spot
const navStack = [], scrollMem = new Map();
let curHash = Route.hash;
addEventListener('scroll', () => { if (Route.hash === curHash) scrollMem.set(curHash, scrollY); }, { passive: true });
function trackRoute() {
  const h = Route.hash;
  if (navStack.length > 1 && navStack[navStack.length - 2] === h) { navStack.pop(); curHash = h; return scrollMem.get(h) || 0; }
  if (navStack[navStack.length - 1] === h) { curHash = h; return null; }
  navStack.push(h); curHash = h; return 0;
}
function goBack() { if (navStack.length > 1) history.back(); else goHome(); }

function goHome() {
  const tt = localStorage.getItem('drafts_home_tab') === 'following' ? 'following' : 'all';
  const again = view.t === 'all' || view.t === 'following';
  pendingNew.clear();
  view = { t: tt };
  setNav('navHome');
  Route.hash = tt === 'following' ? '#/following' : '';
  render();
  if (again) { window.scrollTo({ top: 0, behavior: 'smooth' }); load(); }
}
function openMyProfile() { openProfile(me.handle); }
function setNav(id) { document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.id === id)); }
function go(h) { if (Route.hash === h) handleRoute(); else Route.hash = h; }
function openTag(tag) { go('#/tag/' + encodeURIComponent(tag.replace(/^#/, ''))); }
function openSearch(q) { q = q.trim(); if (!q) return; searchTab = 'top'; searched.delete(q.toLowerCase()); go('#/search/' + encodeURIComponent(q)); }
function openExplore() {
  if (view.t === 'explore') { $('searchInput').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  $('searchInput').value = ''; go('#/explore');
}
function openProfile(handle) { profileTab = 'posts'; go('#/profile/' + handle); }
function openPostDetail(postId) { detailSubView = 'replies'; go('#/post/' + postId); }

async function handleRoute() {
  if (!me || !booted) return;   // signed out or locked out: nothing to draw
  const hash = Route.hash.slice(1);
  const restore = trackRoute();
  const settle = () => { if (restore !== null) window.scrollTo(0, restore); };
  if (adminRoute(hash)) { shownPage = ''; return; }
  const safe = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
  if (hash === '/notifications') { ntView = ntSeen(); view = { t: 'notifs' }; setNav('navNotifs'); render(); return settle(); }
  if (hash === '/messages' || hash.startsWith('/messages/')) {
    const cid = hash.slice(10) || null;
    const keep = view.t === 'dm' && dm.split && dm.split.isConnected;
    view = { t: 'dm', cid };
    shownPage = '';
    if (!keep) dm.split = null;
    setNav('navDM');
    render();
    return;
  }
  if (hash === '/bookmarks') { view = { t: 'bookmarks' }; setNav('navBookmarks'); render(); return settle(); }
  if (hash === '/explore') { view = { t: 'explore' }; setNav('navExplore'); render(); return settle(); }
  if (hash.startsWith('/search/') || hash.startsWith('/tag/')) {
    const q = hash.startsWith('/tag/') ? '#' + safe(hash.slice(5)).replace(/\W/g, '') : safe(hash.slice(8));
    view = { t: 'search', q }; setNav('navExplore'); $('searchInput').value = q; render(); return settle();
  }
  if (hash.startsWith('/post/')) {
    setNav('');
    view = { t: 'post', postId: hash.slice(6) };
    render();
    return settle();
  }
  if (hash.startsWith('/profile/')) {
    const [handle, mode] = hash.slice(9).toLowerCase().split('/');
    let data = null;
    try { const r = await sb.from('profiles').select('*').ilike('handle', handle.replace(/[\\%_]/g, '\\$&')).maybeSingle(); data = r.data; } catch (e) {}
    if (!me || Route.hash.slice(1) !== hash) return;   // moved on while the profile was loading
    if (data && !(data.is_hidden && !me.is_admin && data.id !== me.id)) {
      setNav(data.id === me.id ? 'navProfile' : '');
      view = mode === 'followers' || mode === 'following' ? { t: 'follows', u: data, mode } : { t: 'user', u: data };
      render(); return settle();
    }
    setNav('');
    view = { t: 'missing' }; render(); return;
  }
  setNav('navHome');
  if (hash === '/following') { view = { t: 'following' }; render(); return settle(); }
  if (hash === '' && localStorage.getItem('drafts_home_tab') === 'following') { Route.replace('#/following'); curHash = Route.hash; navStack[navStack.length - 1] = curHash; view = { t: 'following' }; render(); return settle(); }
  view = { t: 'all' };
  render();
  settle();
}
window.addEventListener('hashchange', handleRoute);

// slide-in menu on phones (opened from your photo)
function openDrawer() {
  document.querySelectorAll('.drawer-bg').forEach(n => n.remove());
  const bg = el('div', 'drawer-bg'), d = el('div', 'drawer');
  const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 200); };
  bg.onclick = e => { if (e.target === bg) close(); };
  const av = avatar(me); av.onclick = () => { close(); openMyProfile(); };
  const name = el('b', null, me.display_name); const vb = verifyBadgeEl(me); if (vb) name.appendChild(vb);
  const stats = el('div', 'profile-stats');
  [['Following', follows.filter(x => x.follower === me.id).length, 'following'], ['Followers', follows.filter(x => x.followee === me.id).length, 'followers']].forEach(([l, n, m]) => {
    const b = el('button', 'stat-link'); b.append(el('strong', null, n), document.createTextNode(' ' + l)); b.onclick = () => { close(); Route.hash = '#/profile/' + me.handle + '/' + m; }; stats.appendChild(b);
  });
  d.append(av, name, el('small', null, '@' + me.handle), stats);
  const item = (icon, label, fn) => { const b = el('button', 'dr-item'); const i = el('span'); i.innerHTML = icon; b.append(i, el('span', null, label)); b.onclick = () => { close(); fn(); }; d.appendChild(b); };
  item(X_ICO.user, 'Profile', openMyProfile);
  item(X_ICO.bm, 'Bookmarks', openBookmarks);
  item(X_ICO.blog, 'Blog', () => { location.href = 'blog/'; });
  item(X_ICO.plusSeal, 'Plus', openPlus);
  if (me.is_admin || me.is_bug_tester) item(X_ICO.grid, me.is_admin ? 'Admin' : 'Tickets', () => openAdmin());
  item(X_ICO.gear, 'Settings and privacy', openSettings);
  item(X_ICO.out, 'Accounts', () => window.__acm($('mePill')));
  bg.appendChild(d); document.body.appendChild(bg);
}

function openCompose(opts = {}) {
  replyTo = opts.replyTarget || null;
  quoteTarget = opts.quote || null;
  updateQuotePreviews();

  const ctx = $('modalReplyTo'); ctx.textContent = '';
  if (replyTo) {
    const a = authorOf(replyTo), row = el('div', 'reply-orig'), col = el('div', 'post-av-col'), b = el('div', 'post-body');
    const av = avatar(a); av.onclick = null; col.appendChild(av);
    const head = nameLine(a); head.append(el('span', 'dot', '·'), el('span', 'time', ago(replyTo.created_at)));
    b.append(head, el('div', 'content', replyTo.body || 'Photo'));
    const to = el('div', 'reply-target-label', 'Replying to '); to.appendChild(el('span', 'reply-handle', '@' + a.handle)); b.appendChild(to);
    row.append(col, b); ctx.appendChild(row);
  }
  $('composeModal').classList.remove('hide');
  $('composeModal').classList.toggle('replying', !!replyTo);
  let saved = '';
  try { saved = !replyTo && !quoteTarget ? localStorage.getItem('drafts_modal:' + me.id) || '' : ''; } catch (e) {}
  $('modalTxt').value = saved;
  $('modalTxt').placeholder = replyTo ? 'Post your reply' : quoteTarget ? 'Add a comment' : 'What’s happening?';
  $('modalSend').textContent = replyTo ? 'Reply' : 'Post';
  setAttachment(true, null);
  drawCount('modalTxt');
  $('modalTxt').focus();
}

function closeCompose() {
  if ($('composeModal').classList.contains('hide')) return;
  $('composeModal').classList.add('hide');
  // an unsent new post is kept as a draft; replies and quotes are thrown away
  if (me && !replyTo && !quoteTarget) {
    try { const v = $('modalTxt').value; v.trim() ? localStorage.setItem('drafts_modal:' + me.id, v) : localStorage.removeItem('drafts_modal:' + me.id); } catch (e) {}
  }
  replyTo = null; quoteTarget = null;
  updateQuotePreviews(); syncSend(false);
}

function openSettings() {
  applyThemeState(); setSettingsTab('account');
  document.querySelector('#settingsModal .sx').classList.remove('drill');   // phones start on the list
  $('sxSearch').value = ''; filterSettings('');
  if (me) $('settingsHandle').textContent = '@' + me.handle;
  document.querySelectorAll('#settingsModal .sx-i:empty').forEach(i => i.innerHTML = SX_ICO[i.dataset.ico] || X_ICO[i.dataset.ico] || '');
  $('settingsModal').classList.remove('hide');
}
const SX_ICO = {
  lock: XI('<rect x="4.500" y="10.500" width="15" height="10" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2"/>'),
  shield: XI('<path d="M12 3l7.500 3v5.500c0 4.800-3.200 7.900-7.500 9.500-4.300-1.600-7.500-4.700-7.500-9.500V6z"/><path d="m8.800 12 2.300 2.300 4.200-4.400"/>'),
  access: XI('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.500" r=".9"/><path d="M7 10.500l5 1 5-1M12 11.500v3l-2.500 4M12 14.500l2.500 4"/>'),
  sliders: XI('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  more: XI('<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>'),
  search: XI('<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4 4"/>'),
  back: XI('<path d="M20 12H4M10 6l-6 6 6 6"/>'),
  at: XI('<circle cx="12" cy="12" r="4"/><path d="M16 8v5.500a2.500 2.500 0 0 0 5 0V12a9 9 0 1 0-4 7.500"/>'),
  download: XI('<path d="M12 4v11M7 10.500l5 5 5-5M4 20h16"/>'),
  key: XI('<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>'),
  text: XI('<path d="M4 6h16M4 12h16M4 18h10"/>'),
  edit: XI('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  devices: XI('<rect x="3" y="5" width="13" height="10" rx="1.500"/><path d="M2 19h11"/><rect x="16" y="9" width="6" height="11" rx="1.500"/>')
};
function filterSettings(q) {
  q = q.trim().toLowerCase();
  document.querySelectorAll('#settingsModal .sx-nav button').forEach(b => {
    const p = document.querySelector('#settingsModal .sx-pane[data-t="' + b.dataset.t + '"]');
    b.classList.toggle('hide', !!q && !(b.textContent + ' ' + (p ? p.textContent : '')).toLowerCase().includes(q));
  });
  document.querySelector('#settingsModal .sx-nav hr').classList.toggle('hide', !!q);
}
function settingsBack() { document.querySelector('#settingsModal .sx').classList.remove('drill'); }
function closeSettings() { $('settingsModal').classList.add('hide'); }

const EP_ICO = { pin: '<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>', link: '<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>', eye: '<svg class=\"ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg>' };
function webUrl(w) { w = String(w || '').trim(); if (!w) return ''; if (!/^https?:\/\//i.test(w)) w = 'https://' + w; return /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(w) ? w : ''; }
const webShow = u => u.replace(/^https?:\/\//i, '').replace(/\/$/, '');
let bannerGone = false, editShape = 'circle';
function setEditShape(v) {
  editShape = v;
  document.querySelectorAll('#eShape button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('eAvatarPreview').dataset.shape = v; $('eAvatarPreview').parentNode.dataset.shape = v;
}
function epMeta() {
  const m = el('div', 'profile-meta'), loc = $('eLoc').value.trim(), web = webUrl($('eWeb').value);
  const add = (ic, n) => { const x = el('span', 'ep-m'); x.innerHTML = ic; x.appendChild(n); m.appendChild(x); };
  if (loc) add(EP_ICO.pin, el('span', null, loc));
  if (web) add(EP_ICO.link, el('span', 'bio-link', webShow(web)));
  add(ICONS.calendar, el('span', null, 'Joined ' + new Date(me.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })));
  return m;
}
function epStats() {
  const d = el('div', 'ep-stats');
  d.innerHTML = `<span><strong>${follows.filter(x => x.follower === me.id).length}</strong> Following</span><span><strong>${follows.filter(x => x.followee === me.id).length}</strong> Followers</span>`;
  return d;
}
function drawEditIdent() {
  const box = $('eIdent'); box.textContent = '';
  const n = el('b', null, $('eName').value.trim() || me.display_name); box.append(n, el('small', null, '@' + me.handle), epMeta(), epStats());
}
function setEditPreview(on) {
  $('editD').classList.toggle('previewing', on);
  $('ePrevBtn').innerHTML = (on ? ICONS.quote : EP_ICO.eye) + '<span>' + (on ? 'Edit' : 'Preview') + '</span>';
  if (on) {
    const box = $('ePreview'); box.textContent = '';
    const nm = el('div', 'profile-name'); nm.appendChild(document.createTextNode($('eName').value.trim() || me.display_name));
    const vb = verifyBadgeEl(me); if (vb) nm.appendChild(vb); const af = affiliatedEl(me); if (af) nm.appendChild(af); if (me.badge) nm.appendChild(el('span', 'badge', me.badge));
    box.append(nm, el('div', 'profile-handle', '@' + me.handle));
    const bio = $('eBio').value.trim(); if (bio) { const bb = el('div', 'profile-bio'); rich(bb, bio, 'bio-link'); box.appendChild(bb); }
    box.append(epMeta(), epStats(), el('div', 'ep-hint', 'This is how your profile will look to other people.'));
  } else drawEditIdent();
  $('editD').querySelector('.edit-modal').scrollTop = 0;
}
function openEdit() {
  bannerGone = false; $('eFile').value = ''; $('eBanner').value = '';
  $('eName').value = me.display_name || ''; $('eBio').value = me.bio || ''; $('eLoc').value = me.location || ''; $('eWeb').value = me.website || '';
  [['eName', 'eNameCount'], ['eBio', 'eBioCount'], ['eLoc', 'eLocCount'], ['eWeb', 'eWebCount']].forEach(([i, c]) => { $(c).textContent = $(i).value.length; });
  $('eBannerPreview').style.backgroundImage = me.banner_url ? `url("${me.banner_url}")` : '';
  $('eBannerClear').classList.toggle('hide', !me.banner_url);
  avatar(me, $('eAvatarPreview'), true); setEditShape(me.avatar_shape || 'circle');
  $('eBadgeRow').classList.toggle('hide', !(me.is_plus || getVerifyType(me) !== 'none'));
  $('eBadge').checked = me.show_badge !== false;
  $('editD').classList.remove('previewing'); setEditPreview(false);
  $('editD').showModal();
}

$('eFile').addEventListener('change', e => {
  const f = e.target.files[0];
  if (f) {
    $('eAvatarPreview').style.backgroundImage = `url("${URL.createObjectURL(f)}")`;
    $('eAvatarPreview').textContent = '';
  }
});
$('eBanner').addEventListener('change', e => {
  const f = e.target.files[0];
  if (f) { bannerGone = false; $('eBannerPreview').style.backgroundImage = `url("${URL.createObjectURL(f)}")`; $('eBannerClear').classList.remove('hide'); }
});
$('eBannerClear').onclick = e => { e.preventDefault(); bannerGone = true; $('eBanner').value = ''; $('eBannerPreview').style.backgroundImage = ''; $('eBannerClear').classList.add('hide'); };
[['eLoc', 'eLocCount'], ['eWeb', 'eWebCount']].forEach(([i, c]) => $(i).addEventListener('input', () => { $(c).textContent = $(i).value.length; }));

$('eName').addEventListener('input', () => { $('eNameCount').textContent = $('eName').value.length; });
$('eBio').addEventListener('input', () => { $('eBioCount').textContent = $('eBio').value.length; });

function syncSend(modal) {   // text, a photo or a quote is enough to post
  $(modal ? 'modalSend' : 'send').disabled = !$(modal ? 'modalTxt' : 'txt').value.trim() && !(modal && quoteTarget) && !(modal ? modalPending : pending);
}
function setAttachment(modal, file) {
  if (modal) modalPending = file; else pending = file;
  const box = $(modal ? 'modalFileName' : 'pName');
  box.querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));
  box.textContent = '';
  if (file) {
    const im = el('img'); im.src = URL.createObjectURL(file); im.alt = file.name; box.appendChild(im);
    const x = el('button', 'att-x', '✕'); x.type = 'button'; x.title = 'Remove photo'; x.setAttribute('aria-label', 'Remove photo');
    x.onclick = () => setAttachment(modal, null); box.appendChild(x);
  } else $(modal ? 'modalFile' : 'pFile').value = '';
  altInput(modal ? 'modalAlt' : 'pAlt', box, !!file);
  syncSend(modal);
}
$('txt').oninput = () => { drawCount('txt'); syncSend(false); };
$('modalTxt').oninput = () => { drawCount('modalTxt'); syncSend(true); };
// unsent home composer text, kept per account
const draftKey = () => 'drafts_draft:' + me.id;
function saveDraft() {
  if (!me) return;
  try { $('txt').value ? localStorage.setItem(draftKey(), $('txt').value) : localStorage.removeItem(draftKey()); } catch (e) {}
}
function restoreDraft() {
  if ($('txt').value) return;
  let d = '';
  try { d = localStorage.getItem(draftKey()) || localStorage.getItem('draft_txt') || ''; localStorage.removeItem('draft_txt'); } catch (e) {}
  if (d) { $('txt').value = d; $('txt').dispatchEvent(new Event('input')); }
}
$('txt').addEventListener('input', saveDraft);
$('pFile').onchange = e => setAttachment(false, e.target.files[0] || null);
$('modalFile').onchange = e => setAttachment(true, e.target.files[0] || null);

async function doPost(body, file, isModal=false) {
  const btn = isModal ? $('modalSend') : $('send');
  const parent = isModal ? replyTo : null, quoted = isModal ? quoteTarget : null;   // only the dialog replies or quotes
  if (!body.trim() && !file && !quoted) return;
  btn.disabled = true;
  const wasCl = isOfficial(me) && (isModal ? clState.modal : clState.inline);
  if (wasCl && body.trim()) { body = '```changelog\n' + body.trim() + '\n```'; setCl(isModal, false); }
  let img = '';
  if (file) {
    img = await upl(file);
    if (img === null) { btn.disabled = false; return; }
  }

  const qId = quoted ? quoted.id : null;
  const insertPayload = {
    user_id: me.id,
    body: body.trim(),
    parent_id: parent ? parent.id : null,
    image_url: img || null
  };
  if (qId) insertPayload.quote_of_id = qId;
  { const alt = (($(isModal ? 'modalAlt' : 'pAlt') || {}).value || '').trim(); if (img && alt) insertPayload.image_alt = alt; }

  const pe = pollEds[isModal ? 'modal' : 'inline'], pd = pe.active ? pe.get() : null;
  if (pd) {
    const bad = !body.trim() ? 'Add a question for your poll.' : pd.options.length < 2 ? 'A poll needs at least two choices.' : (parent || qId) ? 'Polls can’t be added to replies or quotes.' : '';
    if (bad) { alert(bad); btn.disabled = false; return; }
  }
  if (await banGuard()) return;
  let res = await sb.from('posts').insert(insertPayload).select().maybeSingle();
  if (!res.error && pd && res.data) {
    const pr = await sb.rpc('create_poll', { p_post: res.data.id, p_options: pd.options, p_minutes: pd.mins });
    if (pr.error) { await sb.from('posts').delete().eq('id', res.data.id); res = { error: { message: /function|schema cache/i.test(pr.error.message) ? 'Run update10.sql in the Supabase SQL editor first.' : pr.error.message } }; }
  }

  if (res.error) {
    if (wasCl) setCl(isModal, true);
    toast(res.error.message, 'err');
    btn.disabled = false;
  } else {
    if (isModal) { $('modalTxt').value = ''; replyTo = null; quoteTarget = null; closeCompose(); try { localStorage.removeItem('drafts_modal:' + me.id); } catch (e) {} }
    else {
      $('txt').value = '';
      saveDraft();
      setAttachment(false, null);
    }
    drawCount(isModal ? 'modalTxt' : 'txt');
    toast(parent ? 'Your reply was sent' : 'Your post was sent');
    pe.reset();
    load();
  }
}
$('send').onclick = () => doPost($('txt').value, pending, false);
$('modalSend').onclick = () => doPost($('modalTxt').value, modalPending, true);

// phone photos are often over the 3MB limit: scale them down in the browser first (GIFs are left alone)
async function shrinkImage(file) {
  if (file.size <= 3e6 || !file.type.startsWith('image/') || /gif|svg/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch (e) { return file; }
}
async function upl(file) {
  file = await shrinkImage(file);
  if (!file.type.startsWith('image/') || file.size > 3e6) {
    alert('Image under 3MB only');
    return null;
  }
  const path = `${me.id}/${Date.now()}-${Math.random().toString(36).slice(2,6)}.${(file.name.split('.').pop()||'png').replace(/\W/g,'')}`;
  const { error } = await sb.storage.from('uploads').upload(path, file);
  if (error) { alert(error.message); return null; }
  return sb.storage.from('uploads').getPublicUrl(path).data.publicUrl;
}

$('eSave').onclick = async () => {
  const saveBtn = $('eSave'), web = $('eWeb').value.trim();
  if (web && !webUrl(web)) return toast('That website doesn’t look right', 'err');
  saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
  let av = me.avatar_url || '', bn = bannerGone ? '' : (me.banner_url || '');
  const f = $('eFile').files[0]; if (f) { const u = await upl(f); if (u) av = u; }
  const bf = $('eBanner').files[0]; if (bf) { const u = await upl(bf); if (u) bn = u; }
  const patch = { display_name: $('eName').value.trim() || me.display_name, bio: $('eBio').value, avatar_url: av, banner_url: bn || null, location: $('eLoc').value.trim(), website: web ? webUrl(web) : '', avatar_shape: editShape };
  if (!$('eBadgeRow').classList.contains('hide')) patch.show_badge = $('eBadge').checked;
  let { error } = await sb.from('profiles').update(patch).eq('id', me.id);
  if (error && /location|website|column|schema/i.test(error.message)) {
    delete patch.location; delete patch.website; delete patch.avatar_shape;
    ({ error } = await sb.from('profiles').update(patch).eq('id', me.id));
    if (!error) toast('Saved, but run update12.sql to keep location, website and photo shape.', 'err');
  }
  saveBtn.disabled = false; saveBtn.textContent = 'Save';
  if (error) return toast(error.message, 'err');
  editD.close();
  boot(me.id);
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeCompose();
    closeSettings();
    }
});


// ===== v3: menus, reports, mentions, account deletion =====
function popMenu(anchor, items) {
  document.querySelectorAll('.mn-pop').forEach(n => n.remove());
  const pop = el('div', 'mn-pop');
  items.forEach(([label, fn, danger, icon]) => {
    const b = el('button', danger ? 'danger' : null); b.type = 'button';
    if (icon) { const i = el('span', 'mn-i'); i.innerHTML = icon; b.appendChild(i); }
    b.appendChild(el('span', null, label));
    b.onclick = e => { e.stopPropagation(); close(); fn(); }; pop.appendChild(b);
  });
  const close = () => { pop.remove(); document.removeEventListener('click', outside, true); window.removeEventListener('scroll', close); window.removeEventListener('hashchange', close); };
  const outside = e => { if (!pop.contains(e.target)) { e.stopPropagation(); e.preventDefault(); close(); } };
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.top = Math.max(10, Math.min(r.top, innerHeight - pop.offsetHeight - 10)) + 'px';
  pop.style.left = Math.max(10, Math.min(r.right - pop.offsetWidth, innerWidth - pop.offsetWidth - 10)) + 'px';
  setTimeout(() => { if (!pop.isConnected) return; document.addEventListener('click', outside, true); window.addEventListener('scroll', close); window.addEventListener('hashchange', close); }, 0);
}
function mkModal(title, node, buttons) {
  const bd = el('div', 'modal-backdrop'), m = el('div', 'modal'); m.style.width = 'min(440px,94vw)';
  const h = el('div', 'modal-header'), x = el('button', 'icon-close', '✕'), sp = el('div'); x.type = 'button'; sp.style.width = '32px';
  h.append(x, el('strong', null, title), sp);
  const b = el('div', 'modal-body'), bar = el('div'); b.appendChild(node);
  bar.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;margin-top:16px';
  const close = () => { bd.classList.add('out'); setTimeout(() => bd.remove(), 200); };
  buttons.forEach(([t, cls, fn]) => { const bt = el('button', cls, t); bt.type = 'button'; bt.onclick = () => fn(close, bt); bar.appendChild(bt); });
  b.appendChild(bar); m.append(h, b); bd.appendChild(m); document.body.appendChild(bd);
  x.onclick = close; bd.onclick = e => { if (e.target === bd) close(); };
  return close;
}
const REPORT_REASONS = ['Spam', 'Harassment or hate', 'Impersonation', 'Inappropriate content', 'Something else'];
function openReport(target) {
  let reason = REPORT_REASONS[0];
  const wrap = el('div'), opts = [];
  REPORT_REASONS.forEach(r => { const b = el('button', 'rp-opt' + (r === reason ? ' on' : ''), r); b.type = 'button'; b.onclick = () => { reason = r; opts.forEach(o => o.classList.toggle('on', o === b)); }; opts.push(b); wrap.appendChild(b); });
  const note = el('textarea', 'rp-note'); note.placeholder = 'Anything else we should know? (optional)'; note.maxLength = 300;
  const msg = el('div'); msg.style.cssText = 'font-size:13px;margin-top:8px;min-height:18px';
  wrap.append(note, msg);
  mkModal(target.post_id ? 'Report post' : 'Report profile', wrap, [
    ['Cancel', 'btn-outline', c => c()],
    ['Send report', 'btn-post', async (c, bt) => {
      bt.disabled = true;
      const row = { reporter_id: me.id, reason: reason + (note.value.trim() ? ': ' + note.value.trim() : ''), ...target };
      const { error } = await sb.from('reports').insert(row);
      if (error) { msg.style.color = '#f87171'; msg.textContent = error.message; bt.disabled = false; return; }
      msg.style.color = 'var(--green)'; msg.textContent = 'Thanks, your report was sent to the admins.'; setTimeout(c, 1100);
    }]]);
}
function openDeleteAccount() {
  closeSettings();
  const wrap = el('div'), p = el('p', null, 'This permanently deletes your account, posts, likes and follows. It cannot be undone. Type your handle (' + me.handle + ') to confirm.');
  p.style.cssText = 'color:var(--muted);font-size:14px;line-height:1.5;margin-bottom:12px';
  const inp = el('input'); inp.placeholder = me.handle; inp.style.cssText = 'width:100%;padding:12px;border-radius:12px;background:var(--input-bg);border:1px solid var(--border)';
  const err = el('div'); err.style.cssText = 'color:#f87171;font-size:13px;margin-top:8px';
  wrap.append(p, inp, err);
  mkModal('Delete account', wrap, [['Cancel', 'btn-outline', c => c()], ['Delete forever', 'btn-danger', async (c, bt) => {
    if (inp.value.trim().replace(/^@/, '').toLowerCase() !== me.handle.toLowerCase()) { err.textContent = 'That does not match your handle.'; return; }
    bt.disabled = true;
    const { error } = await sb.rpc('delete_my_account');
    if (error) { err.textContent = error.message; bt.disabled = false; return; }
    forgetAccount(me.id); await sb.auth.signOut(); Route.hash = ''; location.reload();
  }]]);
}
function attachMentions(ta) {
  if (!ta || ta._m) return; ta._m = true;
  let pop = null, items = [], idx = 0, start = -1;
  const close = () => { if (pop) { pop.remove(); pop = null; } };
  const pick = i => { const u = items[i]; if (!u) return; const v = ta.value, caret = ta.selectionStart; ta.value = v.slice(0, start) + '@' + u.handle + ' ' + v.slice(caret); const pos = start + u.handle.length + 2; ta.setSelectionRange(pos, pos); close(); ta.dispatchEvent(new Event('input')); ta.focus(); };
  const draw = () => {
    if (!pop) { pop = el('div', 'mn-pop mention-pop'); document.body.appendChild(pop); }
    pop.textContent = '';
    items.forEach((u, i) => { const b = el('button', i === idx ? 'on' : null); b.type = 'button'; const a = avatar(u); a.onclick = null; a.classList.add('mini'); const t = el('div'); t.append(el('b', null, u.display_name), el('small', null, '@' + u.handle)); b.append(a, t); b.onmousedown = e => { e.preventDefault(); pick(i); }; pop.appendChild(b); });
    const r = ta.getBoundingClientRect();
    pop.style.left = Math.max(10, Math.min(r.left, innerWidth - pop.offsetWidth - 10)) + 'px';
    pop.style.top = Math.max(10, Math.min(r.bottom + 4, innerHeight - pop.offsetHeight - 10)) + 'px';
  };
  ta.addEventListener('input', () => {
    const m = /(^|\s)@(\w*)$/.exec(ta.value.slice(0, ta.selectionStart));
    if (!m) return close();
    start = ta.selectionStart - m[2].length - 1; const q = m[2].toLowerCase();
    items = Object.values(profilesByHandle || {}).filter(u => !isCurrentlyBanned(u) && !u.under_review && (u.handle.toLowerCase().startsWith(q) || (u.display_name || '').toLowerCase().includes(q)))
      .sort((a, b) => (b.handle.toLowerCase().startsWith(q)) - (a.handle.toLowerCase().startsWith(q))).slice(0, 6);
    if (!items.length) return close(); idx = 0; draw();
  });
  ta.addEventListener('keydown', e => {
    if (!pop) return;
    if (e.key === 'ArrowDown') { idx = (idx + 1) % items.length; draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { idx = (idx - 1 + items.length) % items.length; draw(); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { pick(idx); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); e.stopPropagation(); }
  });
  ta.addEventListener('blur', () => setTimeout(close, 150));
}
['txt', 'modalTxt', 'eBio'].forEach(id => attachMentions($(id)));
if (!(window.CSS && CSS.supports('field-sizing', 'content'))) {
  const fit = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  ['txt', 'modalTxt'].forEach(id => { const t = $(id); if (t) t.addEventListener('input', () => fit(t)); });
  setInterval(() => ['txt', 'modalTxt'].forEach(id => { const t = $(id); if (t && t.value === '' && t.style.height) t.style.height = ''; }), 400);
}

sb.auth.getSession().then(({data}) => { if (!data.session) showAuth(true); });

// ===== v5: internal hub, bug tickets, bookmarks, trending, settings tabs =====
const TK_STATUS = [['open', 'Open'], ['progress', 'In progress'], ['resolved', 'Resolved'], ['closed', 'Closed']];
const TK_SEV = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['critical', 'Critical']];
const TK_X = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const tkId = n => '#' + String(n).padStart(3, '0');
const isStaff = () => !!(me && (me.is_admin || me.is_bug_tester));

function setSettingsTab(t) {
  document.querySelector('#settingsModal .sx').classList.add('drill');
  document.querySelectorAll('#settingsModal .sx-nav button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  document.querySelectorAll('#settingsModal .sx-pane').forEach(p => p.classList.toggle('on', p.dataset.t === t));
}

function makeDlg(id) {
  let d = $(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'int-dlg'; d.onclick = e => { if (e.target === d) d.close(); }; document.body.appendChild(d); }
  d.textContent = '';
  return d;
}

// bookmarks
let bookmarkIds = new Set();
async function loadBookmarks() {
  try { const { data } = await sb.from('bookmarks').select('post_id'); bookmarkIds = new Set((data || []).map(x => String(x.post_id))); } catch (e) {}
}
async function toggleBookmark(id) {
  const k = String(id);
  if (bookmarkIds.has(k)) {
    const { error } = await sb.from('bookmarks').delete().match({ user_id: me.id, post_id: id });
    if (error) return toast(error.message, 'err'); bookmarkIds.delete(k); toast('Removed from bookmarks');
  } else {
    const { error } = await sb.from('bookmarks').insert({ user_id: me.id, post_id: id });
    if (error) return toast(error.message, 'err'); bookmarkIds.add(k); toast('Saved to bookmarks');
  }
  render(false);
}
function openBookmarks() {
  if (Route.hash === '#/bookmarks') handleRoute(); else Route.hash = '#/bookmarks';
}
function copyPostLink(id) {
  const url = Route.full('#/post/' + id);
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Link copied'), () => toast('Couldn’t copy the link', 'err'));
}

// ===== polls, pinned posts, shortcuts =====
let pollsByPost = {}, pollCounts = {}, myVotes = {}, pollEds = {};
async function loadPolls() {
  try {
    const [a, b, c] = await Promise.all([sb.from('polls').select('id, post_id, ends_at, poll_options(id, label, position)'), sb.from('poll_option_counts').select('*'), sb.from('poll_votes').select('poll_id, option_id').eq('user_id', me.id)]);
    if (a.error) return;
    pollsByPost = {}; (a.data || []).forEach(p => { p.poll_options.sort((x, y) => x.position - y.position); pollsByPost[String(p.post_id)] = p; });
    pollCounts = {}; (b.data || []).forEach(r => { pollCounts[r.option_id] = +r.votes; });
    myVotes = {}; (c.data || []).forEach(r => { myVotes[r.poll_id] = r.option_id; });
  } catch (e) {}
}
function pollLeft(t) { const m = Math.ceil((new Date(t) - Date.now()) / 6e4); return m < 60 ? Math.max(m, 1) + 'm left' : m < 1440 ? Math.round(m / 60) + 'h left' : Math.round(m / 1440) + 'd left'; }
function buildPollEl(post) {
  const pl = pollsByPost[String(post.id)]; if (!pl) return null;
  const ended = new Date(pl.ends_at) <= Date.now(), mine = myVotes[pl.id], show = ended || mine != null;
  const tot = pl.poll_options.reduce((n, o) => n + (pollCounts[o.id] || 0), 0), box = el('div', 'poll');
  box.onclick = e => e.stopPropagation();
  pl.poll_options.forEach(o => {
    if (!show) { const b = el('button', 'poll-opt', o.label); b.type = 'button'; b.onclick = async () => { const { error } = await sb.rpc('vote_poll', { p_option: o.id }); if (error) return toast(error.message, 'err'); await loadPolls(); render(false); }; box.appendChild(b); return; }
    const pc = tot ? Math.round((pollCounts[o.id] || 0) * 100 / tot) : 0, r = el('div', 'poll-res' + (mine === o.id ? ' me' : '')), f = el('i'); f.style.width = pc + '%';
    r.append(f, el('span', 'poll-l', o.label + (mine === o.id ? ' ✓' : '')), el('b', null, pc + '%')); box.appendChild(r);
  });
  box.appendChild(el('div', 'poll-meta', tot + (tot === 1 ? ' vote' : ' votes') + ' · ' + (ended ? 'Final results' : pollLeft(pl.ends_at))));
  return box;
}
const POLL_DUR = [['60', '1 hour'], ['360', '6 hours'], ['1440', '1 day'], ['4320', '3 days'], ['10080', '7 days']];
function makePoll(slot) {
  const box = $(slot), S = { on: false, opts: ['', ''], mins: '1440' };
  function draw() {
    box.textContent = ''; box.classList.toggle('hide', !S.on); if (!S.on) return;
    const w = el('div', 'pe');
    S.opts.forEach((v, i) => { const inp = el('input'); inp.value = v; inp.maxLength = 40; inp.placeholder = 'Choice ' + (i + 1); inp.oninput = () => { S.opts[i] = inp.value; }; w.appendChild(inp); });
    const row = el('div', 'pe-row'), sel = el('select'); POLL_DUR.forEach(([m, l]) => { const o = el('option', null, l); o.value = m; o.selected = m === S.mins; sel.appendChild(o); }); sel.onchange = () => { S.mins = sel.value; };
    if (S.opts.length < 4) { const a = el('button', 'pe-b', '+ Add choice'); a.type = 'button'; a.onclick = () => { S.opts.push(''); draw(); }; row.appendChild(a); }
    const rm = el('button', 'pe-b danger', 'Remove poll'); rm.type = 'button'; rm.onclick = () => { S.on = false; draw(); };
    row.append(sel, rm); w.appendChild(row); box.appendChild(w);
  }
  return { toggle() { S.on = !S.on; draw(); }, get active() { return S.on; }, get() { return { options: S.opts.map(x => x.trim()).filter(Boolean), mins: +S.mins }; }, reset() { S.on = false; S.opts = ['', '']; draw(); } };
}
pollEds = { inline: makePoll('inlinePoll'), modal: makePoll('modalPoll') };
async function pinPost(id) {
  const { error } = await sb.rpc('pin_post', { p_post: id });
  if (error) return toast(/function|schema cache|column/i.test(error.message) ? 'Run update10.sql in the Supabase SQL editor first.' : error.message, 'err');
  toast(id ? 'Pinned to your profile' : 'Unpinned');
  const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle(); if (data) Object.assign(me, data);
  load();
}
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (t.id === 'txt' || t.id === 'modalTxt')) { e.preventDefault(); $(t.id === 'txt' ? 'send' : 'modalSend').click(); return; }
});

// character ring next to the Post button
function drawCount(id) {
  const t = $(id), box = $(id === 'txt' ? 'cnt' : 'modalCnt');
  const max = maxLen(me), n = t.value.length, left = max - n;
  if (!me || isOfficial(me) || !n) { box.textContent = ''; box.dataset.k = ''; return; }
  const key = n + '/' + max; if (box.dataset.k === key) return; box.dataset.k = key;
  const C = 2 * Math.PI * 9;
  box.className = 'cx-count' + (left <= 0 ? ' over' : left <= 20 ? ' warn' : '');
  box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle class="p" cx="12" cy="12" r="9" stroke-dasharray="' + C + '" stroke-dashoffset="' + C * (1 - Math.min(1, n / max)) + '"/></svg><span></span>';
  box.lastChild.textContent = left <= 20 ? left : '';
  box.setAttribute('title', left + ' characters left');
}
dmEmojiInit($('inlineEmoji'), $('inlineEmojiBtn'), $('txt'));
dmEmojiInit($('modalEmoji'), $('modalEmojiBtn'), $('modalTxt'));
$('year').textContent = new Date().getFullYear();

// ===== Admin page: hash routes #/admin, #/admin/<tab>, #/admin/<tab>/<id> =====
const ADM_TABS = [['overview', 'Overview'], ['members', 'Members'], ['reports', 'Reports'], ['tickets', 'Tickets'], ['activity', 'Activity'], ['site', 'Site']];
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

function openAdmin(tab = 'overview', id = '') { Route.hash = '#/admin/' + tab + (id ? '/' + id : ''); }
function adminHide() {
  if (!admOn) return;
  admOn = false; admHook = null; adm.select = null;
  document.body.classList.remove('on-admin');
  $('admBtn').classList.remove('active');
  if (!Route.hash) $('navHome').classList.add('active');
}
function adminRoute(hash) {
  if (!hash.startsWith('/admin')) { adminHide(); return false; }
  if (!isStaff()) { Route.hash = ''; return true; }
  const [, , tab, id] = hash.split('/');
  showAdmin(me.is_admin ? (ADM_TABS.some(t => t[0] === tab) ? tab : 'overview') : 'tickets', id || '');
  return true;
}
// sidebar groups, page headers and icons for the admin nav (routes/tabs themselves are still ADM_TABS)
const ADX_GROUPS = [[null, ['overview']], ['Moderation', ['reports', 'members']], ['Operations', ['tickets']], ['System', ['activity', 'site']]];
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
  const c = $('adCrumb'); if (!c) return; c.textContent = '';
  const meta = ADX_META[tab] || ADX_META.overview, root = me.is_admin ? 'Admin' : 'Tickets', sep = () => el('span', 'sep', '/');
  const crumbs = [];
  let leaf = '';
  if (id && tab === 'members') leaf = profilesById[id] ? '@' + profilesById[id].handle : 'Member';
  else if (id && tab === 'tickets') leaf = id === 'new' ? 'New ticket' : tkId(+id);
  if (me.is_admin) { const r = el('button', null, root); r.type = 'button'; r.onclick = () => openAdmin('overview'); crumbs.push(r, sep()); }
  if (leaf) { const t = el('button', null, meta[0]); t.type = 'button'; t.onclick = () => openAdmin(tab); crumbs.push(t, sep(), el('span', 'cur', leaf)); }
  else crumbs.push(el('span', 'cur', meta[0]));
  c.append(...crumbs);
}
function adTabs() {
  const mt = $('adMaint'); if (mt) mt.classList.toggle('hide', !maint.on);
  const box = $('adTabs'); if (!box) return; box.textContent = '';
  const allowed = me.is_admin ? ADM_TABS : [['tickets', 'Tickets']], lbl = Object.fromEntries(allowed);
  ADX_GROUPS.forEach(([g, keys]) => {
    const ks = keys.filter(k => lbl[k]); if (!ks.length) return;
    if (g) box.appendChild(el('span', 'adx-grp', g));
    ks.forEach(k => {
      const b = el('button', 'adx-item' + (adm.tab === k ? ' on' : '')); b.type = 'button'; b.title = lbl[k];
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ADX_ICO[k] + '</svg>';
      b.appendChild(el('span', 'adx-lbl', lbl[k]));
      if (adm.tab === k) b.setAttribute('aria-current', 'page');
      const n = k === 'reports' ? reportCount : k === 'tickets' ? tkOpen : 0;
      if (n) b.appendChild(el('span', 'ad-pill' + (k === 'reports' ? ' red' : ''), n > 99 ? '99+' : String(n)));
      b.onclick = () => openAdmin(k); box.appendChild(b);
    });
  });
}
// loading placeholder (skeleton rows) used by admin pages instead of a bare "Loading…"
const adSkel = (n = 3) => { const w = el('div', 'adx-skel-wrap'); w.setAttribute('aria-busy', 'true'); for (let i = 0; i < n; i++) w.appendChild(el('div', 'adx-skel')); return w; };
const ADM_VIEWS = { overview: (p, i, q) => adOverview(p, q), members: (p, i) => adMembers(p, i), reports: (p, i, q) => adReports(p, q), tickets: (p, i) => adTickets(p, i), activity: p => adActivity(p), site: p => adSite(p) };
function showAdmin(tab, id) {
  const pg = $('adminPage'), same = admOn && adm.tab === tab;
  admOn = true; document.body.classList.add('on-admin');
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.id === 'admBtn'));
  if (!pg.dataset.ready) {
    pg.dataset.ready = '1';
    pg.innerHTML = `<div class="adx"><aside class="adx-side"><div class="adx-brand"><div class="adx-ico">${ADI_SHIELD}</div><div class="adx-brand-t"><b id="adTitle"></b><small>Drafts</small></div></div><nav class="adx-nav" id="adTabs" aria-label="Admin Panel sections"></nav><div class="adx-sfoot"><div class="adx-me" id="adMe"></div><button class="adx-rail-btn" id="adRail" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg><span>Collapse</span></button></div></aside><div class="adx-main"><header class="adx-head"><div class="adx-crumb" id="adCrumb"></div><div class="adx-tools"><span class="ad-tag warn hide" id="adMaint">Maintenance on</span><button class="adx-ibtn" id="adRefresh" type="button" title="Refresh" aria-label="Refresh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg></button></div></header><div class="adx-title"><h1 id="adPageT"></h1><p id="adPageS"></p></div><div class="ad-body" id="adBody"></div></div></div>`;
    $('adRefresh').onclick = () => { const b = $('adRefresh'); if (b.classList.contains('spin')) return; b.classList.add('spin'); const bd = $('adBody'); bd.classList.remove('ad-quiet'); Promise.all([Promise.resolve(ADM_VIEWS[adm.tab] && ADM_VIEWS[adm.tab](bd, adm.id, false)), new Promise(r => setTimeout(r, 600))]).catch(() => {}).then(() => b.classList.remove('spin')); };
  }
  if (!pg.dataset.rail) {
    pg.dataset.rail = '1'; let rail = false; try { rail = localStorage.getItem('drafts_adx_rail') === '1'; } catch (e) {}
    const ax = pg.querySelector('.adx'), rb = $('adRail');
    const setRail = v => { rail = v; ax.classList.toggle('rail', v); rb.setAttribute('aria-pressed', String(v)); rb.title = v ? 'Expand sidebar' : 'Collapse sidebar'; try { localStorage.setItem('drafts_adx_rail', v ? '1' : '0'); } catch (e) {} };
    rb.onclick = () => setRail(!rail); ax.classList.toggle('rail', rail); rb.setAttribute('aria-pressed', String(rail)); rb.title = rail ? 'Expand sidebar' : 'Collapse sidebar';
  }
  $('adTitle').textContent = me.is_admin ? 'Admin Panel' : 'Bug tickets';
  { const mw = $('adMe'); mw.textContent = ''; const av = avatar(me); av.onclick = null; const t = el('div', 'adx-me-t'); t.append(el('b', null, me.display_name || me.handle), el('small', null, '@' + me.handle + ' · ' + (me.is_admin ? 'Admin' : 'Bug tester'))); mw.append(av, t); }
  adm.tab = tab; adTabs(); adCrumb(tab, id);
  { const m = ADX_META[tab] || ADX_META.overview; $('adPageT').textContent = m[0]; $('adPageS').textContent = m[1]; }
  const live = { overview: 1, reports: 1, tickets: 1 };
  admHook = t => { adTabs(); if (live[adm.tab] && (t === adm.tab || adm.tab === 'overview') && !adm.tid) { $('adBody').classList.add('ad-quiet'); ADM_VIEWS[adm.tab]($('adBody'), adm.id, true); } };
  if (same && tab === 'members' && adm.select) { adm.id = id; adm.select(id); return; }
  adm.id = id; window.scrollTo(0, 0);
  const bd = $('adBody'); bd.classList.remove('ad-quiet'); bd.style.animation = 'none'; void bd.offsetWidth; bd.style.animation = '';
  ADM_VIEWS[tab](bd, id, false);
}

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
  pane.textContent = '';

  // status line
  const todo = reportCount + tkOpen, bar = el('div', 'ov-bar'), stt = el('span', 'ad-status' + (todo ? ' warn' : ''));
  stt.append(el('i'), document.createTextNode(todo ? todo + (todo === 1 ? ' item needs' : ' items need') + ' attention' : 'Nothing needs attention'));
  bar.append(stt, el('span', 'dv'), el('span', null, 'Signed in as @' + me.handle));
  pane.appendChild(bar);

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

  // panels
  const grid = el('div', 'ov'), left = el('div', 'ov-col'), right = el('div', 'ov-col'); grid.append(left, right);
  const panel = (host, title, tab, count) => {
    const c = el('div', 'ad-panel'), h = el('div', 'ad-panel-h'), b = el('div', 'ad-panel-b'), a = el('button', 'ad-link', 'View all'); a.type = 'button'; a.onclick = () => openAdmin(tab);
    h.appendChild(el('h3', null, title)); if (count != null) h.appendChild(el('span', 'ad-count', String(count))); h.appendChild(a); c.append(h, b); host.appendChild(c); return b;
  };
  const ca = panel(left, 'Recent activity', 'activity'), cr = panel(right, 'Open reports', 'reports', reportCount), ct = panel(right, 'Open tickets', 'tickets', tkOpen);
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
  const total = bk.reduce((a, x) => a + x.n, 0), mx = Math.max(1, ...bk.map(x => x.n)), cc = panel(right, 'New members', null, total);
  cc.previousSibling.querySelector('.ad-link').remove();
  const ch = el('div', 'ov-chart'), bars = el('div', 'ov-bars'), fd = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  bk.forEach((x, i) => { const col = el('div', x.n ? (i === DAYS - 1 ? 't' : '') : 'z'), b = el('i'); col.dataset.tip = fd(x.d) + ' · ' + x.n; b.style.height = x.n ? Math.max(10, Math.round(x.n / mx * 100)) + '%' : '2px'; col.appendChild(b); bars.appendChild(col); });
  const ax = el('div', 'ov-axis'); ax.append(el('span', null, fd(bk[0].d)), el('span', null, 'Today')); ch.append(bars, ax); cc.appendChild(ch);
  pane.appendChild(grid);
}

// ---- members
async function adMembers(pane, selId) {
  adm.tid = null; pane.textContent = ''; pane.appendChild(adSkel(4));
  if (!adm.mv) adm.mv = window.matchMedia('(min-width: 861px)').matches ? 'table' : 'grid';
  let users = [], filter = 'all', cur = selId || '', curTab = 'profile';
  const fetchUsers = async () => { const { data, error } = await sb.from('profiles').select('*').order('created_at'); if (error) { toast('Could not load members: ' + (error.message || 'unknown error'), 'err'); return; } users = data || []; };
  await fetchUsers();
  const wrap = el('div', 'mb'), listV = el('div', 'mb-list'), ed = el('div', 'mb-detail hide'); wrap.append(listV, ed); pane.textContent = ''; pane.appendChild(wrap);
  let sort = 'new', order = [];
  const isStaffU = u => u.is_admin || u.is_bug_tester;
  const statusOf = u => isCurrentlyBanned(u) ? ['Banned', 'ban'] : u.under_review ? ['Review', 'warn'] : u.notice_kind === 'warning' ? ['Warned', 'warn'] : u.is_admin ? ['Admin', 'acc'] : u.is_bug_tester ? ['Tester', 'acc'] : u.is_hidden ? ['Hidden', ''] : null;
  const stats = el('div', 'mb-stats'), tools = el('div', 'mb-tools'), chips = el('div', 'ad-chips'), grid = el('div', 'mb-grid');
  const search = el('input', 'ad-in ad-search'); search.placeholder = 'Search by name or @handle…';
  const sel = el('select', 'ad-in'); [['new', 'Newest first'], ['old', 'Oldest first'], ['az', 'A to Z'], ['posts', 'Most posts']].forEach(([v, l]) => { const o = el('option', null, l); o.value = v; sel.appendChild(o); });
  tools.append(search, sel, adSeg([['table', 'Table'], ['grid', 'Cards']], adm.mv, v => { adm.mv = v; draw(); })); listV.append(stats, tools, chips, grid);
  search.oninput = () => draw(); sel.onchange = () => { sort = sel.value; draw(); };
  const FIL = [['all', 'All', () => true], ['banned', 'Banned', isCurrentlyBanned], ['verified', 'Verified', u => getVerifyType(u) !== 'none'], ['staff', 'Staff', isStaffU], ['hidden', 'Hidden', u => !!u.is_hidden]];
  const postN = u => posts.filter(x => x.user_id === u.id && !x.parent_id).length;
  const memberTable = arr => {
    const t = el('table', 'adx-tbl'), hd = el('thead'), hr = el('tr'), tb = el('tbody');
    [['Member', ''], ['Status', ''], ['Posts', 'c-posts num'], ['Followers', 'c-fol num'], ['Joined', 'c-join']].forEach(([l, c]) => { const th = el('th', c, l); th.scope = 'col'; hr.appendChild(th); });
    hd.appendChild(hr);
    arr.forEach(u => {
      const tr = el('tr', 'adx-trow'), go = () => { Route.hash = '#/admin/members/' + u.id; }; tr.tabIndex = 0; tr.onclick = go; tr.onkeydown = e => { if (e.key === 'Enter') go(); };
      const c1 = el('td', 'adx-who'), av = avatar(u); av.onclick = null; const tx = el('div', 'adx-who-t'), nm = el('div', 'adx-who-n'); nm.appendChild(el('span', null, u.display_name)); const vb = verifyBadgeEl(u); if (vb) nm.appendChild(vb);
      tx.append(nm, el('small', null, '@' + u.handle)); c1.append(av, tx);
      const c2 = el('td'), tg = statusOf(u); c2.appendChild(tg ? adTag(tg[0], tg[1]) : el('span', 'ad-st', 'Active'));
      tr.append(c1, c2, el('td', 'c-posts num', String(postN(u))), el('td', 'c-fol num', String(follows.filter(x => x.followee === u.id).length)),
        el('td', 'c-join ad-m', u.created_at ? new Date(u.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : ''));
      tb.appendChild(tr);
    });
    t.append(hd, tb); return t;
  };
  function draw() {
    stats.textContent = ''; chips.textContent = ''; grid.textContent = '';
    [[users.length, 'Members'], [users.filter(FIL[2][2]).length, 'Verified'], [users.filter(isStaffU).length, 'Staff'], [users.filter(isCurrentlyBanned).length, 'Banned']].forEach(([n, l]) => { const d = el('div'); d.append(el('b', null, String(n)), el('span', null, l)); stats.appendChild(d); });
    FIL.forEach(([k, l, f]) => { const c = el('button', 'ad-chip' + (k === filter ? ' on' : ''), l + ' ' + users.filter(f).length); c.type = 'button'; c.onclick = () => { filter = k; draw(); }; chips.appendChild(c); });
    const q = search.value.trim().toLowerCase(), f = FIL.find(x => x[0] === filter)[2];
    const arr = users.filter(u => f(u) && (!q || ((u.handle || '') + ' ' + (u.display_name || '')).toLowerCase().includes(q)));
    arr.sort(sort === 'old' ? (p, q2) => new Date(p.created_at) - new Date(q2.created_at) : sort === 'az' ? (p, q2) => (p.display_name || '').localeCompare(q2.display_name || '') : sort === 'posts' ? (p, q2) => postN(q2) - postN(p) : (p, q2) => new Date(q2.created_at) - new Date(p.created_at));
    order = arr.map(u => u.id);
    if (!arr.length) { grid.appendChild(adEmpty('No members match', 'Try a different search or filter.')); return; }
    if (adm.mv === 'table') { grid.className = 'adx-tblwrap'; grid.appendChild(memberTable(arr)); return; }
    grid.className = 'mb-grid';
    arr.forEach(u => {
      const c = el('button', 'mb-card'); c.type = 'button';
      const bn = el('div', 'mb-card-b'); if (u.banner_url) bn.style.backgroundImage = `url("${u.banner_url}")`; else bn.style.background = 'linear-gradient(135deg, ' + (u.color || '#38bdf8') + '66, rgba(var(--accent-rgb), .08))';
      const av = avatar(u); av.onclick = null; const nm = el('div', 'mb-card-n'); nm.appendChild(el('span', null, u.display_name)); const vb = verifyBadgeEl(u); if (vb) nm.appendChild(vb);
      const ft = el('div', 'mb-card-f'); ft.append(el('span', null, postN(u) + ' posts'), el('span', null, follows.filter(x => x.followee === u.id).length + ' followers')); const tg = statusOf(u); if (tg) ft.appendChild(adTag(tg[0], tg[1]));
      c.append(bn, av, nm, el('small', null, '@' + u.handle), ft); c.onclick = () => { Route.hash = '#/admin/members/' + u.id; }; grid.appendChild(c);
    });
  }
  adm.select = id => { cur = id || ''; const has = !!cur && users.some(x => x.id === cur); listV.classList.toggle('hide', has); ed.classList.toggle('hide', !has); if (has) { form(cur); window.scrollTo(0, 0); } else draw(); };
  async function refresh() { await fetchUsers(); draw(); if (cur) form(cur); load(); }

  function form(uid) {
    ed.textContent = ''; const u = users.find(x => x.id === uid);
    if (!u) { ed.appendChild(adEmpty('Select a member', 'Edit their profile, verification, username and moderation status.')); return; }
    const self = u.id === me.id, wasBan = isCurrentlyBanned(u), wasRev = !!u.under_review && !wasBan;
    const S = { name: u.display_name || '', handle: u.handle || '', bio: u.bio || '', location: u.location || '', website: u.website || '', color: /^#[0-9a-fA-F]{6}$/.test((u.color || '').trim()) ? (u.color || '').trim().toLowerCase() : '#38bdf8', avatar_shape: ['circle', 'rounded', 'square'].includes((u.avatar_shape || '').trim().toLowerCase()) ? (u.avatar_shape || '').trim().toLowerCase() : 'circle', avatar_url: u.avatar_url || '', banner_url: u.banner_url || '', avFile: null, avPreview: '', avRemove: false, bnFile: null, bnPreview: '', bnRemove: false,
      badge: u.badge || '', vt: getVerifyType(u), aff: u.affiliated_handle || '', bt: u.is_bug_tester ? 'yes' : 'no', hid: u.is_hidden ? 'hidden' : 'visible',
      status: wasBan ? 'ban' : wasRev ? 'review' : 'good', reason: wasBan ? (u.ban_reason || '') : wasRev ? (u.notice_text || '') : '', dur: wasBan ? (u.banned_until ? 'keep' : 'perm') : '24h', n: '3', unit: 'days', abs: '', unban: '', withdraw: false };
    const root = el('div', 'ad-ed ed2'), nav = el('div', 'mb-nav'), oi = order.indexOf(u.id);
    const grid = el('div', 'ed2-grid'), rail = el('aside', 'ed2-rail'), main = el('div', 'ed2-main');
    const secD = (sec, d) => { sec.children[0].after(el('p', 'ed2-desc', d)); return sec; };
    const go = d => { const t = order[oi + d]; if (t) Route.hash = '#/admin/members/' + t; };
    const pv = adBtn('‹', 'ghost', () => go(-1)), nx = adBtn('›', 'ghost', () => go(1)); pv.disabled = oi <= 0; nx.disabled = oi < 0 || oi >= order.length - 1; pv.title = 'Previous member'; nx.title = 'Next member';
    nav.append(adBtn('← All members', 'ghost', () => { Route.hash = '#/admin/members'; }), el('span', 'mb-sp'), pv, nx); root.appendChild(nav);
    const hero = el('div', 'ad-hero'), av = avatar(u); av.onclick = null;
    const hn = el('div', 'ad-hero-n'); hn.appendChild(el('span', null, u.display_name)); const vb = verifyBadgeEl(u); if (vb) hn.appendChild(vb);
    const tags = el('div', 'ad-tags');
    if (u.is_admin) tags.appendChild(adTag('Admin', 'acc')); if (u.is_bug_tester) tags.appendChild(adTag('Bug tester', 'acc')); if (u.is_hidden) tags.appendChild(adTag('Hidden'));
    if (wasBan) tags.appendChild(adTag(u.banned_until ? 'Banned until ' + fmtDT(u.banned_until) : 'Permanently banned', 'ban'));
    if (wasRev) tags.appendChild(adTag('Under review', 'warn')); if (u.notice_kind === 'warning') tags.appendChild(adTag('Warning not acknowledged', 'warn'));
    if (u.created_at) tags.appendChild(adTag('Joined ' + new Date(u.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })));
    const hb = el('div', 'ad-hero-b'); if (u.banner_url) hb.style.backgroundImage = `url("${u.banner_url}")`; else hb.style.background = 'linear-gradient(135deg, ' + (u.color || '#38bdf8') + '55, rgba(var(--accent-rgb), .08))';
    const ht = el('div', 'ad-hero-t'), hbody = el('div', 'ad-hero-body'), fs = el('div', 'ad-hero-s'); ht.append(hn, el('small', null, '@' + u.handle), tags); hbody.append(av, ht);
    [[posts.filter(x => x.user_id === u.id && !x.parent_id).length, 'Posts'], [follows.filter(x => x.followee === u.id).length, 'Followers'], [follows.filter(x => x.follower === u.id).length, 'Following']].forEach(([n, l]) => { const d = el('div'); d.append(el('b', null, String(n)), el('span', null, l)); fs.appendChild(d); });
    hero.append(hb, hbody, fs); rail.appendChild(hero);
    const TABS = [
      ['profile', 'Profile'],
      ['access', 'Badges & Access'],
      ['mod', 'Moderation'],
      ['posts', 'Posts'],
      ['modhistory', 'Moderation History']
    ];
    const panes = {}, tabBtns = {}, tabBar = el('div', 'mb-tabs');
    tabBar.setAttribute('role', 'tablist');
    tabBar.setAttribute('aria-label', 'Member editor sections');
    const validTabKeys = new Set(TABS.map(([k]) => k));
    if (!validTabKeys.has(curTab)) curTab = 'profile';
    TABS.forEach(([k, l], idx) => {
      const pane = el('div', 'mb-pane');
      pane.id = 'ed2Pane_' + k;
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', 'ed2Tab_' + k);
      panes[k] = pane;
      const tb = el('button', null, l);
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
    rail.appendChild(tabBar);
    TABS.forEach(([k]) => main.appendChild(panes[k]));
    grid.append(rail, main);
    root.appendChild(grid);
    const MOD_HISTORY_FILTERS = [
      ['all', 'All', null],
      ['bans_warnings', 'Bans & Warnings', ['ban', 'restore', 'warning', 'under_review']],
      ['account_status', 'Account Status', ['hidden', 'unhidden', 'unhid']],
      ['access_verification', 'Access & Verification', ['bug_tester_on', 'bug_tester_off', 'verification']],
      ['profile_changes', 'Profile Changes', ['profile_edit', 'profile.update', 'reset_profile']],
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

    const kv = el('div', 'mb-kv'); [['Joined', u.created_at ? fmtDT(u.created_at) : 'Unknown'], ['User ID', u.id], ['Bio', u.bio || 'No bio']].forEach(([k, v]) => { const d = el('div'); d.append(el('span', null, k), el('b', null, v)); kv.appendChild(d); });
    let syncProfilePreview = () => {};
    const buildMediaAndPreview = () => {
      const revUrls = [];
      const makeFilePreview = (file, prev) => {
        if (prev && prev.startsWith('blob:')) { try { URL.revokeObjectURL(prev); } catch (e) {} }
        if (!file) return '';
        const url = URL.createObjectURL(file);
        revUrls.push(url);
        return url;
      };
      const pvCard = el('div', 'ad2-pv-card');
      const pvBn = el('div', 'ad2-pv-banner');
      const pvBnEmpty = el('span', 'ad2-pv-empty-tag', 'No banner');
      pvBn.appendChild(pvBnEmpty);
      const pvBody = el('div', 'ad2-pv-body');
      const pvTop = el('div', 'ad2-pv-top');
      const pvAv = el('div', 'ad2-pv-av');
      const pvMeta = el('div', 'ad2-pv-meta');
      const pvName = el('b');
      const pvHandle = el('small');
      pvMeta.append(pvName, pvHandle);
      pvTop.append(pvAv, pvMeta);
      const pvBio = el('div', 'ad2-pv-bio');
      const pvSub = el('div', 'ad2-pv-sub');
      pvBody.append(pvTop, pvBio, pvSub);
      pvCard.append(pvBn, pvBody);

      const avInput = el('input', 'ad2-file-in'); avInput.type = 'file'; avInput.accept = 'image/*';
      const avThumb = el('div', 'ad2-media-thumb-av');
      const avStatus = el('div', 'ad-m');
      const avPickBtn = adBtn('Upload avatar', 'ghost', () => avInput.click());
      const avRemBtn = adBtn('Remove avatar', 'danger', () => {
        S.avFile = null;
        if (S.avPreview && S.avPreview.startsWith('blob:')) { try { URL.revokeObjectURL(S.avPreview); } catch (e) {} }
        S.avPreview = '';
        S.avRemove = true;
        avInput.value = '';
        syncProfilePreview();
        recompute();
      });
      const avUndoBtn = adBtn('Keep current', 'ghost', () => {
        S.avFile = null;
        if (S.avPreview && S.avPreview.startsWith('blob:')) { try { URL.revokeObjectURL(S.avPreview); } catch (e) {} }
        S.avPreview = '';
        S.avRemove = false;
        avInput.value = '';
        syncProfilePreview();
        recompute();
      });
      avInput.onchange = () => {
        const f = avInput.files && avInput.files[0];
        if (!f) return;
        if (!f.type.startsWith('image/') || f.size > 3e6) {
          avInput.value = '';
          toast('Image under 3MB only', 'err');
          return;
        }
        S.avFile = f;
        S.avRemove = false;
        S.avPreview = makeFilePreview(f, S.avPreview);
        syncProfilePreview();
        recompute();
      };
      const avBox = el('div', 'ad2-media-box');
      const avHead = el('h4'); avHead.append(el('span', null, 'Profile picture'));
      const avRow = el('div', 'ad2-media-row');
      const avInfo = el('div'); avInfo.append(avStatus, el('div', 'ad-hint', 'PNG, JPG, GIF or WebP up to 3 MB. Uploaded on save.'));
      avRow.append(avThumb, avInfo);
      const avActs = el('div', 'ad2-media-acts'); avActs.append(avPickBtn, avRemBtn, avUndoBtn);
      avBox.append(avHead, avInput, avRow, avActs);

      const bnInput = el('input', 'ad2-file-in'); bnInput.type = 'file'; bnInput.accept = 'image/*';
      const bnThumb = el('div', 'ad2-media-thumb-bn');
      const bnStatus = el('div', 'ad-m');
      const bnPickBtn = adBtn('Upload banner', 'ghost', () => bnInput.click());
      const bnRemBtn = adBtn('Remove banner', 'danger', () => {
        S.bnFile = null;
        if (S.bnPreview && S.bnPreview.startsWith('blob:')) { try { URL.revokeObjectURL(S.bnPreview); } catch (e) {} }
        S.bnPreview = '';
        S.bnRemove = true;
        bnInput.value = '';
        syncProfilePreview();
        recompute();
      });
      const bnUndoBtn = adBtn('Keep current', 'ghost', () => {
        S.bnFile = null;
        if (S.bnPreview && S.bnPreview.startsWith('blob:')) { try { URL.revokeObjectURL(S.bnPreview); } catch (e) {} }
        S.bnPreview = '';
        S.bnRemove = false;
        bnInput.value = '';
        syncProfilePreview();
        recompute();
      });
      bnInput.onchange = () => {
        const f = bnInput.files && bnInput.files[0];
        if (!f) return;
        if (!f.type.startsWith('image/') || f.size > 3e6) {
          bnInput.value = '';
          toast('Image under 3MB only', 'err');
          return;
        }
        S.bnFile = f;
        S.bnRemove = false;
        S.bnPreview = makeFilePreview(f, S.bnPreview);
        syncProfilePreview();
        recompute();
      };
      const bnBox = el('div', 'ad2-media-box');
      const bnHead = el('h4'); bnHead.append(el('span', null, 'Profile banner'));
      const bnInfo = el('div'); bnInfo.append(bnStatus, el('div', 'ad-hint', 'Wide image recommended, up to 3 MB. Uploaded on save.'));
      const bnActs = el('div', 'ad2-media-acts'); bnActs.append(bnPickBtn, bnRemBtn, bnUndoBtn);
      bnBox.append(bnHead, bnInput, bnThumb, bnInfo, bnActs);

      const mediaGrid = el('div', 'ad2-media-grid');
      mediaGrid.append(avBox, bnBox);

      syncProfilePreview = () => {
        const accent = /^#[0-9a-f]{6}$/i.test((S.color || '').trim()) ? (S.color || '').trim().toLowerCase() : '#38bdf8';
        const shape = ['circle', 'rounded', 'square'].includes(String(S.avatar_shape || '').toLowerCase()) ? String(S.avatar_shape).toLowerCase() : 'circle';
        const effAv = S.avFile ? S.avPreview : (S.avRemove ? '' : (S.avatar_url || ''));
        const effBn = S.bnFile ? S.bnPreview : (S.bnRemove ? '' : (S.banner_url || ''));
        const dispN = (S.name || '').trim() || u.display_name || 'Member';
        const dispH = ((S.handle || '').trim().replace(/^@+/, '') || u.handle || 'user');

        pvAv.dataset.shape = shape;
        avThumb.dataset.shape = shape;
        if (effAv) {
          pvAv.style.backgroundImage = `url("${effAv}")`;
          pvAv.style.backgroundColor = '';
          pvAv.textContent = '';
          avThumb.style.backgroundImage = `url("${effAv}")`;
          avThumb.style.backgroundColor = '';
          avThumb.textContent = '';
        } else {
          const init = dispN.charAt(0).toUpperCase() || '?';
          pvAv.style.backgroundImage = '';
          pvAv.style.background = DEFAULT_AVATAR;
          pvAv.textContent = '';
          avThumb.style.backgroundImage = '';
          avThumb.style.background = DEFAULT_AVATAR;
          avThumb.textContent = '';
        }
        if (effBn) {
          pvBn.style.backgroundImage = `url("${effBn}")`;
          pvBn.style.background = '';
          pvBnEmpty.style.display = 'none';
          bnThumb.style.backgroundImage = `url("${effBn}")`;
          bnThumb.style.background = '';
          bnThumb.textContent = '';
        } else {
          pvBn.style.backgroundImage = '';
          pvBn.style.background = `linear-gradient(135deg, ${accent}55, rgba(var(--accent-rgb), .08))`;
          pvBnEmpty.style.display = '';
          bnThumb.style.backgroundImage = '';
          bnThumb.style.background = `linear-gradient(135deg, ${accent}33, rgba(var(--accent-rgb), .06))`;
          bnThumb.textContent = 'No banner set';
        }
        pvName.textContent = dispN;
        pvHandle.textContent = '@' + dispH;
        pvBio.textContent = (S.bio || '').trim() || 'No bio set.';
        const parts = [];
        if ((S.location || '').trim()) parts.push('Location: ' + (S.location || '').trim());
        if ((S.website || '').trim()) parts.push('Website: ' + (S.website || '').trim());
        parts.push('Shape: ' + shape);
        pvSub.textContent = parts.join(' · ');

        avStatus.textContent = S.avFile ? ('New file selected: ' + S.avFile.name) : S.avRemove ? 'Will remove avatar on save' : (S.avatar_url ? 'Current avatar set' : 'Using the default picture');
        avRemBtn.disabled = !effAv && !S.avFile;
        avUndoBtn.style.display = (S.avFile || S.avRemove) ? '' : 'none';

        bnStatus.textContent = S.bnFile ? ('New file selected: ' + S.bnFile.name) : S.bnRemove ? 'Will remove banner on save' : (S.banner_url ? 'Current banner set' : 'No banner set');
        bnRemBtn.disabled = !effBn && !S.bnFile;
        bnUndoBtn.style.display = (S.bnFile || S.bnRemove) ? '' : 'none';
      };
      syncProfilePreview();
      return { pvCard, mediaGrid };
    };
    const { pvCard, mediaGrid } = buildMediaAndPreview();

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
    const gStyle = el('div', 'ad-grid'); gStyle.append(adField('Avatar shape', shapeSeg));
    panes.profile.appendChild(secD(adSec('Live profile preview', pvCard), 'Preview updates as you edit fields, shape, avatar or banner.'));
    panes.profile.appendChild(secD(adSec('Profile media', mediaGrid), 'Upload replacement images into your admin storage folder or remove existing media.'));
    panes.profile.appendChild(secD(adSec('Identity', g1, fBio, gLocWeb, gStyle), 'How this person appears across Drafts.')); panes.profile.appendChild(adSec('Account', kv));

    const inBadge = el('input', 'ad-in'); inBadge.value = S.badge; inBadge.maxLength = 20; inBadge.placeholder = 'e.g. Mod, VIP'; inBadge.oninput = () => { S.badge = inBadge.value; recompute(); };
    const inAff = el('input', 'ad-in'); inAff.value = S.aff; inAff.placeholder = 'org_handle (optional)'; inAff.oninput = () => { S.aff = inAff.value; recompute(); };
    const g2 = el('div', 'ad-grid'); g2.append(adField('Role / title badge', inBadge), adField('Affiliated with', adAt(inAff)));
    const sec2 = adSec('Badges & visibility', g2, adField('Verification', adSeg([['none', 'None'], ['blue', 'Blue'], ['gold', 'Gold']], S.vt, v => { S.vt = v; recompute(); })));
    if (!u.is_admin) sec2.appendChild(adField('Bug tester', adSeg([['no', 'Off'], ['yes', 'Bug tester']], S.bt, v => { S.bt = v; recompute(); }), 'Can use bug tickets, no admin access.'));
    sec2.appendChild(adField('Visibility', adSeg([['visible', 'Visible'], ['hidden', 'Hidden']], S.hid, v => { S.hid = v; recompute(); }), 'Hidden accounts look like they don’t exist to everyone but admins and the owner.'));
    panes.access.appendChild(secD(sec2, 'Verification, titles, tester access and whether the account can be seen.'));

    let pReason, pDur, pUnban, pWithdraw, lblReason, taReason, chipsEl, customEl, preview;
    const sec3 = adSec('Moderation');
    if (self) sec3.appendChild(el('div', 'ad-m', 'You can’t warn or ban your own account.'));
    else {
      sec3.appendChild(adSeg([['good', 'Good standing', '#22c55e'], ['warn', 'Warning', '#fbbf24'], ['review', 'Review', '#a78bfa'], ['ban', 'Ban', '#ef4444']], S.status, v => { S.status = v; syncMod(); recompute(); }));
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
    function leave() { const { p } = buildPatch(); if (!Object.keys(p).length) { Route.hash = '#/admin/members'; return; } adConfirm('Discard unsaved changes?', 'Your edits to @' + u.handle + ' have not been saved.', 'Discard', true, () => { Route.hash = '#/admin/members'; }); }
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
    const bar = el('div', 'ad-chips'); bar.style.marginTop = '0';
    [['open', 'Open'], ['resolved', 'Resolved']].forEach(([k, l]) => { const c = el('button', 'ad-chip' + (adm.rf === k ? ' on' : ''), l + ' ' + all.filter(r => !!r.resolved === (k === 'resolved')).length); c.type = 'button'; c.onclick = () => { adm.rf = k; adReports(pane, true); }; bar.appendChild(c); });
    frag.appendChild(bar);
    const kind = r => (r.reason || '').split(':')[0];   // group by category, not by each reporter's note
    const inSt = all.filter(r => !!r.resolved === (adm.rf === 'resolved')), reasons = [...new Set(inSt.map(kind).filter(Boolean))];
    const missing = [...new Set(inSt.map(r => r.post_id).filter(id => id && !posts.some(x => x.id === id)))];
    const older = missing.length ? (await fetchPostsByIds(missing)).data : [];
    if (adm.rr !== 'all' && !reasons.includes(adm.rr)) adm.rr = 'all';
    if (reasons.length > 1) {
      const rb = el('div', 'ad-chips'); rb.style.marginTop = '0';
      [['all', 'All reasons'], ...reasons.map(x => [x, x])].forEach(([k, l]) => { const c = el('button', 'ad-chip' + (adm.rr === k ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { adm.rr = k; adReports(pane, true); }; rb.appendChild(c); });
      frag.appendChild(rb);
    }
    const rows = inSt.filter(r => adm.rr === 'all' || kind(r) === adm.rr), list = el('div', 'adx-list'); frag.appendChild(list);
    if (!rows.length) frag.appendChild(adEmpty(adm.rf === 'open' ? 'All clear' : 'Nothing resolved yet', adm.rf === 'open' ? 'No reports waiting for review.' : ''));
    rows.forEach(r => {
      const post = r.post_id && (posts.find(x => x.id === r.post_id) || older.find(x => x.id === r.post_id)), tp = r.profile_id && profilesById[r.profile_id];
      const c = el('div', 'ad-card'), h = el('div', 'ad-row'); h.append(adTag(r.post_id ? 'Post' : 'Profile', 'acc'), el('span', 'ad-t', r.reason), el('span', 'ad-m', ago(r.created_at))); c.appendChild(h);
      c.appendChild(el('div', 'ad-quote', post ? '“' + (post.body || '').slice(0, 220) + '”\n— @' + (post.profiles?.handle || '?') : tp ? '@' + tp.handle + ' (' + tp.display_name + ')' : 'This target is no longer available.'));
      c.appendChild(el('div', 'ad-m', 'Reported by ' + who(r.reporter_id)));
      const act = el('div', 'ad-act'), target = post ? post.user_id : r.profile_id;
      act.appendChild(adBtn('View', 'ghost', () => { if (post) openPostDetail(post.id); else if (tp) openProfile(tp.handle); }));
      if (target && profilesById[target]) act.appendChild(adBtn('Moderate user', 'ghost', () => openAdmin('members', target)));
      act.appendChild(adBtn(r.resolved ? 'Reopen' : 'Resolve', '', async () => { const { error: e0 } = await sb.from('reports').update({ resolved: !r.resolved }).eq('id', r.id); if (e0) return toast(e0.message || 'Could not update the report', 'err'); toast(r.resolved ? 'Report reopened' : 'Report resolved'); adReports(pane, true); }));
      if (post) {
        if (canAdminEditPost(post)) act.append(adBtn('Edit', 'ghost', () => openAdminPostEditor(post, () => adReports(pane, true))));
        act.append(adBtn('Delete post', 'danger', () => adConfirm('Delete this post?', 'The post is removed for everyone and this report is marked as resolved.', 'Delete post', true,
          async () => { const { error: e1 } = await sb.from('posts').delete().eq('id', post.id); if (e1) throw e1; const { error: e2 } = await sb.from('reports').update({ resolved: true }).eq('id', r.id); if (e2) toast('Post deleted, but the report could not be marked resolved', 'err'); else toast('Post deleted'); load(); adReports(pane, true); })));
      }
      c.appendChild(act); list.appendChild(c);
    });
  }
  pane.textContent = ''; pane.appendChild(frag); adTabs();
}

// ---- bug tickets (same card style as reports)
async function adTickets(pane, id) {
  adm.tid = null;
  const { data, error } = await sb.from('tickets').select('*').order('id', { ascending: false });
  pane.textContent = '';
  if (error) { pane.appendChild(adEmpty('Could not load tickets', error.message)); return; }
  const rows = data || [], lab = (a, v) => (a.find(x => x[0] === v) || [v, v])[1];
  const stK = { open: 'acc', progress: 'warn', resolved: 'ok', closed: 'mute' }, svK = { low: 'mute', high: 'hi', critical: 'ban' };
  const tags = r => { const w = el('span', 'ad-tags'); w.append(adTag(lab(TK_SEV, r.severity), svK[r.severity]), adTag(lab(TK_STATUS, r.status), stK[r.status])); return w; };
  const back = () => adBtn('← All tickets', 'ghost', () => openAdmin('tickets'));
  if (id === 'new') return form();
  const cur = id && rows.find(x => x.id === +id); if (cur) return detail(cur);
  list();

  function list() {
    const bar = el('div', 'ad-bar'), q = el('input', 'ad-in ad-search'); q.placeholder = 'Search tickets…'; q.value = adm.tq; q.style.maxWidth = '260px';
    const nb = adBtn('New ticket', '', () => openAdmin('tickets', 'new')); nb.style.marginLeft = 'auto'; bar.append(q, nb);
    const chips = el('div', 'ad-chips'), box = el('div', 'adx-list');
    [['all', 'All'], ...TK_STATUS].forEach(([k, l]) => { const n = k === 'all' ? rows.length : rows.filter(r => r.status === k).length; const c = el('button', 'ad-chip' + (adm.tf === k ? ' on' : ''), l + ' ' + n); c.type = 'button'; c.onclick = () => { adm.tf = k; pane.textContent = ''; list(); }; chips.appendChild(c); });
    const draw = () => {
      box.textContent = ''; const s = adm.tq.trim().toLowerCase();
      const vis = rows.filter(r => (adm.tf === 'all' || r.status === adm.tf) && (!s || (r.title + ' ' + (r.body || '')).toLowerCase().includes(s)));
      if (!vis.length) return box.appendChild(adEmpty(rows.length ? 'No matching tickets' : 'No tickets yet', rows.length ? 'Try another filter.' : 'Found a bug? Create the first one.'));
      vis.forEach(r => { const c = el('button', 'ad-card click'); c.type = 'button'; const h = el('div', 'ad-row'); h.append(el('span', 'ad-id', tkId(r.id)), el('span', 'ad-t', r.title), tags(r)); c.append(h, el('div', 'ad-m', who(r.reporter) + ' · ' + ago(r.created_at) + (r.assignee ? ' · assigned to ' + who(r.assignee) : ''))); c.onclick = () => openAdmin('tickets', r.id); box.appendChild(c); });
    };
    q.oninput = () => { adm.tq = q.value; draw(); }; pane.append(bar, chips, box); draw();
  }
  function form() {
    adm.tid = 'new';   // keeps realtime refreshes from wiping a half-written ticket
    const t = el('input', 'ad-in'); t.maxLength = 120; t.placeholder = 'Short summary of the bug';
    const sev = el('select', 'ad-in'); TK_SEV.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; o.selected = v === 'medium'; sev.appendChild(o); });
    const b = el('textarea', 'ad-in'); b.placeholder = 'What happened, what you expected, and how to reproduce it';
    const file = el('input', 'ad-in'); file.type = 'file'; file.accept = 'image/*'; const err = el('div', 'ad-prev bad');
    const go = adBtn('Submit ticket', '', async () => {
      if (t.value.trim().length < 3) { err.textContent = 'Add a short title (3+ characters).'; return; }
      go.disabled = true; let img = null; if (file.files[0]) { img = await upl(file.files[0]); if (!img) { go.disabled = false; return; } }
      const { data: d, error: e } = await sb.from('tickets').insert({ title: t.value.trim(), body: b.value.trim(), severity: sev.value, reporter: me.id, image_url: img }).select().single();
      if (e) { err.textContent = e.message; go.disabled = false; return; }
      toast('Ticket ' + tkId(d.id) + ' created'); refreshTicketCount(); openAdmin('tickets', d.id);
    });
    const bar = el('div', 'ad-bar'); bar.appendChild(back()); pane.append(bar, adSec('New ticket', adField('Title', t), adField('Severity', sev), adField('Details', b), adField('Screenshot (optional)', file), err, go));
  }
  function detail(r) {
    adm.tid = r.id; const bar = el('div', 'ad-bar'); bar.appendChild(back()); pane.appendChild(bar);
    const c = el('div', 'ad-card'), h = el('div', 'ad-row'); h.append(el('span', 'ad-id', tkId(r.id)), tags(r));
    const hd = el('h2', 'ad-title', r.title); c.append(h, hd, el('div', 'ad-m', 'Reported by ' + who(r.reporter) + ' · ' + fmtDT(r.created_at) + (r.assignee ? ' · assigned to ' + who(r.assignee) : '')), el('div', 'ad-quote', r.body || 'No details given.'));
    if (r.image_url) { const im = el('img', 'ad-img'); im.src = r.image_url; im.onclick = () => window.open(r.image_url, '_blank', 'noopener'); c.appendChild(im); }
    pane.appendChild(c);
    if (me.is_admin) {
      const sel = el('select', 'ad-in'); TK_STATUS.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; o.selected = v === r.status; sel.appendChild(o); });
      sel.onchange = async () => { const { error: e } = await sb.from('tickets').update({ status: sel.value, updated_at: new Date().toISOString() }).eq('id', r.id); if (e) return toast(e.message, 'err'); r.status = sel.value; refreshTicketCount(); toast('Marked ' + lab(TK_STATUS, sel.value).toLowerCase()); };
      const asg = el('select', 'ad-in'), o0 = el('option', null, 'Unassigned'); o0.value = ''; asg.appendChild(o0);
      Object.values(profilesById).filter(u => u.is_admin).forEach(u => { const o = el('option', null, '@' + u.handle); o.value = u.id; o.selected = u.id === r.assignee; asg.appendChild(o); });
      asg.onchange = async () => { const { error: e } = await sb.from('tickets').update({ assignee: asg.value || null, updated_at: new Date().toISOString() }).eq('id', r.id); if (e) return toast(e.message, 'err'); r.assignee = asg.value || null; toast(asg.value ? 'Assigned to ' + who(asg.value) : 'Unassigned'); };
      const g = el('div', 'ad-grid'); g.append(adField('Status', sel), adField('Assignee', asg));
      pane.appendChild(adSec('Manage', g, adBtn('Delete ticket', 'danger', () => adConfirm('Delete ticket ' + tkId(r.id) + '?', 'This also removes its comments.', 'Delete', true, async () => { const { error: e } = await sb.from('tickets').delete().eq('id', r.id); if (e) throw e; refreshTicketCount(); toast('Ticket deleted'); openAdmin('tickets'); }))));
    }
    const cm = adSec('Comments'); pane.appendChild(cm);
    (async function drawC() {
      const { data: cs } = await sb.from('ticket_comments').select('*').eq('ticket_id', r.id).order('id');
      cm.textContent = ''; cm.appendChild(el('h4', null, 'Comments'));
      (cs || []).forEach(x => { const w = el('div', 'ad-cm'); w.append(el('b', null, who(x.user_id)), el('span', 'ad-m', ' · ' + ago(x.created_at)), el('div', 'ad-cmt', x.body)); cm.appendChild(w); });
      if (!(cs || []).length) cm.appendChild(el('div', 'ad-m', 'No comments yet.'));
      const ta = el('textarea', 'ad-in'); ta.placeholder = 'Add a comment'; ta.style.marginTop = '12px';
      const post = adBtn('Comment', '', async () => { const v = ta.value.trim(); if (!v) return; post.disabled = true; const { error: e } = await sb.from('ticket_comments').insert({ ticket_id: r.id, body: v, user_id: me.id }); post.disabled = false; if (e) return toast(e.message, 'err'); drawC(); });
      post.style.marginTop = '8px'; cm.append(ta, post);
    })();
  }
}

// ---- activity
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
  ['acct', 'Accounts', ['profile_edit', 'reset_profile', 'verification', 'bug_tester_on', 'bug_tester_off', 'hidden', 'unhidden']], ['site', 'Site', ['maintenance_on', 'maintenance_off']]];
async function adActivity(pane) {
  adm.tid = null; adm.af = adm.af || 'all'; pane.textContent = ''; pane.appendChild(adSkel(4));
  const PAGE = 50, chips = el('div', 'ad-chips'), list = el('div', 'adx-list'), foot = el('div', 'adx-foot'); chips.style.marginTop = '0';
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
  if (maint.on) mb.append(adBtn('Save message', 'ghost', () => set(true)), adBtn('Turn off maintenance', '', () => set(false)));
  else mb.appendChild(adBtn('Turn on maintenance', '', () => adConfirm('Turn on maintenance mode?', 'Everyone except admins will be locked out until you turn it off.', 'Turn on', true, () => set(true))));
  const m = adSec('Maintenance mode', adTag(maint.on ? 'On' : 'Off', maint.on ? 'warn' : 'ok'), el('p', 'ad-m', 'Everyone except admins sees a maintenance screen. Admins keep full access and see a banner.'), adField('Message shown to users', msg), mb);
  m.querySelector('p').style.margin = '8px 0 12px';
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
  pane.textContent = ''; pane.append(m, a);
}

// ===== notifications, people search, who to follow, shortcuts =====
const NT_KEY = 'drafts_notif_seen';
let ntView = 0;
const ntSeen = () => { try { return +localStorage.getItem(NT_KEY) || 0; } catch (e) { return 0; } };
const ntMark = () => { try { localStorage.setItem(NT_KEY, String(Date.now())); } catch (e) {} };
function buildNotifsLocal() {
  const out = [], mine = new Set(posts.filter(p => p.user_id === me.id).map(p => p.id)), h = '@' + me.handle.toLowerCase();
  const T = x => (x ? new Date(x).getTime() : 0);
  likes.forEach(l => { const p = l.user_id !== me.id && mine.has(l.post_id) && posts.find(x => x.id === l.post_id); if (p) out.push({ k: 'like', u: l.user_id, p, t: T(l.created_at) }); });
  follows.forEach(f => { if (f.followee === me.id && f.follower !== me.id) out.push({ k: 'follow', u: f.follower, t: T(f.created_at) }); });
  posts.forEach(p => {
    if (p.user_id === me.id) return;
    const rt = getRepostOfId(p), qt = getQuoteOfId(p), t = T(p.created_at);
    if (rt && mine.has(rt)) out.push({ k: 'repost', u: p.user_id, p: posts.find(x => x.id === rt), t });
    else if (qt && mine.has(qt)) out.push({ k: 'quote', u: p.user_id, p, t });
    else if (p.parent_id && mine.has(p.parent_id)) out.push({ k: 'reply', u: p.user_id, p, t });
    else if ((p.body || '').toLowerCase().includes(h)) out.push({ k: 'mention', u: p.user_id, p, t });
  });
  return out.filter(n => profilesById[n.u] && !isHiddenUser(n.u)).sort((a, b) => b.t - a.t);
}
function updateNotifBadge() {
  const b = $('notifCount'); if (!b || !me) return;
  try { if (!localStorage.getItem(NT_KEY)) ntMark(); } catch (e) {}
  const n = view.t === 'notifs' ? 0 : buildNotifs().filter(x => srvNotifOk ? x.unread : x.t > ntSeen()).length, changed = b.textContent !== String(n);
  b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('hide', !n);
  if (changed && n) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  updateTitle();
}
function updateTitle() {   // unread count in the browser tab
  const n = ['notifCount', 'dmCount'].reduce((a, id) => a + ($(id).classList.contains('hide') ? 0 : parseInt($(id).textContent, 10) || 0), 0);
  document.title = n ? '(' + n + ') Drafts' : 'Drafts';
}
let notifTab = 'all';
const NT_SVG = d => '<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const NT_TYPES = {
  like: [ICONS.heartFill, '244, 63, 94', 'liked your post'], repost: [ICONS.repost, '0, 186, 124', 'reposted your post'], quote: [ICONS.quote, 'var(--accent-rgb)', 'quoted your post'],
  reply: [ICONS.reply, 'var(--accent-rgb)', 'replied to your post'], mention: ['<b>@</b>', '251, 191, 36', 'mentioned you'],
  follow: [NT_SVG('<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>'), 'var(--accent-rgb)', 'followed you']
};
function renderNotifs(feed, tabs, topbar) {
  pageHead('Notifications', '', false);
  addTabs([['all', 'All'], ['verified', 'Verified'], ['mention', 'Mentions']], notifTab, k => { notifTab = k; render(); });
  const all = buildNotifs();
  const isNew = n => srvNotifOk ? ntFresh.has(n.id) : n.t > ntView;
  const list = all.filter(n => notifTab === 'all' || (notifTab === 'mention' ? n.k === 'mention' || n.k === 'reply' : !!verifyBadgeEl(profilesById[n.u]))).slice(0, 100);
  // posts older than the loaded window are fetched once, then the list is redrawn
  const missing = [...new Set(list.filter(n => n.p && !posts.some(x => x.id === n.p.id)).map(n => String(n.p.id)))].filter(id => !threadTried.has('nt:' + id));
  if (missing.length) {
    missing.forEach(id => threadTried.add('nt:' + id));
    fetchPostsByIds(missing).then(r => { const fresh = r.data.filter(x => !posts.some(q => q.id === x.id) && !isHiddenUser(x.user_id)); fresh.forEach(x => { extraPosts.set(x.id, x); posts.push(x); }); posts.sort(byNewest); if (fresh.length && view.t === 'notifs') render(false); });
  }
  feed.textContent = '';
  if (!list.length) feed.appendChild(notifTab === 'all' ? emptyBox('Nothing to see here — yet', 'Likes, replies, reposts, mentions and follows show up here.') : emptyBox('Nothing to see here — yet', notifTab === 'verified' ? 'Activity from verified accounts shows up here.' : 'When someone mentions or replies to you, it shows up here.'));
  const rows = [], groups = new Map();
  list.forEach(n => {
    const full = (n.k === 'reply' || n.k === 'mention' || n.k === 'quote') && posts.find(x => x.id === n.p.id);
    if (full) return rows.push({ full, fresh: isNew(n) });
    const key = n.k + ':' + (n.p ? n.p.id : '');
    let g = groups.get(key);
    if (!g) { g = { n, users: [], fresh: false }; groups.set(key, g); rows.push(g); }
    if (!g.users.includes(n.u)) g.users.push(n.u);
    g.fresh = g.fresh || isNew(n);
  });
  rows.forEach(g => {
    if (g.full) { const node = postEl(g.full, { showReplyContext: true }); if (g.fresh) node.classList.add('new'); feed.appendChild(node); return; }
    const n = g.n, u = profilesById[g.users[0]], [icon, tone, txt] = NT_TYPES[n.k];
    const r = el('div', 'nt nt-' + n.k + (g.fresh ? ' new' : '')); r.tabIndex = 0;
    const ic = el('div', 'nt-ic'); ic.style.setProperty('--t', tone); ic.innerHTML = icon;
    const b = el('div', 'nt-b'), who = el('div', 'nt-who');
    g.users.slice(0, 8).forEach(id => who.appendChild(avatar(profilesById[id])));
    b.appendChild(who);
    const tx = el('div', 'nt-txt'); tx.appendChild(el('b', null, u.display_name));
    const rest = g.users.length - 1;
    tx.appendChild(document.createTextNode((rest ? ' and ' + rest + ' other' + (rest > 1 ? 's' : '') : '') + ' ' + txt));
    if (n.t) tx.appendChild(el('span', 'nt-time', ' · ' + ago(n.t)));
    b.appendChild(tx);
    const post = n.p && posts.find(x => x.id === n.p.id);
    if (post && (post.body || post.image_url)) b.appendChild(el('div', 'nt-snip', post.body || 'Photo'));
    r.append(ic, b);
    r.onclick = () => { if (n.k !== 'follow') openPostDetail(n.p.id); else if (g.users.length > 1) Route.hash = '#/profile/' + me.handle + '/followers'; else openProfile(u.handle); };
    feed.appendChild(r);
  });
  ntMark(); if (srvNotifOk && srvNotifs.some(r => !r.read_at)) sb.rpc('mark_notifications_read').then(() => loadNotifs()); updateNotifBadge();
}
const visibleUser = u => !isCurrentlyBanned(u) && !u.under_review && !(u.is_hidden && !me.is_admin && u.id !== me.id) && !isHiddenUser(u.id);
function followBtn(u) {
  const isF = amFollowing(u.id), b = el('button', isF ? 'btn-outline following' : 'btn-follow'); b.type = 'button';
  if (isF) b.append(el('span', 'f-on', 'Following'), el('span', 'f-off', 'Unfollow')); else b.textContent = 'Follow';
  b.onclick = async e => { e.stopPropagation(); b.disabled = true; await toggleFollow(u.id); };
  return b;
}
function personRow(u, withBio) {
  const r = el('div', 'pp'), t = el('div', 'pp-t'), top = el('div', 'pp-top'), names = el('div', 'pp-n'), nm = el('b');
  nm.appendChild(el('span', null, u.display_name));
  const vb = verifyBadgeEl(u); if (vb) nm.appendChild(vb);
  names.append(nm, el('small', null, '@' + u.handle)); top.appendChild(names);
  if (u.id !== me.id) top.appendChild(followBtn(u));
  t.appendChild(top);
  if (withBio && u.bio) { const bio = el('div', 'pp-bio'); rich(bio, u.bio, 'bio-link'); t.appendChild(bio); }
  r.append(avatar(u), t); r.onclick = () => openProfile(u.handle); return r;
}
function renderWhoToFollow() {
  const box = $('whoBox'); if (!box || !me) return;
  $('plusPromo').classList.toggle('hide', !!me.is_plus);
  const c = suggestedPeople(3);
  box.classList.toggle('hide', !c.length); box.textContent = ''; box.appendChild(el('h3', null, 'Who to follow')); c.forEach(u => box.appendChild(personRow(u)));
  const more = el('button', 'widget-more', 'Show more'); more.onclick = openExplore; box.appendChild(more);
}
document.addEventListener('keydown', e => {   // "/" focuses search, "n" starts a new post
  if (!me || e.metaKey || e.ctrlKey || e.altKey || $('appView').classList.contains('hide') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || document.querySelector('dialog[open], .modal-backdrop:not(.hide)')) return;
  if (e.key === '/') { e.preventDefault(); $('searchInput').focus(); } else if (e.key === 'n') { e.preventDefault(); openCompose(); }
});
document.addEventListener('click', e => {      // little pop on post action icons
  const s = e.target.closest('.post button, .detail-actions-bar button')?.querySelector('svg'); if (!s) return;
  s.classList.remove('pop'); void s.getBoundingClientRect(); s.classList.add('pop');
});

// ===== v6: announcements, mute/block, audit log =====
let annCur = null;
async function loadAnnouncement() {
  try { const { data } = await sb.from('announcements').select('*').eq('active', true).order('id', { ascending: false }).limit(1); annCur = (data && data[0]) || null; } catch (e) { annCur = null; }
  drawAnnouncement();
}
function drawAnnouncement() {
  let b = $('annBar');
  if (!b) { b = el('div', 'ann-bar hide'); b.id = 'annBar'; $('topbar').insertAdjacentElement('beforebegin', b); }
  let seen = ''; try { seen = localStorage.getItem('drafts_ann') || ''; } catch (e) {}
  if (!annCur || String(annCur.id) === seen) { b.className = 'ann-bar hide'; return; }
  b.className = 'ann-bar ' + (annCur.kind || 'info'); b.textContent = '';
  const x = el('button', null, 'Dismiss'); x.type = 'button';
  x.onclick = () => { try { localStorage.setItem('drafts_ann', String(annCur.id)); } catch (e) {} drawAnnouncement(); };
  b.append(el('span', null, annCur.body), x);
}
// mute / block (hides posts on both sides)
let myMutes = new Set(), myBlocks = new Set(), blockedMe = new Set();
let myWords = [], _wRe = [], _wSrc = '', srvNotifs = [], srvNotifOk = false;
const isHiddenUser = id => myMutes.has(id) || myBlocks.has(id) || blockedMe.has(id);
async function loadBlocks() {
  try {
    const { data, error } = await sb.from('user_blocks').select('*');
    if (!error && me) {
      myMutes = new Set(); myBlocks = new Set(); blockedMe = new Set();
      (data || []).forEach(r => { if (r.user_id === me.id) (r.kind === 'block' ? myBlocks : myMutes).add(r.target_id); else if (r.kind === 'block') blockedMe.add(r.user_id); });
    }
  } catch (e) {}
  try { const { data } = await sb.from('muted_words').select('word'); myWords = (data || []).map(r => r.word); } catch (e) { myWords = []; }
}
async function setBlock(id, kind) {
  const u = profilesById[id], h = u ? '@' + u.handle : 'this user';
  if (kind === 'block' && !await confirmX('Block ' + h + '?', 'You won’t see each other’s posts, and you’ll stop following them.', 'Block', true)) return;
  const { error } = await sb.from('user_blocks').upsert({ user_id: me.id, target_id: id, kind }, { onConflict: 'user_id,target_id' });
  if (error) return toast(error.message, 'err');
  if (kind === 'block') await sb.from('follows').delete().match({ follower: me.id, followee: id });
  toast((kind === 'block' ? 'Blocked ' : 'Muted ') + h); load();
}
async function clearBlock(id) {
  const { error } = await sb.from('user_blocks').delete().match({ user_id: me.id, target_id: id });
  if (error) return toast(error.message, 'err'); await load();
}
function openBlocked() {
  const d = makeDlg('blkD'), box = el('div', 'int-box');
  const h = el('div', 'int-head'); h.appendChild(el('strong', null, 'Muted & blocked'));
  const x = el('button', 'icon-close'); x.innerHTML = TK_X; x.onclick = () => d.close(); h.appendChild(x);
  box.appendChild(h);
  const rows = [...[...myMutes].map(i => [i, 'Unmute', 'Muted']), ...[...myBlocks].map(i => [i, 'Unblock', 'Blocked'])];
  if (!rows.length) box.appendChild(el('p', 'int-sub', 'You haven’t muted or blocked anyone.'));
  rows.forEach(([id, act, st]) => {
    const u = profilesById[id], r = el('div', 'blk-row'), t = el('div');
    t.append(el('b', null, u ? u.display_name : 'Unknown'), el('div', 'tk-m', (u ? '@' + u.handle + ' · ' : '') + st));
    const b = el('button', 'tk-btn ghost', act); b.type = 'button'; b.onclick = async () => { await clearBlock(id); openBlocked(); };
    r.append(t, b); box.appendChild(r);
  });
  buildWordsSection(box);
  d.appendChild(box); d.showModal();
}

// audit action labels (used by the admin Activity tab)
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
  hidden: 'hid the account of',
  unhidden: 'restored visibility for',
  maintenance_on: 'turned maintenance mode on',
  maintenance_off: 'turned maintenance mode off',
  'post.edit_body': 'edited the body of a post by'
};
// installable app

// ===== v7: maintenance mode + site tab =====
let maint = { on: false, msg: '' }, maintLogin = false, maintBlocked = false;
async function loadMaint() {
  try { const { data } = await sb.from('site_state').select('*').eq('id', 1).maybeSingle(); if (data) maint = { on: !!data.maintenance, msg: data.maintenance_msg || '' }; } catch (e) {}
  applyMaint();
}
function applyMaint() {
  const admin = !!(me && me.is_admin);
  const block = maint.on && !admin && !(maintLogin && !me);
  $('maintView').classList.toggle('hide', !block);
  $('maintMsgBox').classList.toggle('hide', !maint.msg); $('maintMsgTxt').textContent = maint.msg;
  $('maintAdmin').classList.toggle('hide', !!me); $('maintLogout').classList.toggle('hide', !me);
  let b = $('maintBar');
  if (maint.on && admin) {
    if (!b) { b = el('div', 'ann-bar important'); b.id = 'maintBar'; $('topbar').insertAdjacentElement('beforebegin', b); }
    b.className = 'ann-bar important'; b.textContent = '';
    const off = el('button', null, 'Turn off'); off.type = 'button'; off.onclick = async () => { if (confirm('Turn off maintenance mode and let everyone back in?')) await setMaintenance(false, maint.msg); };
    b.append(el('span', null, 'Maintenance mode is on. Everyone except admins sees a maintenance screen.'), off);
  } else if (b) b.className = 'ann-bar hide';
  const was = maintBlocked; maintBlocked = block;
  if (was && !block && me) { if (!booted) boot(me.id); else load(); }
}
async function setMaintenance(on, msg) {
  const { data, error } = await sb.from('site_state').update({ maintenance: on, maintenance_msg: msg || '', updated_at: new Date().toISOString(), updated_by: me.id }).eq('id', 1).select();
  if (error) { toast(error.message, 'err'); return false; }
  if (!data || !data.length) { toast('Couldn’t save. Did you run update7.sql?', 'err'); return false; }
  toast(on ? 'Maintenance mode is on' : 'Maintenance mode is off'); await loadMaint(); return true;
}
$('maintAdmin').onclick = () => { maintLogin = true; applyMaint(); };
$('maintLogout').onclick = async () => { await logoutUser(); maintLogin = false; applyMaint(); };

loadMaint(); setInterval(loadMaint, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadMaint(); });
window.addEventListener('focus', loadMaint);
sb.channel('maint').on('postgres_changes', { event: '*', schema: 'public', table: 'site_state' }, () => loadMaint()).subscribe();

// ===== install helper =====
async function openInstall() {
  const d = makeDlg('insD'), box = el('div', 'int-box');
  const h = el('div', 'int-head'); h.appendChild(el('strong', null, 'Install Drafts'));
  const x = el('button', 'icon-close'); x.innerHTML = TK_X; x.onclick = () => d.close(); h.appendChild(x);
  box.append(h, el('p', 'int-sub', 'Checks whether this browser can install Drafts as an app.'));
  const list = el('div'); box.appendChild(list); d.appendChild(box); d.showModal();
  const row = (ok, t, sub) => { const r = el('div', 'blk-row'), w = el('div'); w.appendChild(el('b', null, (ok === true ? '✓ ' : ok === false ? '✗ ' : '• ') + t)); if (sub) w.appendChild(el('div', 'tk-m', sub)); r.appendChild(w); list.appendChild(r); };
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { row(true, 'Already installed', 'You’re using Drafts as an app.'); return; }
  row(window.isSecureContext, 'Secure connection (https)', window.isSecureContext ? '' : 'Installing only works on https:// sites.');
  let ok = false, msg = '';
  try {
    const link = document.querySelector('link[rel="manifest"]');
    const u = new URL(link.getAttribute('href'), document.baseURI);
    const r = await fetch(u, { cache: 'no-store' });
    if (!r.ok) throw new Error('manifest.json not found (HTTP ' + r.status + ')');
    const m = await r.json(), miss = [];
    for (const ic of m.icons || []) { try { const ir = await fetch(new URL(ic.src, u), { cache: 'no-store' }); if (!ir.ok) miss.push(ic.src + ' (HTTP ' + ir.status + ')'); } catch (e) { miss.push(ic.src); } }
    if (miss.length) msg = 'Icon files missing: ' + miss.join(', '); else ok = true;
  } catch (e) { msg = e.message || 'Could not read manifest.json'; }
  row(ok, 'Manifest and icons', msg);
  let swOk = false, swMsg = 'Not supported in this browser.';
  if ('serviceWorker' in navigator) {
    try { const reg = await navigator.serviceWorker.getRegistration(); swOk = !!(reg && (reg.active || reg.installing || reg.waiting)); swMsg = swOk ? '' : 'Not registered. Make sure sw.js is uploaded next to index.html, then reload.'; } catch (e) { swMsg = e.message; }
  }
  row(swOk, 'Service worker', swMsg);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (window.__ip) {
    const b = el('button', 'tk-btn', 'Install now'); b.type = 'button'; b.style.marginTop = '14px';
    b.onclick = async () => { window.__ip.prompt(); try { await window.__ip.userChoice; } catch (e) {} window.__ip = null; d.close(); };
    box.appendChild(b);
  } else if (ios) {
    row(null, 'On iPhone', 'Open this page in Safari, tap the Share button, then “Add to Home Screen”.');
  } else {
    row(null, 'Browser hasn’t offered the install yet', 'Open the browser menu and look for “Install app” or “Add to Home Screen”. In-app browsers (Discord, Instagram) can’t install apps, so open the link in Chrome or Safari.');
  }
}

// ===== official account: no post limit + changelog posts =====
const isOfficial = u => !!u && (u.handle || '').toLowerCase() === 'drafts';
const maxLen = u => u && u.is_plus ? 1000 : 500;
const clState = { inline: false, modal: false };
function setCl(modal, on) {
  clState[modal ? 'modal' : 'inline'] = on;
  const t = $(modal ? 'modalTxt' : 'txt'), b = $(modal ? 'clBtnM' : 'clBtn');
  t.classList.toggle('cl-mode', on); b.classList.toggle('on', on);
  t.placeholder = on ? '+ added\n- removed\n* changed' : 'What’s happening?';
}
function toggleCl(modal) { setCl(modal, !clState[modal ? 'modal' : 'inline']); (modal ? $('modalTxt') : $('txt')).focus(); }
function applyOfficial() {
  const off = isOfficial(me);
  ['clBtn', 'clBtnM'].forEach(id => $(id).classList.toggle('hide', !off));
  ['txt', 'modalTxt'].forEach(id => { if (off) $(id).removeAttribute('maxlength'); else $(id).setAttribute('maxlength', maxLen(me)); });
  if (!off) { setCl(false, false); setCl(true, false); }
  drawCount('txt'); drawCount('modalTxt');
}
/* ----- link previews (server side: Edge Function "link-preview") ----- */
var LP = { cache: new Map(), io: null };
function lpUrl(text) {   // first http(s) URL in a post body -> { raw: as typed, key: normalised cache key }
  if (!text || /^```changelog/.test(text)) return null;
  const m = /https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"]/.exec(text); if (!m) return null;
  try {
    const u = new URL(m[0]);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && u.port !== '80' && u.port !== '443')) return null;
    u.hash = ''; return u.href.length <= 2048 ? { raw: m[0], key: u.href } : null;
  } catch (e) { return null; }
}
function lpGet(raw, key) {
  if (LP.cache.has(key)) return LP.cache.get(key);
  const p = (async () => {
    try {
      const { data: row } = await sb.from('link_previews').select('title,description,image,site,fetched_at').eq('url', key).maybeSingle();
      if (row) {
        const neg = !row.title && !row.description, age = Date.now() - new Date(row.fetched_at).getTime();
        if (age < (neg ? 864e5 : 6048e5)) return neg ? null : row;
      }
      const { data, error } = await sb.functions.invoke('link-preview', { body: { url: raw } });
      return !error && data && data.preview ? data.preview : null;
    } catch (e) { return null; }
  })();
  LP.cache.set(key, p); return p;
}
function lpCard(pv, key) {
  const a = el('a', 'lp-card'); a.href = key; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.onclick = e => e.stopPropagation();
  if (pv.image && /^https:\/\//i.test(pv.image)) {
    const im = el('img', 'lp-img'); im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer';
    im.onerror = () => im.remove(); im.src = pv.image; a.appendChild(im);
  }
  const t = el('div', 'lp-t'); t.appendChild(el('small', 'lp-site', pv.site || new URL(key).hostname));
  if (pv.title) t.appendChild(el('b', 'lp-title', pv.title));
  if (pv.description) t.appendChild(el('span', 'lp-desc', pv.description));
  a.appendChild(t); return a;
}
async function lpFill(slot, raw, key) { const pv = await lpGet(raw, key); if (pv) slot.appendChild(lpCard(pv, key)); }
function lpObserve(slot, raw, key) {   // fetch only when the post is about to scroll into view
  if (!('IntersectionObserver' in window)) { lpFill(slot, raw, key); return; }
  if (!LP.io) LP.io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; LP.io.unobserve(e.target); const d = e.target._lp; if (d) lpFill(e.target, d[0], d[1]);
  }), { rootMargin: '300px' });
  slot._lp = [raw, key]; LP.io.observe(slot);
}
function renderBody(box, text, authorId) {
  const m = /^```changelog\n([\s\S]*?)\n?```\s*$/.exec(text || '');
  const author = profilesById[authorId];
  if (!m || !isOfficial(author)) return rich(box, text);
  const pre = el('div', 'cl-block');
  m[1].split('\n').forEach(line => {
    const k = line[0], row = el('div', 'cl-line' + (k === '+' ? ' cl-add' : k === '-' ? ' cl-del' : (k === '*' || k === '!') ? ' cl-chg' : ''));
    row.appendChild(el('span', null, line || ' ')); pre.appendChild(row);
  });
  box.appendChild(pre);
}

;/* ---- extras ---- */
(function(){
var $=function(i){return document.getElementById(i)};
// lazy-load all images
new MutationObserver(function(m){m.forEach(function(r){r.addedNodes.forEach(function(n){if(n.nodeType!==1)return;(n.tagName==='IMG'?[n]:n.querySelectorAll('img')).forEach(function(i){if(!i.loading)i.loading='lazy';i.decoding='async'})})})}).observe(document.body,{childList:true,subtree:true});
// keyboard shortcuts: n = compose, j/k = next/prev post, / = search, l = like
var cur=-1;
addEventListener('keydown',function(e){
 var a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)||a&&a.isContentEditable||e.ctrlKey||e.metaKey||e.altKey)return;
 if(!me||$('appView').classList.contains('hide')||document.querySelector('dialog[open], .modal-backdrop:not(.hide)'))return;
 var k=e.key;
 if(k==='j'||k==='k'){var p=[].slice.call(document.querySelectorAll('#feed .post'));if(!p.length)return;cur=Math.max(0,Math.min(p.length-1,cur+(k==='j'?1:-1)));p.forEach(function(x){x.style.outline=''});p[cur].style.outline='1px solid var(--accent)';p[cur].scrollIntoView({block:'center',behavior:'smooth'})}
 else if(k==='l'){var q=document.querySelectorAll('#feed .post')[cur],h=q&&q.querySelector('.like-btn');h&&h.click()}
});
})();
;
(function(){
var K='accts',L=function(){try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return{}}},W=function(a){try{localStorage.setItem(K,JSON.stringify(a))}catch(e){}};
var menu;function close(){var m=menu;menu=null;if(m){m.classList.add('out');setTimeout(function(){m.remove()},120)}}
document.addEventListener('click',function(e){if(menu&&!menu.contains(e.target)&&!e.target.closest('#mePill,#navMore'))close()},true);
addEventListener('keydown',function(e){e.key==='Escape'&&close()});
function show(a,rows){if(menu&&menu._a===a){close();return}close();menu=document.createElement('div');menu._a=a;menu.className='acm';rows.forEach(function(r){if(r==='-'){menu.appendChild(document.createElement('hr'));return}var d=document.createElement('div');d.className='r';if(r.av){var v=avatar(r.av);v.onclick=null;d.appendChild(v)}var t=document.createElement('div');t.innerHTML=r.h;d.appendChild(t);if(r.tail)d.insertAdjacentHTML('beforeend',r.tail);if(r.on)d.onclick=function(){close();r.on()};menu.appendChild(d)});
 document.body.appendChild(menu);var b=a.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(b.left,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,b.top-menu.offsetHeight-8)+'px'}
var e=function(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
function save(cb){var d=function(){cb&&cb()};if(typeof me==='undefined'||!me)return d();sb.auth.getSession().then(function(r){var s=r.data&&r.data.session;if(s&&s.user.id===me.id){var a=L();a[me.id]={p:me,t:{access_token:s.access_token,refresh_token:s.refresh_token}};W(a)}d()},d)}
sb.auth.onAuthStateChange(function(ev,s){if(!s)return;var a=L(),x=a[s.user.id];if(x){x.t={access_token:s.access_token,refresh_token:s.refresh_token};W(a)}setTimeout(function(){save()},1200)});
var pill=document.getElementById('mePill');pill&&new MutationObserver(function(){save()}).observe(pill,{childList:true});
window.__more=function(a){popMenu(a,[['Settings and privacy',openSettings,false,X_ICO.gear],['Display',function(){openSettings();setSettingsTab('appearance')},false,X_ICO.palette],['Muted and blocked',openBlocked,false,X_ICO.block],['Install app',openInstall,false,X_ICO.install]])};
var CHECK='<svg class="acm-ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-label="Current account"><path d="m5 12.5 4.5 4.5L19 7"/></svg>';
function manage(){var d=makeDlg('acctD'),box=el('div','int-box'),h=el('div','int-head'),all=L();h.appendChild(el('strong',null,'Manage accounts'));var x=el('button','icon-close','\u2715');x.type='button';x.setAttribute('aria-label','Close');x.onclick=function(){d.close()};h.appendChild(x);box.appendChild(h);
 box.appendChild(el('p','acct-note','Accounts saved on this device. Removing one only forgets it here.'));
 Object.keys(all).forEach(function(id){var p=all[id].p,cur=me&&id===me.id,row=el('div','acct-row'),v=avatar(p),t=el('div'),b=el('button','acct-btn',cur?'Log out':'Remove');v.onclick=null;t.append(el('b',null,p.display_name),el('small',null,'@'+p.handle));b.type='button';
  b.onclick=function(){var q=L();delete q[id];W(q);if(cur){d.close();logoutUser()}else manage()};row.append(v,t,b);box.appendChild(row)});
 d.appendChild(box);if(!d.open)d.showModal()}
window.__acm=function(a){var all=L(),rows=[];
 if(me&&!all[me.id])all[me.id]={p:me};
 Object.keys(all).forEach(function(id){var x=all[id],cur=me&&id===me.id;rows.push({av:x.p,h:'<b>'+e(x.p.display_name)+'</b><small>@'+e(x.p.handle)+'</small>',tail:cur?CHECK:'',on:cur?null:function(){save(function(){sb.auth.setSession(x.t).then(function(r){if(!r.error)return location.reload();return sb.auth.refreshSession({refresh_token:x.t.refresh_token}).then(function(r2){if(!r2.error)return location.reload();var q=L();delete q[id];W(q);alert('Could not switch: '+r2.error.message+'. Please log in to that account again.')})})})}})});
 rows.push('-',{h:'Add an existing account',on:function(){save(function(){sb.auth.stopAutoRefresh();Object.keys(localStorage).forEach(function(k){/^sb-.*-auth-token$/.test(k)&&localStorage.removeItem(k)});Route.hash='';location.reload()})}},{h:'Manage accounts',on:manage},{h:'Log out @'+e(me&&me.handle),on:function(){var q=L();me&&delete q[me.id];W(q);logoutUser()}});
 show(a,rows)};
})();
;
// page-change slide for the main column and the admin page
// every button gives a small bounce when pressed, whatever CSS it has of its own
addEventListener('click', e => {
  const b = e.target.closest('button, .btn, [role=button]');
  if (!b || b.disabled || !b.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const low = b.offsetWidth > 240 ? .98 : .9;
  b.animate([{ scale: 1 }, { scale: low, offset: .3 }, { scale: 2 - low > 1.04 ? 1.04 : 2 - low, offset: .65 }, { scale: 1 }], { duration: 360, easing: 'ease-out' });
}, true);

// ===== v16 additions: edit post, alt text, muted words, server notifications, trending, data export =====
function altInput(id, afterEl, hasFile) {
  let i = $(id);
  if (!i) { i = el('input', 'alt-in'); i.id = id; i.type = 'text'; i.maxLength = 420; i.placeholder = 'Describe this image (alt text)'; i.setAttribute('aria-label', 'Image description'); afterEl.insertAdjacentElement('afterend', i); }
  i.classList.toggle('hide', !hasFile); if (!hasFile) i.value = '';
}
function editIconSvg() { return '<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>'; }
function openPostEditor(post) {
  const d = makeDlg('editPostD'), box = el('div', 'int-box');
  const h = el('div', 'int-head'); h.appendChild(el('strong', null, 'Edit post'));
  const x = el('button', 'icon-close'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.innerHTML = TK_X; x.onclick = () => d.close(); h.appendChild(x); box.appendChild(h);
  const ta = el('textarea', 'edit-ta'); ta.value = post.body || ''; ta.maxLength = post.user_id === me.id ? Math.max(maxLen(me), (post.body || '').length) : 1000; ta.rows = 5; ta.setAttribute('aria-label', 'Post text');
  const cnt = el('span', 'tk-m'); const upd = () => { cnt.textContent = ta.value.length + '/' + ta.maxLength; }; ta.oninput = upd; upd();
  const note = el('div', 'tk-m', me.is_admin && post.user_id !== me.id ? 'Editing as admin.' : me.is_plus ? 'Posts can be edited for 1 hour after posting.' : 'Posts can be edited for 15 minutes after posting.');
  const save = el('button', 'tk-btn', 'Save'); save.type = 'button';
  save.onclick = async () => {
    const body = ta.value.trim();
    if (!body && !post.image_url) return toast('A post can’t be empty', 'err');
    if (body === (post.body || '')) return d.close();
    save.disabled = true;
    const { data, error } = await sb.from('posts').update({ body }).eq('id', post.id).select('id');
    save.disabled = false;
    if (error) return toast(/column|schema cache/i.test(error.message) ? 'Run update16.sql in Supabase first.' : error.message, 'err');
    if (!data || !data.length) return toast('Couldn’t edit that post (the 15 minutes may be over)', 'err');
    d.close(); toast('Post updated'); load();
  };
  const cancel = el('button', 'tk-btn ghost', 'Cancel'); cancel.type = 'button'; cancel.onclick = () => d.close();
  const row = el('div', 'edit-row'); row.append(cnt, cancel, save);
  box.append(ta, note, row); d.appendChild(box); d.showModal(); ta.focus();
}

function wordMuted(body) {
  const k = myWords.join('\n');
  if (k !== _wSrc) { _wSrc = k; _wRe = myWords.map(w => new RegExp('(^|[^\\p{L}\\p{N}_])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'iu')); }
  return _wRe.some(r => r.test(body || ''));
}
function buildWordsSection(box) {
  const sec = el('div', 'mw-sec'); sec.appendChild(el('strong', null, 'Muted words'));
  sec.appendChild(el('p', 'int-sub', 'Posts containing these words or hashtags are hidden from your feeds.'));
  const row = el('div', 'mw-add'), inp = el('input', 'ad-in'); inp.maxLength = 40; inp.placeholder = 'Add a word or #hashtag'; inp.setAttribute('aria-label', 'Word to mute');
  const add = el('button', 'tk-btn', 'Add'); add.type = 'button';
  const go = async () => {
    const w = inp.value.trim().toLowerCase(); if (!w) return;
    if (myWords.includes(w)) { inp.value = ''; return; }
    add.disabled = true; const { error } = await sb.from('muted_words').insert({ word: w }); add.disabled = false;
    if (error) return toast(/relation|schema cache|does not exist/i.test(error.message) ? 'Run update16.sql in Supabase first.' : error.message, 'err');
    myWords.push(w); await load(); openBlocked();
  };
  add.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  row.append(inp, add); sec.appendChild(row);
  const list = el('div', 'mw-list');
  myWords.forEach(w => {
    const c = el('span', 'mw-chip'); c.appendChild(document.createTextNode(w));
    const rm = el('button', null, '×'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + w);
    rm.onclick = async () => { const { error } = await sb.from('muted_words').delete().eq('word', w); if (error) return toast(error.message, 'err'); myWords = myWords.filter(x => x !== w); await load(); openBlocked(); };
    c.appendChild(rm); list.appendChild(c);
  });
  sec.appendChild(list); box.appendChild(sec);
}

const ntFresh = new Set();
async function loadNotifs() {
  if (!me) return;
  const ids = () => srvNotifs.map(r => r.id).join();
  const before = ids();
  try {
    const { data, error } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) throw error; srvNotifs = data || []; srvNotifOk = true;
  } catch (e) { srvNotifOk = false; }
  updateNotifBadge();
  if (me && view.t === 'notifs' && ids() !== before) render(false);
}
function buildNotifs() {
  if (!srvNotifOk) return buildNotifsLocal();
  if (view.t !== 'notifs') ntFresh.clear(); else srvNotifs.forEach(r => { if (!r.read_at) ntFresh.add(r.id); });
  return srvNotifs.map(r => ({ id: r.id, k: r.kind, u: r.actor, p: r.post_id ? (posts.find(x => x.id === r.post_id) || { id: r.post_id, body: '' }) : null, t: new Date(r.created_at).getTime(), unread: !r.read_at }))
    .filter(n => NT_TYPES[n.k] && (n.k === 'follow' || n.p) && profilesById[n.u] && !isHiddenUser(n.u));
}

let trendRows = null;
async function loadTrending() {
  try { const { data, error } = await sb.rpc('trending_hashtags', { p_limit: 5 }); if (error) throw error; trendRows = data || []; } catch (e) { trendRows = null; }
  renderTrending();
}
function renderTrending() {
  const box = $('trendBox'); if (!box || !me) return;
  const rows = trendRowsNow();
  box.classList.toggle('hide', !rows.length); box.textContent = ''; box.appendChild(el('h3', null, 'What’s happening'));
  rows.forEach((t, i) => box.appendChild(trendItem(t, i)));
  if (view.t === 'explore') render(false);
}

async function exportMyData() {
  toast('Preparing your data…');
  const q = (t, f) => f(sb.from(t).select('*')).then(r => r.data || [], () => []);
  const [profile, ps, ls, fs, bm, words, blocks] = await Promise.all([
    q('profiles', s => s.eq('id', me.id)), q('posts', s => s.eq('user_id', me.id)), q('likes', s => s.eq('user_id', me.id)),
    q('follows', s => s.or('follower.eq.' + me.id + ',followee.eq.' + me.id)), q('bookmarks', s => s.eq('user_id', me.id)),
    q('muted_words', s => s), q('user_blocks', s => s.eq('user_id', me.id))]);
  const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile: profile[0] || null, posts: ps, likes: ls, follows: fs, bookmarks: bm, muted_words: words, muted_and_blocked: blocks }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'drafts-data-' + me.handle + '.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function logoutEverywhere() {
  if (!confirm('Log out on all your devices?')) return;
  try { await sb.auth.signOut({ scope: 'global' }); } catch (e) {}
  await logoutUser();
}

// accessibility: announce toasts, label icon-only buttons that only have a title
(function () {
  const fix = n => {
    if (n.nodeType !== 1) return;
    if (/toast/.test(n.className || '')) { n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite'); }
    if (n.matches && n.matches('button[title]:not([aria-label])')) n.setAttribute('aria-label', n.title);
    n.querySelectorAll && n.querySelectorAll('button[title]:not([aria-label])').forEach(b => b.setAttribute('aria-label', b.title));
  };
  fix(document.body);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(fix))).observe(document.body, { childList: true, subtree: true });
})();
/* ---- two-factor authentication (TOTP via Supabase Auth MFA; enforced server-side by mfa_ok(), see update19.sql) ---- */
async function mfaFactors() {
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error) throw error;
  const all = (data.all || []).filter(f => f.factor_type === 'totp');
  return { verified: all.filter(f => f.status === 'verified'), pending: all.filter(f => f.status !== 'verified') };
}

// login gate: resolves true when the session is aal2 (or no 2FA is set up), false when the person logged out / it failed
async function mfaGate() {
  const { data, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) { showAuth(true); $('aErr').textContent = 'Couldn’t check two-factor status: ' + error.message; return false; }
  if (data.nextLevel !== 'aal2' || data.currentLevel === 'aal2') return true;
  let list = [];
  try { list = (await mfaFactors()).verified; } catch (e) {}
  if (!list.length) { showAuth(true); $('aErr').textContent = 'Couldn’t load your two-factor settings. Reload the page and try again.'; return false; }
  showAuth(true);
  return new Promise(resolve => {
    let done = false;
    const d = makeDlg('mfaGateD'); d.onclick = null;
    d.addEventListener('cancel', e => e.preventDefault());
    d.addEventListener('close', () => { if (!done) d.showModal(); });
    const finish = ok => { done = true; d.close(); resolve(ok); };
    const box = el('div', 'int-box');
    const h = el('div', 'int-head'); h.appendChild(el('strong', null, 'Two-factor authentication'));
    box.append(h, el('p', 'int-sub', 'Enter the 6-digit code from your authenticator app to continue.'));
    let sel = null;
    if (list.length > 1) {
      sel = el('select', 'tk-in');
      list.forEach(f => { const o = el('option', null, f.friendly_name || 'Authenticator'); o.value = f.id; sel.appendChild(o); });
      box.appendChild(sel);
    }
    const inp = el('input', 'tk-in'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.autocomplete = 'one-time-code'; inp.maxLength = 7; inp.placeholder = '123456'; inp.setAttribute('aria-label', '6-digit code');
    const msg = el('div', 'tk-m mfa-err');
    const go = el('button', 'tk-btn', 'Verify'); go.type = 'button';
    const out = el('button', 'tk-btn ghost', 'Log out'); out.type = 'button';
    const row = el('div', 'edit-row'); row.append(out, go);
    box.append(inp, msg, row); d.appendChild(box);
    go.onclick = async () => {
      const code = inp.value.replace(/\s/g, '');
      if (!/^\d{6}$/.test(code)) { msg.textContent = 'Enter the 6-digit code.'; return; }
      go.disabled = true; msg.textContent = '';
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: sel ? sel.value : list[0].id, code });
      go.disabled = false;
      if (error) { msg.textContent = /invalid|expired/i.test(error.message) ? 'That code didn’t work. Use the newest code.' : error.message; inp.select(); return; }
      finish(true);
    };
    inp.onkeydown = e => { if (e.key === 'Enter') go.click(); };
    out.onclick = async () => { out.disabled = true; finish(false); await logoutUser(); };
    d.showModal(); inp.focus();
  });
}

// settings dialog: status, factors, add / remove
async function open2FA() {
  const d = makeDlg('mfaD'), box = el('div', 'int-box'); d.appendChild(box);
  const render = async () => {
    box.textContent = '';
    const h = el('div', 'int-head'); h.appendChild(el('strong', null, 'Two-factor authentication'));
    const x = el('button', 'icon-close'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.innerHTML = TK_X; x.onclick = () => d.close(); h.appendChild(x); box.appendChild(h);
    let f; try { f = await mfaFactors(); } catch (e) { box.appendChild(el('p', 'int-sub', e.message)); return; }
    box.appendChild(el('p', 'int-sub', f.verified.length
      ? 'On. You’ll be asked for a code from your authenticator app each time you log in.'
      : 'Off. Add an authenticator app (Google Authenticator, 1Password, Aegis, …) to protect your account.'));
    f.verified.forEach(fa => {
      const r = el('div', 'blk-row'), t = el('div');
      t.append(el('b', null, fa.friendly_name || 'Authenticator'), el('div', 'tk-m', 'Added ' + new Date(fa.created_at).toLocaleDateString()));
      const b = el('button', 'tk-btn danger', 'Remove'); b.type = 'button';
      b.onclick = async () => {
        if (!confirm(f.verified.length === 1 ? 'Remove your only authenticator? Two-factor protection will be turned off.' : 'Remove this authenticator?')) return;
        b.disabled = true;
        const { error } = await sb.auth.mfa.unenroll({ factorId: fa.id });
        if (error) { b.disabled = false; return toast(error.message, 'err'); }
        toast('Authenticator removed'); render();
      };
      r.append(t, b); box.appendChild(r);
    });
    box.appendChild(el('div', 'mfa-warn', f.verified.length < 2
      ? 'There are no recovery codes. If you lose your only authenticator you are locked out, so add a second device too.'
      : 'There are no recovery codes. Keep both devices safe.'));
    const add = el('button', 'tk-btn', f.verified.length ? 'Add another device' : 'Turn on'); add.type = 'button';
    add.onclick = () => mfaEnroll(box, render, d);
    const row = el('div', 'edit-row'); row.appendChild(add); box.appendChild(row);
  };
  d.showModal(); render();
}

async function mfaEnroll(box, back) {
  box.textContent = '';
  try { for (const u of (await mfaFactors()).pending) await sb.auth.mfa.unenroll({ factorId: u.id }); } catch (e) {}
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Device ' + new Date().toLocaleDateString() + ' ' + Math.random().toString(36).slice(2, 5) });
  if (error) { toast(error.message, 'err'); return back(); }
  const h = el('div', 'int-head'); h.appendChild(el('strong', null, 'Set up your authenticator'));
  const img = el('img', 'mfa-qr'); img.src = data.totp.qr_code; img.alt = 'QR code for your authenticator app'; img.width = 180; img.height = 180;
  const sec = el('code', 'mfa-secret', data.totp.secret); sec.title = 'Tap to copy';
  sec.onclick = () => { try { navigator.clipboard.writeText(data.totp.secret); toast('Secret copied'); } catch (e) {} };
  const inp = el('input', 'tk-in'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.autocomplete = 'one-time-code'; inp.maxLength = 7; inp.placeholder = '6-digit code'; inp.setAttribute('aria-label', '6-digit code');
  const msg = el('div', 'tk-m mfa-err');
  const ok = el('button', 'tk-btn', 'Verify and turn on'); ok.type = 'button';
  const cancel = el('button', 'tk-btn ghost', 'Cancel'); cancel.type = 'button';
  cancel.onclick = async () => { await sb.auth.mfa.unenroll({ factorId: data.id }); back(); };
  ok.onclick = async () => {
    const code = inp.value.replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) { msg.textContent = 'Enter the 6-digit code.'; return; }
    ok.disabled = true; msg.textContent = '';
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code });
    ok.disabled = false;
    if (error) { msg.textContent = /invalid|expired/i.test(error.message) ? 'That code didn’t work. Use the newest code.' : error.message; inp.select(); return; }
    toast('Two-factor authentication is on'); back();
  };
  inp.onkeydown = e => { if (e.key === 'Enter') ok.click(); };
  const row = el('div', 'edit-row'); row.append(cancel, ok);
  box.append(h, el('p', 'int-sub', 'Scan the QR code with your authenticator app, or enter the secret by hand, then type the code it shows.'), img, sec, inp, msg, row);
  inp.focus();
}
// Profile tabs sit under the profile header, like Twitter
(() => {
  const head = document.getElementById('head'), tabs = document.getElementById('tabs'), bar = document.getElementById('topbar');
  if (!head || !tabs || !bar) return;
  new MutationObserver(() => {
    if (head.querySelector('.profile-header')) { if (head.nextElementSibling !== tabs) head.after(tabs); }
    else if (bar.nextElementSibling !== tabs) bar.after(tabs);
  }).observe(head, { childList: true, subtree: true });
})();

/* ===== Drafts Plus ===== */
// Drafts Plus: the popup, the request, and the owner's approval list
async function plusRefresh() {
  const n = $('plusCount');
  if (!me || !me.is_admin) { n.classList.add('hide'); return; }
  const { count } = await sb.from('plus_requests').select('user_id', { count: 'exact', head: true }).eq('status', 'pending');
  n.textContent = count || 0; n.classList.toggle('hide', !count);
}

// header with a live preview of your own name wearing the checkmark
function plusHero(title, text) {
  return '<div class="plus-hero"><div class="plus-seal">' + ICONS.badgeBlue + '</div><h2>' + title + '</h2><p>' + text + '</p>' +
    '<div class="plus-you"><b>' + esc(me.display_name || me.handle) + '</b><span class="check check-blue">' + ICONS.badgeBlue + '</span><small>@' + esc(me.handle) + '</small></div></div>';
}
const plusBtn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };

// the plans, side by side
const PLUS_PLANS = [
  { name: 'Basic', note: 'Every account starts here.', feats: [['text', 'Posts up to 500 characters'], ['edit', 'Edit posts for 15 minutes'], ['like', 'Replies, reposts, quotes and likes'], ['mail', 'Direct messages and group chats'], ['bm', 'Bookmarks, themes and accent colours']] },
  { name: 'Plus', note: 'Free, once the owner approves.', feats: [['plusSeal', 'Blue checkmark, which you can switch off'], ['text', 'Longer posts: up to 1,000 characters'], ['edit', 'Edit posts for 1 hour']] }
];
async function openPlus() {
  if (!me) return;
  const [{ data: fresh }, { data: req, error }] = await Promise.all([
    sb.from('profiles').select('*').eq('id', me.id).maybeSingle(),
    sb.from('plus_requests').select('*').eq('user_id', me.id).maybeSingle()]);
  if (error) return toast('Plus isn’t set up yet. Run update23.sql.', 'err');
  if (fresh) { Object.assign(me, fresh); applyOfficial(); }
  const d = plusDlg('wide'), card = el('div', 'plus-card plus-plans');
  const head = el('header', 'pl-head'), seal = el('span', 'pl-logo'); seal.innerHTML = ICONS.badgeBlue;
  head.append(seal, el('h2', null, 'Drafts Plus'), plusBtn('✕', 'plus-x', () => d.close()));
  const grid = el('div', 'pl-grid');
  PLUS_PLANS.forEach(plan => {
    const isPlus = plan.name === 'Plus', box = el('section', 'pl-card' + (isPlus ? ' hot' : ''));
    const top = el('div', 'pl-top'); top.append(el('b', null, plan.name));
    if (isPlus) top.append(el('em', null, me.is_plus ? 'Your plan' : 'Recommended'));
    const price = el('div', 'pl-price', '€0'); price.append(el('small', null, '/month'));
    const waiting = !!req && req.status === 'pending';
    const go = isPlus ? plusBtn(me.is_plus ? 'You have Plus' : waiting ? 'Request sent' : 'Get Plus', 'pl-btn', () => askPlus())
      : plusBtn(me.is_plus ? 'Included' : 'Your current plan', 'pl-btn', () => {});
    go.disabled = !isPlus || !!me.is_plus || waiting;
    const list = el('ul');
    plan.feats.forEach(([ico, text]) => { const li = el('li'), i = el('i'); i.innerHTML = SX_ICO[ico] || X_ICO[ico]; li.append(i, el('span', null, text)); list.appendChild(li); });
    box.append(top, price, el('p', 'pl-note', plan.note), go, el('h4', null, isPlus ? 'Everything in Basic, and:' : 'What you get'), list);
    grid.appendChild(box);
  });
  card.append(head, grid, el('p', 'pl-fine', 'Drafts Plus costs nothing and never renews or charges you. The owner approves requests and can remove Plus.'));
  if (me.is_admin) await plusAdmin(card);
  d.textContent = '';
  d.append(card);
  if (!d.open) d.showModal();
}
function plusDlg(cls) { const d = makeDlg('plusD'); d.className = 'int-dlg' + (cls ? ' ' + cls : ''); return d; }

function askPlus() {
  const d = plusDlg(), card = el('div', 'plus-card'), note = el('textarea', 'plus-note');
  note.maxLength = 300; note.placeholder = 'Say something to the owner (optional)';
  card.innerHTML = '<h2>Send your request</h2><p>The owner sees your name and this message.</p>';
  const send = plusBtn('Send request', 'plus-go', async () => {
    send.disabled = true;
    const { error } = await sb.rpc('plus_request', { p_note: note.value });
    if (error) { send.disabled = false; return toast(error.message, 'err'); }
    toast('Request sent'); openPlus();
  });
  card.append(plusBtn('✕', 'plus-x', () => d.close()), note, send, plusBtn('Back', 'plus-back', openPlus));
  d.append(card);
}

async function plusAdmin(card) {
  const { data: rows } = await sb.from('plus_requests').select('*').neq('status', 'declined').order('created_at');
  const ids = (rows || []).map(r => r.user_id);
  const { data: people } = ids.length ? await sb.from('profiles').select('*').in('id', ids) : { data: [] };
  card.append(el('h3', null, 'Requests and members'));
  if (!ids.length) card.append(el('p', null, 'No requests yet.'));
  (rows || []).forEach(r => {
    const u = (people || []).find(p => p.id === r.user_id); if (!u) return;
    const row = el('div', 'plus-row'), who = el('div'), decide = ok => async () => {
      const { error } = await sb.rpc('plus_decide', { p_user: u.id, p_ok: ok });
      if (error) return toast(error.message, 'err');
      await plusRefresh(); openPlus();
    };
    who.append(el('b', null, '@' + u.handle), el('small', null, r.status === 'pending' ? r.note || 'No message' : 'Member'));
    row.append(who);
    if (r.status === 'pending') row.append(plusBtn('Approve', 'ok', decide(true)), plusBtn('Decline', '', decide(false)));
    else row.append(plusBtn('Remove', '', decide(false)));
    card.append(row);
  });
}

// tells someone once when they've been given Plus (checked on load, then every 30 seconds)
async function plusWatch() {
  if (!me || document.hidden) return;
  const uid = me.id, key = 'drafts_plus_told_' + uid;
  const { data, error } = await sb.from('profiles').select('is_plus').eq('id', uid).maybeSingle();
  if (error || !data || !me || me.id !== uid) return;
  if (me.is_plus !== data.is_plus) { me.is_plus = data.is_plus; applyOfficial(); }
  try {
    if (!data.is_plus) return localStorage.removeItem(key);
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch (e) { return; }
  const d = plusDlg(), card = el('div', 'plus-card');
  card.innerHTML = plusHero('Welcome to Plus', 'You have been given the Plus subscription.');
  card.append(plusBtn('Nice', 'plus-go', () => d.close()));
  d.append(card);
  if (!d.open) d.showModal();
}
setInterval(() => { plusWatch(); if (me && me.is_admin && !document.hidden) plusRefresh(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && me) { plusWatch(); plusRefresh(); } });

// sliding underline: tabs are rebuilt on every render, so remember where the line was
(() => {
  const tabs = document.getElementById('tabs');
  if (!tabs) return;
  let last = null, move = null;
  new MutationObserver(() => {
    const on = tabs.querySelector('button.active');
    if (!on) { if (!tabs.children.length) last = move = null; return; }
    const r = on.getBoundingClientRect();
    const x = r.left + r.width / 2 - tabs.getBoundingClientRect().left + tabs.scrollLeft;
    const group = /^(all|following)$/.test(view.t) ? 'home' : view.t + (view.u?.id || '');
    const now = performance.now();
    if (last && last.group === group && Math.abs(last.x - x) > 1) move = { dx: last.x - x, start: now };
    else if (!last || last.group !== group) move = null;
    last = { x, group };
    const off = document.documentElement.hasAttribute('data-nomotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!move || off || now - move.start >= 320) return;
    const a = (on.firstElementChild || on).animate([{ translate: move.dx + 'px 0' }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::after' });
    a.currentTime = now - move.start;   // a second render mid-slide carries on instead of restarting
  }).observe(tabs, { childList: true });
})();
