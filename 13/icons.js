// Drafts13 symbols: solid, chunky glyphs like the ones of 2013. Swaps them in wherever Drafts draws its outline icons.
(function () {
  const svg = (body, cls) => '<svg class="' + (cls || 'xi') + '" data-g13 viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">' + body + '</svg>';
  const p = d => '<path d="' + d + '"/>';
  const line = (d, w) => '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="' + (w || 2.8) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const ring = (n, out, inn, flat) => {   // a star or cog outline round the middle
    let d = '';
    for (let i = 0; i < n * (flat ? 4 : 2); i++) {
      const r = flat ? (i % 4 < 2 ? out : inn) : (i % 2 ? inn : out), a = (i / (n * (flat ? 4 : 2))) * 2 * Math.PI + (flat ? .12 : 0);
      d += (i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2);
    }
    return d + 'z';
  };
  const person = 'M9 3.500a4.300 4.300 0 1 1 0 8.600 4.300 4.300 0 0 1 0-8.600zM1.500 20.500c0-4 3.200-6.600 7.500-6.600s7.500 2.600 7.500 6.600z';
  const G = {
    home: p('M12 2.500 1.500 11.500h3v10h5.500v-6.500h4v6.500h5.500v-10h3z'),
    connect: line('M15.600 8.400V13a2.700 2.700 0 0 0 5.400 0v-1a9 9 0 1 0-4 7.500', 2.6) + '<circle cx="12" cy="12" r="3.600" fill="none" stroke="currentColor" stroke-width="2.600"/>',
    discover: line('M10 3.500 8 20.500M17 3.500l-2 17M4.500 8.800h16.500M3 15.200h16.500'),
    me: p('M12 2.500a4.800 4.800 0 1 1 0 9.600 4.800 4.800 0 0 1 0-9.600zM3 21.500c0-4.600 3.600-7.400 9-7.400s9 2.800 9 7.400z'),
    mail: p('M2 5h20v1.800l-10 6.400L2 6.800zM2 9.200l10 6.400 10-6.400V19H2z'),
    gear: p(ring(8, 11, 8.4, true) + 'M12 8.200a3.800 3.800 0 1 0 0 7.600 3.800 3.800 0 0 0 0-7.600z'),
    search: '<circle cx="10.500" cy="10.500" r="6" fill="none" stroke="currentColor" stroke-width="3"/>' + line('M15 15l5.500 5.500', 3.4),
    compose: p('M3 5h10l-2.500 2.500h-5v11h11v-5L19 11v10H3z') + p('M8.800 15.500 9.800 11.700 18.700 2.800a1.900 1.900 0 0 1 2.700 2.700L12.600 14.500z'),
    camera: p('M8.500 4h7L17 6.500h4.500a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1h-19a1 1 0 0 1-1-1V7.500a1 1 0 0 1 1-1H7zM12 8.800a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400z'),
    gif: '<rect x="1.500" y="4" width="21" height="16" rx="3"/><text x="12" y="15.300" text-anchor="middle" font-size="9" font-weight="700" font-family="Arial,sans-serif" style="fill:#fff">GIF</text>',
    poll: p('M3.500 11h4.500v10H3.500zM9.800 3h4.500v18H9.800zM16 14h4.500v7H16z'),
    smile: p('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM8.500 7.800a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zM15.500 7.800a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zM6.800 14c.8 2.5 2.800 4 5.200 4s4.400-1.500 5.200-4z'),
    blur: p('M12 5c5 0 8.800 3.500 10.500 7-1.700 3.500-5.500 7-10.500 7S3.200 15.500 1.500 12C3.200 8.500 7 5 12 5zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z') + line('M4 21 20 3', 2.4),
    clock: p('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM10.700 6v7l5.200 3.100 1.400-2.300-4-2.400V6z'),
    bookmark: p('M5 2.500h14V22l-7-4.800L5 22z'),
    link: line('M10 13a5 5 0 0 0 7.500.5l3-3a5 5 0 0 0-7-7l-1.700 1.700M14 11a5 5 0 0 0-7.500-.5l-3 3a5 5 0 0 0 7 7l1.700-1.700'),
    trash: p('M9 3h6l1 2h4v2.500H4V5h4zM6 9h12l-1 12H7z'),
    pin: p('M8 2h8v2l-1.500 1v5l3.500 3v2h-5v5l-1 3-1-3v-5H6v-2l3.500-3V5L8 4z'),
    follow: p(person + 'M18 6h2.500v3H23.500v2.500h-3v3H18v-3h-3V9h3z'),
    unfollow: p(person + 'M15 9h8.500v2.500H15z'),
    mute: p('M12 3.500 6.500 8.500H2v7h4.500L12 20.500z') + line('M15.500 9l6 6M21.500 9l-6 6', 2.4),
    block: '<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="3"/>' + line('M6 6l12 12', 3),
    flag: p('M3.500 2.500H6V22H3.500zM7.500 3.500h13.500L17.500 8.500 21 14H7.500z'),
    blog: p('M4 2h11l5 5v15H4zM7.500 10v2h9v-2zM7.500 14v2h9v-2z'),
    install: p('M9.500 3h5v7.500h4.500L12 18l-7-7.500h4.500zM3.500 19h17v3h-17z'),
    palette: p('M12 2a10 10 0 1 0 0 20c1.500 0 2.200-1 1.800-2.200-.6-1.600.2-2.800 2-2.800H18a4 4 0 0 0 4-4C22 6.600 17.500 2 12 2zM7 10a1.700 1.700 0 1 0 0 3.400A1.700 1.700 0 0 0 7 10zM9.500 5.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM15 5.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z'),
    out: p('M3 3h10v4.500h-2.500v-2h-5v13h5v-2H13V21H3zM14.500 6.500 22 12l-7.500 5.500V14H9v-4h5.500z'),
    seal: p(ring(12, 11, 9.2)) + '<path d="m7.800 12.200 2.900 2.900 5.500-5.800" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
    grid: p('M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z'),
    lock: p('M7 10V8a5 5 0 0 1 10 0v2h2.500v11.500h-15V10zM9.500 10h5V8a2.500 2.500 0 0 0-5 0z'),
    shield: p('M12 2l8.500 3.200V11c0 5.500-3.600 9-8.500 11-4.900-2-8.500-5.500-8.500-11V5.200z'),
    access: p('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM12 5a1.800 1.800 0 1 0 0 3.600A1.800 1.800 0 0 0 12 5zM6 9v2l4 .8v2.700L8.500 19l1.900.6 1.600-4 1.600 4 1.900-.6-1.5-4.500v-2.7l4-.8V9z'),
    sliders: p('M3 6h8V4h4v2h6v2.500h-6v2h-4v-2H3zM3 15.500h3v-2h4v2h11V18H10v2H6v-2H3z'),
    info: p('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM10.500 10v8h3v-8zM12 5.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z'),
    bellOff: p('M12 2.500c4 0 6 3 6 6.500 0 5 2 7 3 8H3c1-1 3-3 3-8 0-3.500 2-6.500 6-6.500zM9.500 19h5a2.500 2.500 0 0 1-5 0z') + line('M3 3l18 18', 2.4),
    send: p('M2 3l21 9-21 9 3-7.500 10-1.500-10-1.500z'),
    copy: p('M8 8h13v13H8zM3 3h13v3.500H6.500V16H3z'),
    reply: p('M10 4.500 2 11.500l8 7V14c5.200 0 8.700 1.600 11 5.500C20.600 13 16.800 9.300 10 8.800z'),
    repost: p('M6 5 1.500 10H4.500v8.500H14L11.500 15.800H7.500V10H10.500zM18 19l4.500-5h-3V5.500H10L12.500 8.200h4V14H13.500z'),
    star: p('M12 2.500 14.900 8.700l6.600.9-4.800 4.700 1.200 6.700L12 17.700 6.100 21l1.200-6.700L2.500 9.600l6.600-.9z'),
    dots: p('M5 9.700a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM12 9.700a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM19 9.700a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600z'),
    back: p('M11 4 3 12l8 8v-5h10V9H11z'),
    calendar: p('M3 5h3V2.500h2.500V5h7V2.500H18V5h3v16H3zM5.500 10v8.500h13V10zM7.500 12h3v3h-3z'),
    place: p('M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zM12 6.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z'),
    at: line('M15.600 8.400V13a2.700 2.700 0 0 0 5.400 0v-1a9 9 0 1 0-4 7.500', 2.4) + '<circle cx="12" cy="12" r="3.600" fill="none" stroke="currentColor" stroke-width="2.400"/>',
    text: p('M3 5h18v2.500H3zM3 11h18v2.500H3zM3 17h12v2.500H3z'),
    key: p('M15 2a7 7 0 1 1-2.2 13.600L10.500 18H8v2.500H5.500V22H2v-4l6.400-6.600A7 7 0 0 1 15 2zM17 5.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'),
    devices: p('M2 4h15v4h-2V6.500H4v8h8V17H2zM14 10h8v11h-8zM16 12v6h4v-6z')
  };
  const ico = n => svg(G[n]);
  window.G13 = { ico, fill: n => svg(G[n], 'xi') };

  const map = (o, names) => { for (const k in names) if (o[k] !== undefined) o[k] = ico(names[k]); };
  map(X_ICO, { reply: 'reply', repost: 'repost', like: 'star', liked: 'star', more: 'dots', bm: 'bookmark', bmOn: 'bookmark', share: 'send', quote: 'compose', link: 'link', mail: 'mail', trash: 'trash', pin: 'pin', follow: 'follow', unfollow: 'unfollow', mute: 'mute', block: 'block', flag: 'flag', stats: 'poll', user: 'me', gear: 'gear', blog: 'blog', install: 'install', palette: 'palette', out: 'out', plusSeal: 'seal', grid: 'grid' });
  map(SX_ICO, { lock: 'lock', shield: 'shield', access: 'access', sliders: 'sliders', more: 'dots', search: 'search', back: 'back', at: 'at', download: 'install', key: 'key', text: 'text', edit: 'compose', devices: 'devices' });
  map(DM_ICO, { compose: 'compose', bellOff: 'bellOff', info: 'info', image: 'camera', smile: 'smile', send: 'send', more: 'dots', reply: 'reply', copy: 'copy', trash: 'trash' });
  map(ICONS, { reply: 'reply', repost: 'repost', quote: 'compose', trash: 'trash', calendar: 'calendar', arrowLeft: 'back', heart: 'star', heartFill: 'star' });
  map(EP_ICO, { pin: 'place', link: 'link' });

  // the icons written straight into the page, and the ones Drafts draws later
  const spots = [['#navHome', 'home'], ['#navNotifs', 'connect'], ['#navExplore', 'discover'], ['#navProfile', 'me'], ['#navDM', 'mail'],
    ['#navBookmarks', 'bookmark'], ['#navBlog', 'blog'], ['#intBtn', 'grid'], ['.post-btn', 'compose'], ['.dm-fab', 'compose'], ['.search', 'search'], ['.dm-search', 'search'], ['.sx-find', 'search'],
    ['[title="Media"]', 'camera'], ['[title="Add photo"]', 'camera'], ['[title^="GIF"]', 'gif'], ['[title="Poll"]', 'poll'], ['[title="Emoji"]', 'smile'], ['[title^="Blur"]', 'blur'], ['[title^="Schedule"]', 'clock'],
    ['.dm-att', 'camera'], ['.dm-bar .btn-post', 'send']];
  function swap() {
    for (const [sel, name] of spots) document.querySelectorAll(sel + ' svg:not([data-g13])').forEach(s => {
      s.setAttribute('data-g13', ''); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'currentColor'); s.setAttribute('fill-rule', 'evenodd'); s.setAttribute('stroke', 'none'); s.innerHTML = G[name];
    });
  }
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; swap(); }); }).observe(document.body, { childList: true, subtree: true });
  swap();
})();
