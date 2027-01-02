// Shared by the Admin site (/admin/) and the ticket portal (/tickets/). Signing in happens on Drafts;
// both sites use that same session, and the database decides what each account may read or change.
const BADGE_PATH = "M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.96-3.96-1.02-1.02-2.6-1.42-3.96-.96-.64-1.3-1.87-2.19-3.34-2.19s-2.7.89-3.33 2.2c-1.39-.46-2.9-.2-3.96.96-1.02 1.02-1.42 2.6-.96 3.96-1.3.64-2.19 1.87-2.19 3.34s.89 2.7 2.2 3.33c-.46 1.39-.2 2.9.96 3.96 1.02 1.02 2.6 1.42 3.96.96.64 1.3 1.87 2.19 3.34 2.19s2.7-.89 3.33-2.2c1.39.46 2.9.2 3.96-.96 1.02-1.02 1.42-2.6.96-3.96 1.3-.63 2.19-1.86 2.19-3.33zM9.74 15.92l-3.17-3.17 1.41-1.41 1.76 1.76 4.41-4.41 1.41 1.41-5.82 5.82z";
const BADGE_OUTER = BADGE_PATH.split("z")[0] + "z"; // outline only, the tick is drawn separately
const SUPABASE_URL = "https://pajasltjgebggwwlsjkb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_W0dEG2qWME1eUQq3ecTGYA_HruwYkEn";
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
const el = (t,c,x) => { const e=document.createElement(t); if(c)e.className=c; if(x!=null)e.textContent=x; return e; };
let me=null, posts=[], likes=[], follows=[], profilesById={}, profilesByHandle={};
const ICONS = {
  badgeBlue: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1d9bf0" d="${BADGE_OUTER}"/><path d="M8.3 12.4l2.5 2.5 4.9-5.3" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  badgeDev: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#d97757" d="${BADGE_OUTER}"/><path d="M8.3 12.4l2.5 2.5 4.9-5.3" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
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
function getVerifyType(p) {
  if (!p) return 'none';
  if (['gold', 'blue', 'dev'].includes(p.verify_type)) return p.verify_type;
  return p.verified ? 'blue' : 'none';
}
function verifyBadgeEl(p) {
  if (!p || p.show_badge === false) return null;
  const vt = getVerifyType(p) === 'none' && p.is_plus ? 'blue' : getVerifyType(p);
  if (vt === 'none') return null;
  const s = el('span', 'check check-' + vt);
  s.title = vt === 'gold' ? 'Verified organization' : vt === 'dev' ? 'Developer' : 'Verified';
  s.innerHTML = vt === 'gold' ? ICONS.badgeGold : vt === 'dev' ? ICONS.badgeDev : ICONS.badgeBlue;
  return s;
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
function ago(t) {
  const s = (Date.now()-new Date(t))/1000;
  if (s<60) return 'now';
  if (s<3600) return Math.floor(s/60)+'m';
  if (s<86400) return Math.floor(s/3600)+'h';
  const d = new Date(t);
  return d.toLocaleDateString('en-US', d.getFullYear() === new Date().getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
function isCurrentlyBanned(profile) {
  if (!profile || !profile.is_banned) return false;
  if (!profile.banned_until) return true;
  return new Date(profile.banned_until) > new Date();
}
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
function webUrl(w) { w = String(w || '').trim(); if (!w) return ''; if (!/^https?:\/\//i.test(w)) w = 'https://' + w; return /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(w) ? w : ''; }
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
const TK_STATUS = [['open', 'Open'], ['progress', 'In progress'], ['resolved', 'Resolved'], ['closed', 'Closed']];
const TK_SEV = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['critical', 'Critical']];
const tkId = n => '#' + String(n).padStart(3, '0');
const isStaff = () => !!(me && (me.is_admin || me.is_bug_tester));

const openProfile = h => { location.href = '../profile/' + h; };
const openPostDetail = id => { location.href = '../post/' + id; };

// same look as the person's Drafts: theme, accent colour and reduced motion
(function () {
  const h = document.documentElement, base = localStorage.getItem('drafts_theme') || localStorage.getItem('theme') || 'blue', acc = localStorage.getItem('drafts_accent') || 'blue';
  if (base === 'light' || base === 'dark') h.setAttribute('data-theme', base);
  if (base === 'daylight') { h.setAttribute('data-theme', 'light'); h.setAttribute('data-glow', ''); }
  if (acc !== 'blue') h.setAttribute('data-accent', acc);
  h.toggleAttribute('data-nomotion', (localStorage.getItem('drafts_motion') ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on')) === 'off');
})();

// the screen shown to anyone who may not be here
function gate(title, text, link) {
  document.body.className = 'gated';
  const g = el('div', 'gate'), a = el('a', 'gate-btn', link || 'Back to Drafts'); a.href = '../';
  g.append(el('h1', null, title), el('p', null, text), a);
  document.body.replaceChildren(g);
}
// resolves to true once the signed-in person passes `allowed`; otherwise shows why not
async function enter(allowed, what) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return gate('Sign in first', 'Sign in on Drafts, then open this page again.', 'Sign in on Drafts');
  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') return gate('One more step', 'Finish two-factor sign-in on Drafts, then open this page again.', 'Continue on Drafts');
  const { data: row, error } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  if (error || !row) return gate('Could not check your account', 'Check your connection and reload this page.');
  if (isCurrentlyBanned(row) || row.under_review || !allowed(row)) return gate('No access', what);
  me = row;
  return true;
}
// rights can be taken away while the page is open
function watchAccess(allowed, what) {
  setInterval(async () => {
    const { data: row } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
    if (row && (isCurrentlyBanned(row) || row.under_review || !allowed(row))) gate('No access', what);
  }, 20000);
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT' || (s && s.user.id !== me.id)) setTimeout(() => location.reload(), 0); });
}

// ===== motion =====
const calm = () => document.documentElement.hasAttribute('data-nomotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
// body.intro plays the entrance animations once; live refreshes happen without it, so nothing replays by itself
let introTimer;
function intro() {
  const b = document.body; b.classList.remove('intro'); void b.offsetWidth; b.classList.add('intro');
  clearTimeout(introTimer);
  // lists that are still loading show skeletons: wait for the real rows, or they would just appear
  const start = performance.now(); let last = start;
  const tick = () => {
    const now = performance.now(); if (document.querySelector('.adx-skel')) last = now;
    if (now - last > 1500 || now - start > 15000) b.classList.remove('intro'); else introTimer = setTimeout(tick, 100);
  };
  tick();
}
// the same bounce Drafts gives a pressed button
addEventListener('click', e => {
  const b = e.target.closest('button, .btn, [role=button], .tp-row, .adx-item');
  if (!b || b.disabled || !b.animate || calm()) return;
  const low = b.offsetWidth > 240 ? .98 : .9;
  b.animate([{ scale: 1 }, { scale: low, offset: .3 }, { scale: Math.min(2 - low, 1.04), offset: .65 }, { scale: 1 }], { duration: 360, easing: 'ease-out' });
}, true);
// the tab underline slides from the old tab to the new one
addEventListener('click', e => {
  const b = e.target.closest('.tp-tabs button, .ad-chip, .me-nav button'); if (!b || calm()) return;
  const strip = b.parentElement, name = strip.classList[0], old = strip.querySelector('.on'); if (!old) return;
  const from = old.getBoundingClientRect();
  requestAnimationFrame(() => {
    const on = (strip.isConnected ? strip : document.querySelector('.' + name))?.querySelector('.on'); if (!on) return;
    const to = on.getBoundingClientRect(), dx = from.left + from.width / 2 - to.left - to.width / 2;
    if (dx) on.animate([{ translate: dx + 'px 0' }, { translate: '0 0' }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::after' });
  });
}, true);
