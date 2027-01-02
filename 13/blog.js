// The Drafts blog, 2013. Runs after blog/index.html's own script and rearranges what it draws.
(function () {
  const h = document.documentElement;
  ['data-theme', 'data-glow', 'data-fx'].forEach(a => h.removeAttribute(a));
  // nothing bounces or slides here
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames) { return animate.call(this, frames, 0); };

  const PEN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 20.500 4.800 14 15.600 3.200a2.600 2.600 0 0 1 3.700 0l1.500 1.500a2.600 2.600 0 0 1 0 3.700L10 19.200zM13 20h8v2.500h-8z"/></svg>';
  const brand = document.querySelector('.brand');
  brand.innerHTML = PEN + 'Drafts <span>Blog</span>';
  $('top').after($('nav'));                              // the sections are the tabs of the sheet
  // "Drafts" means the 2013 one from here
  const home = root => (root || document).querySelectorAll('a[href="../"]').forEach(a => a.setAttribute('href', '../13/'));

  const make = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const month = d => new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const list0 = viewList;
  viewList = function () {
    list0();
    const app = $('app'), section = app.querySelector('.cols > section'), aside = app.querySelector('.aside');
    if (!section) return home();
    const feat = app.querySelector('.feat');
    if (feat) section.prepend(feat);                      // one column of stories, newest first
    section.querySelectorAll('.feat, .item').forEach(a => a.querySelector('div').appendChild(make('span', 'more13', 'Continue reading →')));
    const months = new Map();
    posts.forEach(p => { const m = month(p.created_at); months.set(m, [...(months.get(m) || []), p]); });
    const box = make('div', 'box archive13', '<div class="label">Archive</div>');
    months.forEach((all, m) => {
      box.appendChild(make('b', '', esc(m)));
      all.forEach(p => { const a = make('a', '', esc(p.title)); a.href = '#/p/' + p.slug; box.appendChild(a); });
    });
    aside.appendChild(box);
    home();
  };
  const post0 = viewPost;
  viewPost = function (slug) { post0(slug); home(); };

  $('year').textContent = '2013';
  home();
})();
