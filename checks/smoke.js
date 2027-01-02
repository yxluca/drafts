// Opens the site in real browsers, against the pretend backend, and fails if something visibly breaks.
const fs = require('fs'), path = require('path'), playwright = require('playwright');
const fake = require('./fake-backend.js');
const R = path.join(__dirname, '..');
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', svg: 'image/svg+xml' };
// WebKit is the engine behind Safari, including on iPad
const SETUPS = { 'desktop Chrome': ['chromium', { viewport: { width: 1280, height: 850 } }], 'iPad Safari': ['webkit', playwright.devices['iPad (gen 7) landscape']] };
const only = process.env.BROWSERS && process.env.BROWSERS.split(',');
const bad = [];

async function open(browser, opts, signedIn, page) {
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block' });
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.host === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: u.pathname.includes('supabase') ? fake(signedIn) : '' });
    if (u.host !== 'drafts.test') return route.abort();
    let file = path.join(R, u.pathname.replace(/^\/drafts\//, '/'));
    if (u.pathname.endsWith('/')) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(file);
    if (file.endsWith('.html')) body = body.toString().replace(/ integrity="[^"]*"/g, '');
    return route.fulfill({ contentType: types[file.split('.').pop()] || 'text/plain', body });
  });
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto('http://drafts.test/drafts/' + page);
  await p.waitForTimeout(2500);
  return { p, ctx, errors };
}

async function check(name, fn) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { bad.push(name); console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); }
}
const must = (cond, what) => { if (!cond) throw new Error(what); };

(async () => {
  for (const [setup, [engine, opts]] of Object.entries(SETUPS)) {
    if (only && !only.includes(engine)) continue;
    const browser = await playwright[engine].launch();
    const visit = (signedIn, page, fn) => async () => {
      const s = await open(browser, opts, signedIn, page);
      try { await fn(s.p); must(!s.errors.length, 'page error: ' + s.errors[0]); } finally { await s.ctx.close(); }
    };
    await check(`${setup}: sign-in page`, visit(false, '', async p => {
      must(await p.isVisible('#aGo'), 'no sign-in button');
      must(await p.isVisible('#aForgot'), 'no "Forgot password?"');
    }));
    await check(`${setup}: home feed`, visit(true, '', async p => {
      must(await p.getByText('movie night on friday?').first().isVisible(), 'posts do not show');
    }));
    await check(`${setup}: Plus seal turns and fills on hover`, visit(true, '', async p => {
      const opacity = () => p.evaluate(() => +getComputedStyle(document.querySelector('#navPlus .ps-fill')).opacity);
      const running = () => p.evaluate(() => document.querySelector('#navPlus .ps-turn').getAnimations().some(a => a.playState === 'running'));
      must(await running(), 'the seal is not turning');
      await p.hover('#navPlus'); await p.waitForTimeout(700);
      must(await opacity() === 1, 'the colour does not appear on hover');
      must(await running(), 'the seal stops on hover');
    }));
    await check(`${setup}: Plus requests panel slides in and out`, visit(true, '', async p => {
      const moving = id => p.evaluate(i => (document.getElementById(i)?.getAnimations() || []).map(a => a.animationName), id);
      await p.click('#navPlus'); await p.waitForSelector('.pl-inbox'); await p.waitForTimeout(500);
      await p.click('.pl-inbox'); await p.waitForTimeout(60);
      must((await moving('plusD')).includes('plus-leave'), 'the pop up closes without animating');
      await p.waitForSelector('#plusSide .ps-card'); 
      must((await moving('plusSide')).includes('ps-in'), 'the panel does not slide in');
      await p.waitForTimeout(900); await p.click('#plusSide .plus-x'); await p.waitForTimeout(60);
      must((await moving('plusSide')).includes('ps-out'), 'the panel closes without animating');
      await p.waitForTimeout(500);
      must(!await p.isVisible('#plusSide'), 'the panel stays open');
    }));
    await check(`${setup}: a blurred post stays covered until tapped`, visit(true, '', async p => {
      const blur = () => p.evaluate(() => getComputedStyle(document.querySelector('#feed .spoil-in')).filter);
      must((await blur()).includes('blur'), 'the post is not blurred');
      await p.click('#feed .spoil-show'); await p.waitForTimeout(700);
      must(!(await blur()).includes('blur(14px)'), 'it does not uncover');
    }));
    await check(`${setup}: pinning a chat puts it first`, visit(true, '', async p => {
      await p.evaluate(() => { Route.hash = '#/messages/c2'; });
      await p.waitForSelector('.dm-ch .dm-pinb'); await p.click('.dm-ch .dm-pinb'); await p.waitForTimeout(500);
      await p.evaluate(() => { Route.hash = '#/messages'; }); await p.waitForTimeout(800);
      must((await p.locator('.dm-row').first().innerText()).includes('movie night'), 'the pinned chat is not first');
    }));
    await check(`${setup}: scheduling a post`, visit(true, '', async p => {
      await p.fill('#txt', 'see you later');
      await p.click('[title="Schedule"] >> visible=true'); await p.waitForSelector('.sc-in');
      await p.click('.sc-box .btn-post'); await p.waitForTimeout(500);
      must((await p.innerText('#send')) === 'Schedule', 'the button does not say Schedule');
      await p.click('#send'); await p.waitForTimeout(800);
      must((await p.inputValue('#txt')) === '', 'the box is not cleared');
      must((await p.innerText('#send')) === 'Post', 'the button does not go back to Post');
      await p.click('[title="Schedule"] >> visible=true'); await p.waitForTimeout(500);
      must((await p.innerText('.sc-list')).includes('see you later'), 'it is not listed as waiting');
      await p.click('.sc-del'); await p.click('.sc-del'); await p.waitForTimeout(500);
      must((await p.innerText('.sc-list')).includes('Nothing scheduled'), 'deleting it does not work');
    }));
    await check(`${setup}: every theme`, visit(true, '', async p => {
      for (const theme of ['blue', 'daylight', 'dark', 'light']) {
        const got = await p.evaluate(t => { setBaseTheme(t); const h = document.documentElement; return [h.getAttribute('data-theme'), h.hasAttribute('data-glow'), getComputedStyle(document.body).color]; }, theme);
        const want = { blue: [null, false], daylight: ['light', true], dark: ['dark', false], light: ['light', false] }[theme];
        must(got[0] === want[0] && got[1] === want[1], `${theme} did not apply`);
      }
    }));
    await check(`${setup}: Drafts13 sign-in`, visit(false, '13/', async p => {
      must(await p.isVisible('.a13-bar') && await p.isVisible('#aGo'), 'the 2013 sign-in page does not show');
      must((await p.innerText('.a13-foot')).includes('2013 Drafts'), 'the copyright is not 2013');
      must(!await p.isVisible('#aSwap'), 'modern Drafts sign up is still offered');
      await p.evaluate(() => { sb.auth.signUp = async a => { window.sent = a; return { data: { session: null }, error: null }; }; });
      for (const [label, value] of [['Full name', 'Sam'], ['Username', 'newsam'], ['Email', 'sam@example.com'], ['Password', 'longenough']]) await p.fill(`.a13-join input[aria-label="${label}"]`, value);
      await p.click('.a13-join button'); await p.waitForTimeout(700);
      const sent = await p.evaluate(() => window.sent);
      must(sent && sent.email === 'sam@example.com' && sent.options.data.handle === 'newsam', 'signing up from the box sends nothing');
      const [field, show] = [await p.locator('#aPass').boundingBox(), await p.locator('#aShow').boundingBox()];
      must(show.y > field.y && show.y + show.height < field.y + field.height, '"Show" sticks out of the password field');
    }));
    await check(`${setup}: Drafts13 timeline, a Draft and a profile`, visit(true, '13/', async p => {
      must(await p.locator('#feed').getByText('movie night on friday?').isVisible(), 'posts do not show');
      await p.locator('#feed .post .expand13').first().click(); await p.waitForTimeout(900);
      must(await p.isVisible('.detail-focus .a-more') && await p.isVisible('.foot13'), 'the Draft page is not laid out');
      must(await p.evaluate(() => document.querySelector('#feed').classList.contains('fade13')), 'an expanded Draft does not fade in');
      must(await p.evaluate(() => document.getAnimations().every(x => x.playState !== 'running' || x.animationName === 'f13')), 'something other than a fade is animating');
      must(await p.locator('#navHome svg:visible').count() === 1, 'a menu button shows two symbols');
      await p.click('.t13-cog'); must(await p.isVisible('.t13-menu #navPlus svg[data-g13]'), 'Plus has no symbol'); await p.click('.t13-cog');
      await p.evaluate(() => goHome()); await p.waitForTimeout(600);
      const mine = p.locator('#feed .post', { hasText: 'delete me' }).first();
      await p.fill('#txt', 'delete me'); await p.click('#send'); await p.waitForTimeout(900);
      await mine.hover(); await mine.locator('.a-del').click(); await p.click('#confirmD .cf-ok'); await p.waitForTimeout(900);
      must(!await p.locator('#feed .post', { hasText: 'delete me' }).count(), 'your own Draft cannot be deleted');
      must(p.url().includes('/13/'), 'it left Drafts13');
      await p.evaluate(() => openProfile('sam')); await p.waitForTimeout(900);
      must(await p.isVisible('.hero13') && await p.isVisible('.bar13'), 'the profile header is missing');
      const left = () => p.evaluate(() => Math.round(document.querySelector('#navHome').getBoundingClientRect().x));
      const before = await left(); await p.evaluate(() => { Route.hash = '#/messages/c1'; }); await p.waitForTimeout(900);
      must(await p.isVisible('#navHome > span:not(.ps)') && await p.evaluate(() => +getComputedStyle(document.querySelector('#navHome > span:not(.ps)')).opacity === 1), 'an open chat hides the menu names');
      must(await left() === before, 'the top bar moves when Messages opens');
    }));
    await check(`${setup}: the 2013 blog`, visit(false, '13/', async p => {
      await p.click('.a13-get a'); await p.waitForTimeout(2500);
      must(p.url().endsWith('/13/blog/'), 'the blog link leaves 2013: ' + p.url());
      must(await p.isVisible('.brand svg') && await p.isVisible('#top + #nav'), 'the 2013 blog is not laid out');
      must((await p.innerText('footer')).includes('2013 Drafts'), 'the copyright is not 2013');
    }));
    for (const page of ['admin/', 'tickets/', 'blog/']) await check(`${setup}: ${page}`, visit(true, page, async p => {
      must((await p.innerText('body')).trim().length > 20, 'the page is blank');
    }));
    await browser.close();
  }
  if (bad.length) { console.error(`\n${bad.length} check(s) failed`); process.exit(1); }
  console.log('\nbrowser checks passed');
})();
