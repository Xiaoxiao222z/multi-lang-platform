const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const page = await b.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#topnavInner .langitem');
  await new Promise(r => setTimeout(r, 1200));

  const langs = await page.$$eval('#topnavInner .langitem', e => e.map(x => x.dataset.lang));
  console.log('lang | examcards | stats | quiz-opens');
  for (const l of langs) {
    const r = await page.evaluate(async (l) => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="' + l + '"]');
      const b = [...w.querySelectorAll('.subbtn')].find(x => x.textContent.trim().startsWith('\u771f\u9898') && !x.classList.contains('tbbtn'));
      if (!b) return null;
      b.click();
      await new Promise(r => setTimeout(r, 900));
      const cards = document.querySelectorAll('#examgrid .examcard').length;
      const stats = document.querySelector('#stats').textContent.trim();
      let opens = 'n/a';
      const c = document.querySelector('#examgrid .examcard');
      if (c) { c.click(); await new Promise(r => setTimeout(r, 900));
        opens = document.querySelectorAll('#examgrid .examcard').length > 0 ? 'list-still' :
                (document.querySelector('.quizwrap') || document.querySelector('.quizaud') ? 'quiz-opened' : 'no-quiz'); }
      return { cards, stats, opens };
    }, l);
    if (r) console.log([l, r.cards, r.stats, r.opens].join(' | '));
  }

  console.log('\n--- Russian TEM-8 quiz deep check ---');
  const ru = await page.evaluate(async () => {
    const w = document.querySelector('#topnavInner .langwrap[data-lang="ru"]');
    const b = [...w.querySelectorAll('.subbtn')].find(x => x.textContent.trim().startsWith('\u771f\u9898') && !x.classList.contains('tbbtn'));
    b.click();
    await new Promise(r => setTimeout(r, 900));
    const sel = document.querySelector('#topnavInner .examSel');
    const opt = [...sel.options].find(o => o.value === 'ruzhuan8');
    sel.value = 'ruzhuan8';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 1200));
    const cards = document.querySelectorAll('#examgrid .examcard').length;
    document.querySelector('#examgrid .examcard').click();
    await new Promise(r => setTimeout(r, 1500));
    const q = {
      cards,
      quizWrap: !!document.querySelector('.quizwrap'),
      sections: [...document.querySelectorAll('.quizh')].map(e => e.textContent.trim()),
      optBtns: document.querySelectorAll('.optbtn').length,
      audio: document.querySelectorAll('audio').length,
      stats: document.querySelector('#stats').textContent.trim(),
    };
    return q;
  });
  console.log(JSON.stringify(ru, null, 2));

  console.log('\n--- answer a question ---');
  const ans = await page.evaluate(async () => {
    const b = document.querySelector('.optbtn');
    if (!b) return 'no-optbtn';
    b.click();
    await new Promise(r => setTimeout(r, 500));
    return { chosen: document.querySelectorAll('.optbtn.chosen, .optbtn.active, .optbtn.picked').length,
             cls: document.querySelector('.optbtn').className };
  });
  console.log(JSON.stringify(ans));
  console.log('PAGE ERRORS:', errs.length, errs.slice(0,3).join(' || '));
  await b.close();
})();