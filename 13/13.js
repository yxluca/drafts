// The 2013 layout. It only moves the elements Drafts already has, so their buttons keep working.
(function () {
  const $id = id => document.getElementById(id);
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const logo = '<img src="icons/icon-192.png" alt="Drafts">';

  /* ---------- signed out ---------- */
  const auth = $id('authView'), form = auth.querySelector('.signin-main');
  const bar = make('div', 'a13-bar', '<div class="w13">' + logo + '<a href="./">Regular Drafts</a></div>');
  const tweet = (who, text) => '<li><i></i><p><b>' + who + '</b>' + text + '</p></li>';
  const feed = tweet('sam', 'movie night on friday?') + tweet('alex', 'that trip was unreal') + tweet('mia', 'posting before i overthink it') + tweet('sam', 'who has the photos');
  const welcome = make('div', 'a13-welcome',
    '<div class="a13-text"><h1>Welcome to Drafts.</h1><p>Say it before you overthink it, and see what your friends are up to.</p></div>' +
    '<div class="a13-phones" aria-hidden="true"><div class="a13-phone one"><div class="scr"><header>Home</header><ul>' + feed + '</ul></div></div>' +
    '<div class="a13-phone two"><div class="scr"><header>Draft</header><ul>' + tweet('mia', 'the night we all said one more episode') + '</ul><div class="pic"></div></div></div></div>' +
    '<div class="a13-get"><button type="button">Install the <b>Drafts app</b></button><a href="blog/">Read the blog</a></div>');
  welcome.querySelector('.a13-get button').onclick = () => openInstall();
  const join = make('div', 'a13-join',
    '<h2>New to Drafts? <span>Sign up</span></h2><div><input placeholder="Full name" maxlength="30" autocomplete="off" aria-label="Full name">' +
    '<input placeholder="Username" maxlength="20" autocapitalize="off" spellcheck="false" autocomplete="off" aria-label="Username">' +
    '<button type="button">Sign up for Drafts</button></div>');
  join.querySelector('button').onclick = () => {
    const [name, handle] = join.querySelectorAll('input');
    $id('aSwap').click(); $id('aName').value = name.value; $id('aHandle').value = handle.value; $id('aName').focus();
  };
  const right = make('div', 'a13-right'); right.append(form, join);
  const main = make('div', 'a13-main w13'); main.append(welcome, right);
  const foot = make('footer', 'a13-foot', '<a href="./">Drafts</a><a href="blog/">Blog</a><a href="blog/the-history-of-drafts">History</a><a href="tickets/">Tickets</a><span>© ' + new Date().getFullYear() + ' Drafts</span>');
  auth.prepend(bar, main); auth.append(foot);
  // while someone is signing up, the second box would only be in the way
  const steps = $id('aSteps'), syncJoin = () => join.classList.toggle('hide', !steps.classList.contains('hide'));
  new MutationObserver(syncJoin).observe(steps, { attributes: true }); syncJoin();

  /* ---------- signed in (wide screens; phones keep the Drafts layout in 2013 colours) ---------- */
  if (!matchMedia('(min-width: 900px)').matches) return;
  document.documentElement.classList.add('d13-wide');
  const app = $id('appView'), layout = app.querySelector('.layout'), nav = app.querySelector('.nav');
  const top = make('div', 't13'), inner = make('div', 'w13'), tools = make('div', 't13-tools');
  const brand = make('button', 't13-logo', logo); brand.type = 'button'; brand.title = 'Home'; brand.onclick = () => goHome();
  const names = { navHome: 'Home', navNotifs: 'Connect', navExplore: 'Discover', navProfile: 'Me' };
  Object.entries(names).forEach(([id, label]) => {
    const b = $id(id); [...b.childNodes].filter(n => n.nodeType === 3 || n.tagName === 'SPAN').forEach(n => n.remove());
    const s = make('span'); s.textContent = label; b.insertBefore(s, b.querySelector('b'));
    nav.appendChild(b);
  });
  // everything 2013 did not have a tab for lives under the cog
  const menu = make('div', 't13-menu hide');
  ['navBookmarks', 'navBlog', 'navPlus', 'intBtn', 'navMore'].forEach(id => menu.appendChild($id(id)));
  const cog = make('button', 't13-cog', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.500-2-3.400-2.300 1a7 7 0 0 0-2-1.200L14.200 3h-4.400l-.4 2.700a7 7 0 0 0-2 1.200l-2.300-1-2 3.400 2 1.500a7 7 0 0 0 0 2.400l-2 1.500 2 3.400 2.300-1a7 7 0 0 0 2 1.200l.4 2.700h4.400l.4-2.700a7 7 0 0 0 2-1.200l2.300 1 2-3.400-2-1.500c.1-.4.100-.8.100-1.200z"/></svg>');
  cog.type = 'button'; cog.title = 'More'; cog.setAttribute('aria-label', 'More');
  cog.onclick = e => { e.stopPropagation(); menu.classList.toggle('hide'); };
  document.addEventListener('click', e => { if (!e.target.closest('.t13-cog')) menu.classList.add('hide'); });
  tools.append($id('searchBox'), $id('navDM'), $id('mePill'), cog, menu, app.querySelector('.post-btn'));
  inner.append(nav, brand, tools); top.appendChild(inner); app.prepend(top);

  const side = make('aside', 'l13'), card = make('section', 'me13 box13');
  side.append(card, $id('inlineComposer'), $id('plusPromo'), $id('whoBox'), $id('trendBox'), app.querySelector('.legal'));
  layout.prepend(side);

  // the little profile card, redrawn when the account or its numbers change
  let last = '';
  function drawCard() {
    if (typeof me === 'undefined' || !me) return;
    const mine = posts.filter(p => p.user_id === me.id && !p.parent_id).length;
    const ing = follows.filter(f => f.follower === me.id).length, ers = follows.filter(f => f.followee === me.id).length;
    const key = [me.id, me.handle, me.display_name, me.avatar_url, mine, ing, ers].join('|');
    if (key === last) return;
    last = key; card.textContent = '';
    const who = make('button', 'who'); who.type = 'button'; who.onclick = () => openMyProfile();
    const av = avatar(me); av.onclick = null;
    const t = make('div'), b = make('b'), s = make('small'); b.textContent = me.display_name || me.handle; s.textContent = 'View my profile page'; t.append(b, s);
    who.append(av, t);
    const stats = make('div', 'stats');
    [[mine, 'Drafts'], [ing, 'Following'], [ers, 'Followers']].forEach(([n, l]) => {
      const c = make('button'); c.type = 'button'; c.onclick = () => openMyProfile();
      const num = make('b'), lab = make('span'); num.textContent = n; lab.textContent = l; c.append(num, lab); stats.appendChild(c);
    });
    card.append(who, stats);
  }
  // Drafts resets the box's hint when the composer changes mode, so keep putting the 2013 one back
  setInterval(() => { drawCard(); const t = $id('txt'); if (t.placeholder === 'What’s happening?') t.placeholder = 'Compose new Draft...'; }, 1000);
  drawCard(); $id('txt').placeholder = 'Compose new Draft...';
})();
