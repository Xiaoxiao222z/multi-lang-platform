const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const page = await b.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on('pageerror', e => console.log('PAGEERROR:', e.message));
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#topnavInner .langitem');
  await new Promise(r => setTimeout(r, 1500));

  const probe = async (lang, sub) => {
    const info = await page.evaluate(async (l, s) => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="' + l + '"]');
      const b = [...w.querySelectorAll('.subbtn')].find(x => x.textContent.trim().startsWith(s));
      if (!b) return { step: 'no-subbtn' };
      b.click();
      await new Promise(r => setTimeout(r, 1200));
      const empty = document.querySelector('#empty');
      return {
        lang: l, sub: s,
        gridCards: document.querySelectorAll('#grid .card').length,
        emptyDisplay: empty ? getComputedStyle(empty).display : 'n/a',
        emptyText: empty ? empty.textContent.trim() : '',
        stats: document.querySelector('#stats').textContent.trim(),
        title: document.querySelector('#title').textContent.trim().slice(0, 60),
      };
    }, lang, sub);
    console.log(JSON.stringify(info));
    return info;
  };

  console.log('--- 课本 coverage by language ---');
  for (const l of ['ja','ko','ru','es','vi','fr','th','ar','my','en','de']) await probe(l, '\u8bfe\u672c');

  console.log('\n--- now pick a real textbook (th / jichu) ---');
  await page.evaluate(async () => {
    const w = document.querySelector('#topnavInner .langwrap[data-lang="th"]');
    const tb = w.querySelector('.tbbtn');
    if (tb) tb.click();
    await new Promise(r => setTimeout(r, 1500));
  });
  const th = await page.evaluate(() => ({
    gridCards: document.querySelectorAll('#grid .lessoncard').length,
    stats: document.querySelector('#stats').textContent.trim(),
  }));
  console.log('th lesson cards:', JSON.stringify(th));

  await page.evaluate(async () => {
    const c = document.querySelector('#grid .lessoncard');
    if (c) c.click();
    await new Promise(r => setTimeout(r, 1200));
  });
  const ov = await page.evaluate(() => ({
    open: document.querySelector('#lesOverlay').classList.contains('show'),
    title: document.querySelector('#lesTitle').textContent.trim(),
    lines: document.querySelectorAll('#lesBody .lesline').length,
  }));
  console.log('th overlay:', JSON.stringify(ov));
  await b.close();
})();