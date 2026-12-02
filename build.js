const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const copy = (rel) => {
  const src = path.join(ROOT, rel);
  const dst = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  const kb = (fs.statSync(dst).size / 1024).toFixed(1);
  console.log('  + ' + rel + '  (' + kb + ' KB)');
};

copy('index.html');
copy('favicon.svg');

const headers = [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  X-Frame-Options: SAMEORIGIN',
  '  Permissions-Policy: geolocation=(), microphone=(), camera=()',
  '  Cross-Origin-Opener-Policy: same-origin',
  '',
  '/index.html',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  ''
].join('\n');
fs.writeFileSync(path.join(DIST, '_headers'), headers, 'utf8');
console.log('  + _headers');

fs.writeFileSync(path.join(DIST, '_redirects'), '/*  /index.html  200\n', 'utf8');
console.log('  + _redirects');

console.log('\ndist ready: ' + DIST);