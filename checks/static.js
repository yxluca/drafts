// Quick checks that need no browser: broken JavaScript, and a forgotten version bump.
const fs = require('fs'), path = require('path'), vm = require('vm'), { execSync } = require('child_process');
const R = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(R, f), 'utf8');
const git = c => execSync('git ' + c, { cwd: R, encoding: 'utf8' });
const files = git('ls-files').split('\n').filter(f => f && !f.startsWith('checks/'));
const bad = [];

for (const f of files) {
  const scripts = f.endsWith('.js') ? [read(f)] : f.endsWith('.html') ? [...read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]) : [];
  for (const code of scripts) try { new vm.Script(code, { filename: f }); } catch (e) { bad.push(`${f}: ${e.message}`); }
}

const versions = html => [...html.matchAll(/\?v=(\d+)/g)].map(m => +m[1]);
const all = files.filter(f => f.endsWith('.html')).flatMap(f => versions(read(f)));
if (new Set(all).size > 1) bad.push('the pages ask for different ?v= numbers: ' + [...new Set(all)].join(', '));

const base = process.env.BASE;
if (base) {
  const changed = git(`diff --name-only ${base}...HEAD`).split('\n').filter(Boolean);
  const site = changed.filter(f => /\.(html|js|css)$/.test(f) && !/^(checks|\.github)\//.test(f));
  const label = text => (text.match(/It was (v[\d.]+)/) || [])[1];
  if (site.length && label(read('CLAUDE.md')) === label(git(`show ${base}:CLAUDE.md`))) bad.push('the site changed but the version number in CLAUDE.md did not');
  // files loaded with ?v= are kept by browsers until that number changes
  const cached = site.filter(f => /\.(js|css)$/.test(f) && f !== 'sw.js');
  if (cached.length && Math.max(...all) <= Math.max(...versions(git(`show ${base}:index.html`)))) bad.push(`${cached.join(', ')} changed but ?v= was not raised, so browsers may keep the old copy`);
}

if (bad.length) { console.error(bad.map(b => 'FAIL ' + b).join('\n')); process.exit(1); }
console.log('static checks passed');
