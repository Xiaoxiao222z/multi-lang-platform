const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://localhost:8787/';
const SUB = { ALPHA: '\u5b57\u6bcd', WORD: '\u5355\u8bcd', ORAL: '\u53e3\u8bed', GRAM: '\u8bed\u6cd5', BOOK: '\u8bfe\u672c', EXAM: '\u771f\u9898' };

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900, isMobile: false, deviceScaleFactor: 1 },
  { name: 'desktop-wide', width: 1920, height: 1080, isMobile: false, deviceScaleFactor: 1 },
  { name: 'tablet-ipad-portrait', width: 820, height: 1180, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'tablet-ipad-landscape', width: 1180, height: 820, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'tablet-small', width: 768, height: 1024, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: 'mobile-small', width: 360, height: 740, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: 'mobile-max', width: 430, height: 932, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
];

let passed = 0, failed = 0;
const failures = [];
function ok(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS  ' + name + (extra ? '  ' + extra : '')); }
  else { failed++; failures.push(name + (extra ? '  ' + extra : '')); console.log('  FAIL  ' + name + (extra ? '  ' + extra : '')); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openSub(page, label) {
  return page.evaluate((s) => {
    const b = [...document.querySelectorAll('#topnavInner .subbtn')].find((x) => x.textContent.trim() === s);
    if (!b) return false;
    const w = b.closest('.langwrap'); if (w) w.classList.add('open');
    b.click(); return true;
  }, label);
}
async function countContent(page) {
  return page.evaluate(() =>
    document.querySelectorAll('#grid .card, #grid .abccard, #grid .thaicard, #grid .examcard, #grid .gramcard').length
  );
}
async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  });
  const consoleErrors = [], pageErrors = [], failedRequests = [], httpErrors = [];

  for (const vp of VIEWPORTS) {
    console.log('\n=========== ' + vp.name.toUpperCase() + ' (' + vp.width + 'x' + vp.height + ') ===========');
    const page = await browser.newPage();
    await page.setViewport(vp);
    page.on('console', (m) => { if (m.type() !== 'error') return; const t = m.text();
      if (/Failed to load resource|net::ERR_|favicon/.test(t)) return;
      consoleErrors.push('[' + vp.name + '] ' + t); });
    page.on('pageerror', (e) => pageErrors.push('[' + vp.name + '] ' + e.message));
    page.on('requestfailed', (r) => { const u = r.url(); if (u.startsWith(BASE)) failedRequests.push('[' + vp.name + '] ' + u); });
    page.on('response', (r) => { if (r.status() >= 400) httpErrors.push('[' + vp.name + '] ' + r.status() + ' ' + r.url()); });

    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#topnavInner .langitem', { timeout: 40000 });
    await wait(1200);

    const navCount = await page.$$eval('#topnavInner .langitem', (e) => e.length);
    ok(vp.name + ': nav renders all languages', navCount === 11, '(' + navCount + ' items)');

    const cardCount = await page.$$eval('#grid .card', (e) => e.length);
    ok(vp.name + ': vocabulary grid rendered', cardCount > 0, '(' + cardCount + ' cards)');

    const overflow = await page.evaluate(() => {
      const d = document.documentElement, wide = [];
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0 && (r.right > d.clientWidth + 2 || r.left < -2))) return;
        if (el.closest('.topnav-inner')) return;
        wide.push(el.tagName + '.' + String(el.className || '').slice(0, 26) + ' right=' + Math.round(r.right));
      });
      return { scrollW: d.scrollWidth, clientW: d.clientWidth, offenders: wide.slice(0, 5) };
    });
    ok(vp.name + ': no horizontal page overflow', overflow.scrollW <= overflow.clientW + 2,
      '(scrollW=' + overflow.scrollW + ' clientW=' + overflow.clientW + ') ' + overflow.offenders.join(' | '));

    const navH = await page.evaluate(() => {
      const n = document.querySelector('#sidenav'), r = n.getBoundingClientRect();
      return { h: Math.round(r.height), rows: Math.round(r.height / 44) };
    });
    ok(vp.name + ': nav height reasonable (<25% viewport)', navH.h < vp.height * 0.25,
      '(nav=' + navH.h + 'px, vh=' + vp.height + ')');

    const langIds = await page.$$eval('#topnavInner .langitem', (e) => e.map((x) => x.dataset.lang));
    const target = langIds.find((l) => l !== 'ja') || langIds[0];
    await page.click('#topnavInner .langitem[data-lang="' + target + '"]');
    await wait(350);
    const ddOpen = await page.evaluate((t) => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="' + t + '"]');
      return w ? w.classList.contains('open') : false;
    }, target);
    ok(vp.name + ': language dropdown opens on click', ddOpen);

    const ddBox = await page.evaluate((t) => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="' + t + '"]');
      const d = w.querySelector('.dropdown'); const r = d.getBoundingClientRect();
      const st = getComputedStyle(d);
      return { vis: st.display !== 'none', left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), h: Math.round(r.height), vw: window.innerWidth, vh: window.innerHeight };
    }, target);
    ok(vp.name + ': dropdown panel inside viewport', ddBox.vis && ddBox.left >= -1 && ddBox.right <= ddBox.vw + 1 && ddBox.top >= 0 && ddBox.h > 0, JSON.stringify(ddBox));
    const subCount = await page.$$eval('#topnavInner .langwrap[data-lang="' + target + '"] .subbtn', (e) => e.length);
    ok(vp.name + ': dropdown lists subcategories', subCount >= 6, '(' + subCount + ' sub-buttons)');

    await page.evaluate((t) => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="' + t + '"]');
      w.classList.add('open');
      w.querySelector('.subbtn').click();
    }, target);
    await wait(900);
    const activeLang = await page.evaluate(() => {
      const a = document.querySelector('#topnavInner .langitem.active'); return a ? a.dataset.lang : null;
    });
    ok(vp.name + ': switching language updates nav+content', activeLang === target, '(active=' + activeLang + ')');
    const cards2 = await countContent(page);
    ok(vp.name + ': grid re-rendered after language switch', cards2 > 0, '(' + cards2 + ' items)');

    for (const key of ['ALPHA','WORD','ORAL','GRAM']) {
      const clicked = await openSub(page, SUB[key]);
      await wait(900);
      const n = await countContent(page);
      ok(vp.name + ': subcategory "' + SUB[key] + '" renders content', clicked && n > 0, '(' + n + ' items)');
    }

    await openSub(page, SUB.WORD);
    await wait(900);
    await page.click('#q');
    await page.type('#q', 'a', { delay: 25 });
    await wait(900);
    const sc = await page.evaluate(() => ({ cnt: document.querySelector('#cnt').textContent.trim(), cards: document.querySelectorAll('#grid .card').length }));
    ok(vp.name + ': search filters the grid', sc.cards > 0, '(' + sc.cnt + ')');
    await page.evaluate(() => { const q = document.querySelector('#q'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); });
    await wait(700);

    const filters = await page.evaluate(() => {
      const b = document.querySelector('#fBook'), l = document.querySelector('#fLesson');
      return { books: b ? b.options.length : 0, lessons: l ? l.options.length : 0 };
    });
    ok(vp.name + ': book/lesson filters populated', filters.books > 0 && filters.lessons > 0,
      '(books=' + filters.books + ' lessons=' + filters.lessons + ')');

    const pg = await page.evaluate(() => { const p = document.querySelector('#pager'); return { buttons: p ? p.querySelectorAll('button').length : 0, text: p ? p.textContent.trim().replace(/\s+/g,' ') : '' }; });
    ok(vp.name + ': pager rendered', pg.buttons > 0, '(' + pg.text + ')');

    const pgBefore = await page.evaluate(() => { const i = document.querySelector('#pager .info:last-child'); return i ? i.textContent.trim() : ''; });
    const wentNext = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('#pager button')];
      const nx = bs.find((b) => /2|\u4e0b\u4e00\u9875|\u4e0b\u9875/.test(b.textContent));
      if (!nx) return false; nx.click(); return true;
    });
    await wait(1000);
    const pgAfter = await page.evaluate(() => { const i = document.querySelector('#pager .info:last-child'); return i ? i.textContent.trim() : ''; });
    ok(vp.name + ': pager page navigation works', wentNext && pgBefore !== pgAfter && pgAfter.length > 0, '("' + pgBefore + '" -> "' + pgAfter + '")');

    const nowText = await page.evaluate(async () => {
      const c = document.querySelector('#grid .card'); if (!c) return '';
      c.click(); await new Promise((r) => setTimeout(r, 400));
      return document.querySelector('#now').textContent.trim();
    });
    ok(vp.name + ': clicking a card triggers playback UI', nowText.length > 0, '("' + nowText + '")');
    await page.click('#btnStop'); await wait(300);

    await page.click('#btnFull'); await wait(600);
    const fsOpen = await page.evaluate(() => { const o = document.querySelector('#fsOverlay'); return !!o && getComputedStyle(o).display !== 'none'; });
    ok(vp.name + ': fullscreen overlay opens', fsOpen);
    const fsW1 = await page.$eval('#fsWord', (e) => e.textContent.trim());
    ok(vp.name + ': fullscreen shows a word', fsW1.length > 0, '("' + fsW1 + '")');
    await page.click('#fsNext'); await wait(500);
    const fsW2 = await page.$eval('#fsWord', (e) => e.textContent.trim());
    ok(vp.name + ': fullscreen next advances', fsW2.length > 0, '("' + fsW1 + '" -> "' + fsW2 + '")');
    await page.click('#fsExit'); await wait(500);
    const fsClosed = await page.evaluate(() => { const o = document.querySelector('#fsOverlay'); return !o || getComputedStyle(o).display === 'none'; });
    ok(vp.name + ': fullscreen exit closes overlay', fsClosed);

    await page.click('#btnSeq'); await wait(400);
    const seqOn = await page.evaluate(() => { const b = document.querySelector('#btnSeq'); return b.classList.contains('on') || b.classList.contains('primary'); });
    ok(vp.name + ': sequential-read button toggles state', seqOn);
    await page.click('#btnStop'); await wait(300);

    const lessonInfo = await page.evaluate(async () => {
      const L = 'th';
      const w0 = document.querySelector('#topnavInner .langwrap[data-lang="' + L + '"]');
      const b = [...w0.querySelectorAll('.subbtn')].find((x) => x.textContent.trim().startsWith('\u8bfe\u672c') && !x.classList.contains('tbbtn'));
      if (!b) return { step: 'no-sub' };
      b.click();
      await new Promise((r) => setTimeout(r, 1600));
      const w1 = document.querySelector('#topnavInner .langwrap[data-lang="' + L + '"]');
      const tb = w1 ? w1.querySelector('.tbbtn') : null;
      if (tb) { tb.click(); await new Promise((r) => setTimeout(r, 1600)); }
      const lc = document.querySelector('#grid .lessoncard');
      if (!lc) return { step: 'no-lesson-card', tb: !!tb, cards: document.querySelectorAll('#grid .card').length };
      lc.click();
      await new Promise((r) => setTimeout(r, 1600));
      return { step: 'clicked', open: document.querySelector('#lesOverlay').classList.contains('show'),
        lines: document.querySelectorAll('#lesBody .lesline').length, title: document.querySelector('#lesTitle').textContent.trim() };
    });
    ok(vp.name + ': textbook lesson overlay opens with content', lessonInfo.step === 'clicked' && lessonInfo.lines > 0,
      '(' + lessonInfo.step + ', title="' + (lessonInfo.title||'') + '", lines=' + (lessonInfo.lines||0) + ')');
    if (lessonInfo.open) {
      const ex = await page.evaluate(() => { document.querySelector('#lesExit').click(); return !document.querySelector('#lesOverlay').classList.contains('show'); });
      ok(vp.name + ': lesson overlay exit works', ex);
    }

    const examSecs = await page.evaluate(async () => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="ja"]');
      const b = [...w.querySelectorAll('.subbtn')].find((x) => x.textContent.trim().startsWith('\u771f\u9898') && !x.classList.contains('tbbtn'));
      if (!b) return { step: 'no-sub' };
      b.click();
      await new Promise((r) => setTimeout(r, 1000));
      const c = document.querySelector('#examgrid .examcard');
      if (!c) return { step: 'no-card' };
      c.click();
      await new Promise((r) => setTimeout(r, 500));
      const secs = c.querySelector('.examsecs');
      return { step: 'clicked', shown: !!secs && getComputedStyle(secs).display !== 'none', chips: secs ? secs.querySelectorAll('.examsec').length : 0 };
    });
    ok(vp.name + ': exam paper expands its section chips', examSecs.shown && examSecs.chips > 0, JSON.stringify(examSecs));

    if (vp.isMobile) {
      const small = await page.evaluate(() => {
        const bad = [];
        document.querySelectorAll('.btn, .langitem, .subbtn, #pager button, .toolbar select, .toolbar input, .tbbtn').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.height < 28) bad.push(el.tagName + '.' + String(el.className||'').slice(0,20) + '=' + Math.round(r.height));
        });
        return bad.slice(0, 8);
      });
      ok(vp.name + ': tap targets >= 28px tall', small.length === 0, small.join(' | '));
    }
    await page.close();
  }
  await browser.close();
  console.log('\n=========== GLOBAL ===========');
  ok('no uncaught JS page errors', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
  ok('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
  ok('no failed local resource requests', failedRequests.length === 0, failedRequests.slice(0, 5).join(' | '));
  ok('no HTTP 4xx/5xx responses', httpErrors.length === 0, Array.from(new Set(httpErrors)).slice(0, 5).join(' | '));

  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const localPaths = src.match(/(?<![A-Za-z0-9_])[A-Za-z]:[\\/][^"'\s)]+/g) || [];
  const fileProto = src.match(/file:\/\/\/[^"'\s)]+/g) || [];
  ok('source has no local absolute paths', localPaths.length === 0, localPaths.slice(0, 3).join(' | '));
  ok('source has no file:// links', fileProto.length === 0, fileProto.slice(0, 3).join(' | '));
  const secretRe = [/sk-[A-Za-z0-9]{16,}/, /AIza[0-9A-Za-z_-]{30,}/, /AKIA[0-9A-Z]{16}/,
    /(api[_-]?key|apikey|secret[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[:=]\s*["'][A-Za-z0-9_\-]{12,}/i];
  const hits = secretRe.filter((re) => re.test(src)).map((re) => re.source);
  ok('source exposes no API keys / secrets', hits.length === 0, hits.join(' | '));

  console.log('\n=========== SUMMARY ===========');
  console.log('PASSED: ' + passed + '   FAILED: ' + failed);
  if (failures.length) { console.log('\nFailures:'); failures.forEach((f) => console.log('  - ' + f)); }
  fs.writeFileSync(path.join(__dirname, '..', 'test-report.json'), JSON.stringify({ passed, failed, failures }, null, 2));
  process.exit(failed ? 1 : 0);
}

run().catch((e) => { console.error('FATAL', e); process.exit(2); });