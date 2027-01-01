// Clean addresses on GitHub Pages. The code keeps thinking in "#/page" strings; this maps them to real paths,
// so /drafts/#/profile/name shows as /drafts/profile/name. 404.html brings deep links back here.
window.Route = (function () {
  var dir = location.pathname.replace(/[^\/]*$/, '');   // the folder this page really lives in
  var blog = document.documentElement.getAttribute('data-router') === 'blog';
  // keep relative files (css, icons, blog/) pointing at that folder after the address changes
  var base = document.createElement('base'); base.href = dir; document.head.appendChild(base);

  function url(h) {
    var rest = String(h || '').replace(/^#?\/?/, '');
    if (blog) rest = rest.replace(/^p\//, '');           // blog posts sit right under /blog/
    return dir + rest;
  }
  function get() {
    var rest = location.pathname.indexOf(dir) === 0 ? location.pathname.slice(dir.length).replace(/\/+$/, '') : '';
    if (!rest || rest === 'index.html') return '';
    if (blog && !/^(c|new|edit)(\/|$)/.test(rest)) rest = 'p/' + rest;
    return '#/' + rest;
  }
  function replace(h) { history.replaceState(null, '', url(h)); }
  function changed() { dispatchEvent(new Event('hashchange')); }
  function go(h) {
    if (url(h) === location.pathname) return;
    history.pushState(null, '', url(h));
    setTimeout(changed, 0);                              // same timing as a real hash change
  }

  // arriving from 404.html, or from an old #/ link
  var from = new URLSearchParams(location.search).get('p');
  if (from) history.replaceState(null, '', dir + from.replace(/^\/+/, '') + location.hash);
  if (location.hash.indexOf('#/') === 0) replace(location.hash);

  addEventListener('hashchange', function () { if (location.hash.indexOf('#/') === 0) replace(location.hash); });
  addEventListener('popstate', function () { if (location.hash.indexOf('#/') !== 0) changed(); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a || a.target === '_blank' || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); go(a.getAttribute('href'));
  }, true);

  return {
    get hash() { return get(); },
    set hash(h) { go(h); },
    replace: replace,
    full: function (h) { return location.origin + url(h); }
  };
})();
