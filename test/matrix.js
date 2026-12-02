const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const page = await b.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#topnavInner .langitem');
  await new Promise(r => setTimeout(r, 1500));

  const langs = await page.$$eval('#topnavInner .langitem', e => e.map(x => x.dataset.lang));
  const subs = ['\u5b57\u6bcd','\u5b57\u6bcd\u677f','\u53e3\u8bed','\u8bed\u6cd5','\u8bfe\u672c','\u771f\u9898'];
  const rows = [];
  for (const l of langs) {
    for (const s of subs) {
      const r = await page.evaluate(async (l, s) => {
        const w = document.querySelector('#topnavInner .langwrap[data-lang="' + l + '"]');
        if (!w) return null;
        const b = [...w.querySelectorAll('.subbtn')].find(x => x.textContent.trim().startsWith(s) && !x.classList.contains('tbbtn'));
        if (!b) return null;
        b.click();
        await new Promise(r => setTimeout(r, 900));
        const g = document.querySelector('#grid');
        return {
          cards: g ? g.querySelectorAll('.card,.abccard,.thaicard,.examcard,.gramcard').length : 0,
          stats: document.querySelector('#stats').textContent.trim().slice(0, 48),
          title: document.querySelector('#title').textContent.trim().slice(0, 34),
          empty: document.querySelector('#empty') ? getComputedStyle(document.querySelector('#empty')).display : '-',
        };
      }, l, s);
      rows.push({ lang: l, sub: s, ...(r || { cards: -1 }) });
    }
  }
  console.log('lang | sub | cards | empty | stats');
  rows.forEach(r => console.log([r.lang, r.sub, r.cards, r.empty, r.stats].join(' | ')));
  console.log('\nPAGE ERRORS:', errs.length, errs.slice(0, 5).join(' || '));

  console.log('\n--- exam papers present? ---');
  const ex = await page.evaluate(() => {
    const out = {};
    try { out.EXAM_PAPERS_keys = Object.keys(window.EXAM_PAPERS || {}); } catch (e) { out.err = e.message; }
    return out;
  });
  console.log(JSON.stringify(ex));
  await b.close();
})();