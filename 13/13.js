// The 2013 look. Drafts does the work; this only rearranges and redresses what it draws, so buttons keep working.
(function () {
  const $id = id => document.getElementById(id);
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const text = (tag, cls, t) => { const e = make(tag, cls); e.textContent = t; return e; };
  const wide = matchMedia('(min-width: 900px)').matches;
  if (wide) document.documentElement.classList.add('d13-wide');

  /* ---------- the logo: a filled pen, no black tile, in the accent colour ---------- */
  const PATHS = '<path d="M3 20.600 4.500 14.900 15.400 4a2.500 2.500 0 0 1 3.500 0l1.100 1.100a2.500 2.500 0 0 1 0 3.500L9.100 19.500z"/><path d="M12.600 18.800H21V21.400H12.600z"/>';
  const PEN = '<svg class="pen13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + PATHS + '</svg>';
  const svgUrl = body => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" ' + body + '</svg>');
  document.querySelectorAll('[data-brand-slot]').forEach(s => { s.innerHTML = PEN; });
  function tabIcon() {
    const link = document.querySelector('link[rel="icon"]'); if (!link) return;
    link.type = 'image/svg+xml';
    link.href = svgUrl('viewBox="0 0 24 24" fill="' + (getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0084b4') + '">' + PATHS);
  }

  /* ---------- 2013 was a light website that did not move, whatever Drafts is set to ---------- */
  const themed = applyThemeState;
  applyThemeState = function () { themed(); const h = document.documentElement; h.setAttribute('data-theme', 'light'); h.removeAttribute('data-glow'); h.setAttribute('data-nomotion', ''); tabIcon(); };
  applyThemeState();
  const animate0 = Element.prototype.animate;
  Element.prototype.animate = function (frames, o) { return animate0.call(this, frames, Object.assign({}, typeof o === 'number' ? {} : o, { duration: 0 })); };
  const scroll0 = window.scrollTo.bind(window);
  window.scrollTo = function (a, b) { if (typeof a === 'object') scroll0(Object.assign({}, a, { behavior: 'instant' })); else scroll0(a, b); };

  const soften = rules => { for (const r of rules) { if (r.cssRules) soften(r.cssRules); if (r.style) { if (+r.style.fontWeight > 700) r.style.fontWeight = '700'; if (r.style.letterSpacing.startsWith('-')) r.style.letterSpacing = 'normal'; } } };
  for (const sheet of document.styleSheets) { try { soften(sheet.cssRules); } catch (e) {} }   // another site's sheet cannot be read

  /* ---------- drop-down menus open under their button ---------- */
  const under = (menu, anchor) => {
    const r = anchor.getBoundingClientRect(); if (!menu || !r.width) return;
    const h = menu.offsetHeight, w = menu.offsetWidth, below = r.bottom + 8 + h <= innerHeight;
    menu.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
    menu.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
    menu.classList.toggle('up13', !below);
  };
  if (wide) { const acm0 = window.__acm; window.__acm = function (a) { acm0(a); const m = [...document.querySelectorAll('.acm:not(.out)')].pop(); under(m, a); }; }

  /* ---------- nobody's picture yet: a white pen on a colour ---------- */
  const COLOURS = ['#5ab9e8', '#4fb3a6', '#f5a43b', '#e7637b', '#8c7ad0', '#7cb65b'];
  const blank = c => 'url("' + svgUrl('viewBox="-7 -7 38 38" fill="#fff">' + PATHS) + '") center / cover, ' + c;
  const face = avatar;
  avatar = function (p, node, big) {
    const a = face(p, node, big), handle = String((p && p.handle) || '');
    // the Drafts account keeps its black tile and blue pen, drawn as the 2013 logo
    if (handle.toLowerCase() === 'drafts') a.style.background = 'url("' + svgUrl('viewBox="-6 -6 36 36" fill="#38bdf8">' + PATHS) + '") center / cover, #000';
    else if (!p || !p.avatar_url) { let n = 0; for (const ch of handle) n = (n * 31 + ch.charCodeAt(0)) >>> 0; a.style.background = blank(COLOURS[n % COLOURS.length]); }
    return a;
  };

  /* ---------- posts ---------- */
  const fill = n => G13.ico(n);
  if (NT_TYPES.like) { NT_TYPES.like[0] = fill('star'); NT_TYPES.like[1] = '255, 172, 51'; NT_TYPES.like[2] = 'favorited your Draft'; }
  ['repost', 'quote', 'reply'].forEach(k => { if (NT_TYPES[k]) NT_TYPES[k][2] = NT_TYPES[k][2].replace('your post', 'your Draft'); });

  let moreFor = null;   // the post whose "More" was pressed, so the menu can offer what 2013 had no button for
  const menu0 = popMenu;
  popMenu = function (anchor, items) {
    const s = moreFor; moreFor = null;
    if (s) {
      const saved = bookmarkIds.has(String(s.id)), url = Route.full('#/post/' + s.id);
      items = [...items, [saved ? 'Remove from Bookmarks' : 'Bookmark', () => toggleBookmark(s.id), false, X_ICO.bm],
        ['Copy link', () => copyPostLink(s.id), false, X_ICO.link], ['Send via Direct Message', () => sharePostByDM(url), false, X_ICO.mail]];
    }
    menu0(anchor, items);
    under(document.querySelector('.mn-pop'), anchor);
  };
  const bar0 = actionBar;
  actionBar = function (shown, author, focused) {
    const bar = bar0(shown, author, focused);
    const label = (cls, t) => { const b = bar.querySelector(cls); b.appendChild(text('span', 'act-l', t)); return b; };
    label('.a-reply', 'Reply');
    const re = bar.querySelector('.a-repost'); label('.a-repost', re.classList.contains('reposted') ? 'Reposted' : 'Repost');
    const like = bar.querySelector('.a-like'); label('.a-like', like.classList.contains('liked') ? 'Favorited' : 'Favorite');
    like.title = like.classList.contains('liked') ? 'Undo favorite' : 'Favorite';
    bar.querySelector('.a-bm').remove(); bar.querySelector('.a-share').remove();
    const more = make('button', 'act a-more', '<span class="act-i">' + X_ICO.more + '</span><span class="act-l">More</span>'); more.type = 'button'; more.title = 'More';
    more.onclick = e => { e.stopPropagation(); moreFor = shown; openPostMenu(more, shown, shown, author, focused); };
    if (shown.user_id === me.id) {
      const del = make('button', 'act a-del', '<span class="act-i">' + fill('trash') + '</span><span class="act-l">Delete</span>'); del.type = 'button'; del.title = 'Delete';
      del.onclick = async e => { e.stopPropagation(); if (await deletePost(shown.id) && view.t === 'post' && view.postId === shown.id) goBack(); };
      bar.appendChild(del);
    }
    bar.appendChild(more);
    if (!focused) {
      const n = posts.filter(x => x.parent_id === shown.id).length;
      const open = text('button', 'expand13', n ? 'View conversation' : 'Expand'); open.type = 'button';
      open.onclick = e => { e.stopPropagation(); openPostDetail(shown.id); };
      bar.prepend(open);
    }
    return bar;
  };
  formatFullTime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' - ' +
    new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const cardFoot = () => make('div', 'foot13', '<span>© 2013 Drafts</span><a href="blog/">About</a><a href="tickets/">Help</a>');
  const detail0 = renderPostDetail;
  let fadedPost = null;   // the post that has already faded in, so a like does not replay it
  const fadeIn = feed => {
    if (view.postId === fadedPost) return;
    fadedPost = view.postId; feed.classList.remove('fade13'); void feed.offsetWidth; feed.classList.add('fade13');
  };
  addEventListener('hashchange', () => { if (view.t !== 'post') fadedPost = null; });
  renderPostDetail = function (feed) {
    fadeIn(feed);
    detail0(feed);
    feed.querySelectorAll('.detail-stats-bar button').forEach(b => { const t = b.lastChild; t.textContent = t.textContent.replace('Like', 'Favorite'); const n = b.querySelector('strong'); if (/K|M/.test(n.textContent)) return; n.textContent = Number(n.textContent).toLocaleString('en-US'); });
    const q = feed.querySelector('.quick-reply-bar input'); if (q) q.placeholder = 'Reply to @' + ((feed.querySelector('.detail-focus .handle') || {}).textContent || '').slice(1);
    const f = feed.querySelector('.detail-focus .follow-btn, .detail-focus .btn-follow'); if (f) f.insertAdjacentHTML('afterbegin', PEN);
    feed.appendChild(cardFoot());
  };

  /* ---------- page names ---------- */
  const head0 = pageHead;
  pageHead = function (title, sub, back) {
    const names = { Home: 'Drafts', Post: 'Draft', Notifications: view.t === 'notifs' && notifTab === 'mention' ? 'Mentions' : 'Interactions' };
    head0(names[title] || title, (sub || '').replace(/\bpost(s?)$/, 'Draft$1'), back);
    const l = document.querySelector('#topbar .top-logo'); if (l) l.innerHTML = PEN;
  };
  const tabs0 = addTabs;
  addTabs = function (list, current, pick) {
    const names = { Posts: 'Drafts', Likes: 'Favorites', Media: 'Photos', 'For you': 'All' };
    // notifications are "Connect": interactions, verified, mentions
    tabs0(list.map(([k, l]) => [k, k === 'all' && l === 'All' && view.t === 'notifs' ? 'Interactions' : names[l] || l]), current, pick);
  };

  /* ---------- Discover ---------- */
  const explore0 = renderExplore;
  renderExplore = function (feed) { if (wide) pageHead('Discover', '', false); explore0(feed); };

  const notifs0 = renderNotifs;
  renderNotifs = function (feed, tabs, topbar) {
    notifs0(feed, tabs, topbar);
    const t = feed.querySelector('.empty span'); if (t) t.textContent = t.textContent.replace('Likes', 'Favorites');
  };

  const search0 = renderSearch;
  renderSearch = function (feed) {
    const bar = $id('topbar');
    if (view.t === 'search' && !bar.querySelector('.top-t')) { const t = make('div', 'top-t'); t.appendChild(text('h1', '', 'Results for ' + view.q)); bar.appendChild(t); }
    search0(feed);
  };

  /* ---------- profiles: centred header over the banner, numbers underneath ---------- */
  const profile0 = renderProfile;
  renderProfile = function (feed, head) {
    profile0(feed, head);
    const u = view.u, header = head.querySelector('.profile-header'), banner = head.querySelector('.profile-banner');
    if (!header || !banner) return;
    const hero = make('div', 'hero13'), bar = make('div', 'bar13');
    if (u.banner_url) { hero.style.backgroundImage = 'linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,.4)), url("' + u.banner_url + '")'; hero.onclick = e => { if (e.target === hero) openLightbox(u.banner_url, 'Banner'); }; }
    const take = cls => header.querySelector(cls);
    [take('.profile-avatar'), take('.profile-name'), take('.profile-handle'), take('.profile-bio'), take('.profile-meta')].forEach(n => { if (n) hero.appendChild(n); });
    const num = (n, label, fn) => { const b = make('button'); b.type = 'button'; b.append(text('b', '', n.toLocaleString('en-US')), text('span', '', label)); b.onclick = fn; return b; };
    const mine = posts.filter(p => p.user_id === u.id).length;
    bar.append(num(mine, 'Drafts', () => { profileTab = 'posts'; render(); }),
      num(follows.filter(x => x.follower === u.id).length, 'Following', () => { Route.hash = '#/profile/' + u.handle + '/following'; }),
      num(follows.filter(x => x.followee === u.id).length, 'Followers', () => { Route.hash = '#/profile/' + u.handle + '/followers'; }),
      take('.profile-actions'));
    banner.remove(); take('.profile-stats').remove(); take('.profile-avatar-wrap').remove();
    header.prepend(hero, bar);
  };

  /* ---------- the compose pop-up ---------- */
  const modalHead = document.querySelector('#composeModal .modal-header');
  modalHead.insertBefore(text('h2', 'h13', 'Compose new Draft'), modalHead.children[1]);
  ['send', 'modalSend'].forEach(id => {
    const b = $id(id), fix = () => { if (b.textContent === 'Post') b.textContent = 'Draft'; };
    new MutationObserver(fix).observe(b, { childList: true }); fix();
  });
  $id('modalTxt').placeholder = 'Compose new Draft...'; $id('txt').placeholder = 'Compose new Draft...';
  const saved = $id('draftsBtn'); if (saved) saved.textContent = 'Saved';
  const look = document.querySelector('.sx-pane[data-t="appearance"] .sx-desc'); if (look) look.textContent = 'Manage the accent colour and how tight the timeline is. These settings affect this device only.';
  const legal = document.querySelector('.legal span'); if (legal) legal.textContent = '© 2013 Drafts';

  // Drafts resets the box's hint when the composer changes mode, so keep putting the 2013 one back
  ['txt', 'modalTxt'].forEach(id => {
    const t = $id(id);
    new MutationObserver(() => { if (t.placeholder === 'What’s happening?') t.placeholder = 'Compose new Draft...'; }).observe(t, { attributes: true, attributeFilter: ['placeholder'] });
  });

  /* ---------- the blog has its own 2013 self: every link to it goes there ---------- */
  const root13 = new URL('.', document.baseURI).href;   // the <base> points at the main folder
  const blog13 = url => url.startsWith(root13 + 'blog/') ? root13 + '13/' + url.slice(root13.length) : url;
  addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a && blog13(a.href) !== a.href) a.href = blog13(a.href); }, true);
  $id('navBlog').onclick = () => { location.href = root13 + '13/blog/'; };

  /* ---------- signed out ---------- */
  const auth = $id('authView'), form = auth.querySelector('.signin-main');
  const bar = make('div', 'a13-bar', '<div class="w13">' + PEN + '<a href="./">Regular Drafts</a></div>');
  const tweet = (c, who, t) => '<li><i style=\'background:' + blank(COLOURS[c]) + '\'></i><p><b>' + who + '</b>' + t + '</p></li>';
  const feed = tweet(0, 'sam', 'movie night on friday?') + tweet(2, 'alex', 'that trip was unreal') + tweet(3, 'mia', 'posting before i overthink it') + tweet(0, 'sam', 'who has the photos');
  // two phones of the time: status bar, app bar, timeline, tab bar and a home button
  const status = '<div class="sb13"><span>●●●●○ <em>Drafts</em></span><b>9:41</b><span class="bat13"></span></div>';
  const tabs = '<footer>' + ['home', 'connect', 'discover', 'me'].map(n => '<span>' + G13.ico(n) + '</span>').join('') + '</footer>';
  const phone = (cls, title, body) => '<div class="a13-phone ' + cls + '"><span class="cam"></span><span class="ear"></span><div class="scr">' + status +
    '<header>' + title + G13.ico('compose') + '</header><div class="tl">' + body + '</div>' + tabs + '</div><span class="hb"></span></div>';
  const photo = '<svg class="pic" viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky13" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#2d3a6e"/><stop offset=".55" stop-color="#c4608a"/><stop offset="1" stop-color="#f7b267"/></linearGradient></defs>' +
    '<rect width="100" height="80" fill="url(#sky13)"/><circle cx="68" cy="46" r="10" fill="#ffe3a3"/><path d="M0 58 22 38l18 18 16-12 22 18 22-14v32H0z" fill="#3b2b52"/><path d="M0 68c20-9 40 4 60-2s28-6 40-1v15H0z" fill="#1c1630"/></svg>';
  const welcome = make('div', 'a13-welcome',
    '<div class="a13-text"><h1>Welcome to Drafts.</h1><p>Say it before you overthink it, and see what your friends are up to.</p></div>' +
    '<div class="a13-phones" aria-hidden="true">' + phone('one', 'Home', '<ul>' + feed + '</ul>') +
    phone('two', 'Draft', '<ul>' + tweet(3, 'mia', 'the night we all said one more episode') + '</ul>' + photo) + '</div>' +
    '<div class="a13-get"><button type="button" aria-label="Install the Drafts app">' + PEN + '<span><small>Install the</small><b>Drafts app</b></span></button><a href="blog/">Read the blog</a></div>');
  welcome.querySelector('.a13-get button').onclick = () => openInstall();

  /* sign up on the spot: everything an account needs is in this one box */
  const field = (label, type, auto, max) => '<input type="' + type + '" placeholder="' + label + '" aria-label="' + label + '" autocomplete="' + auto + '" autocapitalize="off" spellcheck="false"' + (max ? ' maxlength="' + max + '"' : '') + '>';
  const join = make('form', 'a13-join',
    '<h2>New to Drafts? <span>Sign up</span></h2><div>' + field('Full name', 'text', 'name', 30) + field('Username', 'text', 'off', 20) +
    field('Email', 'email', 'email') + field('Password', 'password', 'new-password') +
    '<p class="err13" role="alert"></p><button type="submit">Sign up for Drafts</button></div>');
  join.noValidate = true;
  join.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); join.requestSubmit(); } });
  join.onsubmit = async e => {
    e.preventDefault();
    const [name, handle, email, password] = [...join.querySelectorAll('input')].map((i, n) => n === 3 ? i.value : i.value.trim());
    const err = join.querySelector('.err13'), go = join.querySelector('button'), who = handle.replace(/^@+/, '');
    const fail = m => { err.textContent = m; go.disabled = false; };
    if (go.disabled) return;
    err.textContent = '';
    if (!name) return fail('Enter your name.');
    if (!/^\w{2,20}$/.test(who)) return fail('Username: 2-20 letters, numbers or _');
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter a valid email.');
    if (password.length < 6) return fail('Password needs at least 6 characters.');
    go.disabled = true;
    const { data: problem } = await sb.rpc('handle_problem', { p_handle: who });
    if (problem) return fail(problem);
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { handle: who, name, color: '#38bdf8' } } });
    if (error) return fail(error.message);
    if (!data.session) fail('Check your email to confirm, then sign in.');
  };
  const right = make('div', 'a13-right'); right.append(form, join);
  const main = make('div', 'a13-main w13'); main.append(welcome, right);
  const foot = make('footer', 'a13-foot', '<span>© 2013 Drafts</span><a href="./">Regular Drafts</a><a href="blog/">Blog</a><a href="blog/the-history-of-drafts">History</a><a href="tickets/">Help</a>');
  auth.prepend(bar, main); auth.append(foot);

  /* ---------- signed in, wide screens ---------- */
  if (!wide) return;
  const app = $id('appView'), layout = app.querySelector('.layout'), nav = app.querySelector('.nav');
  const top = make('div', 't13'), inner = make('div', 'w13'), tools = make('div', 't13-tools');
  const brand = make('button', 't13-logo', PEN); brand.type = 'button'; brand.title = 'Home'; brand.onclick = () => goHome();
  const names = { navHome: 'Home', navNotifs: 'Connect', navExplore: 'Discover', navProfile: 'Me' };
  Object.entries(names).forEach(([id, label]) => {
    const b = $id(id); [...b.childNodes].filter(n => n.nodeType === 3 || n.tagName === 'SPAN').forEach(n => n.remove());
    b.insertBefore(text('span', '', label), b.querySelector('b'));
    nav.appendChild(b);
  });
  // everything 2013 did not have a tab for lives under the cog
  const menu = make('div', 't13-menu hide');
  ['navBookmarks', 'navBlog', 'navPlus', 'intBtn'].forEach(id => menu.appendChild($id(id)));
  menu.querySelector('#navPlus').insertAdjacentHTML('afterbegin', G13.ico('seal'));
  [['Settings', X_ICO.gear, () => openSettings()], ['Muted and blocked', X_ICO.block, () => openBlocked()], ['Install app', X_ICO.install, () => openInstall()], ['Log out', X_ICO.out, () => logoutUser()]].forEach(([label, ico, fn]) => {
    const b = make('button', '', ico); b.type = 'button'; b.appendChild(text('span', '', label)); b.onclick = fn; menu.appendChild(b);
  });
  const cog = make('button', 't13-cog', G13.ico('gear'));
  cog.type = 'button'; cog.title = 'More'; cog.setAttribute('aria-label', 'More');
  cog.onclick = e => { e.stopPropagation(); menu.classList.toggle('hide'); };
  document.addEventListener('click', e => { if (!e.target.closest('.t13-cog')) menu.classList.add('hide'); });
  const search = $id('searchBox');
  tools.append(search, $id('navDM'), $id('mePill'), cog, menu, app.querySelector('.post-btn'));
  inner.append(nav, brand, tools); top.appendChild(inner); app.prepend(top);
  placeSearch = () => { if (search.parentNode !== tools) tools.prepend(search); };   // it stays in the bar

  const side = make('aside', 'l13'), card = make('section', 'me13 box13');
  side.append(card, $id('inlineComposer'), $id('plusPromo'), $id('whoBox'), $id('trendBox'), app.querySelector('.legal'));
  layout.prepend(side);

  // the little profile card, redrawn when the account or its numbers change
  let last = '';
  function drawCard() {
    if (typeof me === 'undefined' || !me) return;
    const mine = posts.filter(p => p.user_id === me.id).length;
    const ing = follows.filter(f => f.follower === me.id).length, ers = follows.filter(f => f.followee === me.id).length;
    const key = [me.id, me.handle, me.display_name, me.avatar_url, mine, ing, ers].join('|');
    if (key === last) return;
    last = key; card.textContent = '';
    const who = make('button', 'who'); who.type = 'button'; who.onclick = () => openMyProfile();
    const av = avatar(me); av.onclick = null;
    const t = make('div'); t.append(text('b', '', me.display_name || me.handle), text('small', '', 'View my profile page'));
    who.append(av, t);
    const stats = make('div', 'stats');
    [[mine, 'Drafts'], [ing, 'Following'], [ers, 'Followers']].forEach(([n, l]) => {
      const c = make('button'); c.type = 'button'; c.onclick = () => openMyProfile();
      c.append(text('b', '', n.toLocaleString('en-US')), text('span', '', l)); stats.appendChild(c);
    });
    card.append(who, stats);
  }
  setInterval(drawCard, 1000);
  drawCard();
})();
