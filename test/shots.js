const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://localhost:8787/';
const OUT = path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  });
  const VPS = [
    { n: 'desktop', w: 1440, h: 900 },
    { n: 'tablet', w: 820, h: 1180 },
    { n: 'mobile', w: 390, h: 844 },
  ];
  for (const v of VPS) {
    const page = await browser.newPage();
    await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1, isMobile: v.w < 900, hasTouch: v.w < 900 });
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#topnavInner .langitem', { timeout: 40000 });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(OUT, v.n + '-1-home.png') });
    await page.evaluate(() => document.querySelectorAll('#topnavInner .langitem')[4].click());
    await new Promise(r => setTimeout(r, 700));
    await page.screenshot({ path: path.join(OUT, v.n + '-2-dropdown.png') });
    await page.evaluate(() => { document.body.click(); });
    await new Promise(r => setTimeout(r, 400));
    await page.evaluate(() => {
      const w = document.querySelector('#topnavInner .langwrap[data-lang="ja"]');
      const b = [...w.querySelectorAll('.subbtn')].find(x => x.textContent.trim().startsWith('\u771f\u9898') && !x.classList.contains('tbbtn'));
      b.click();
    });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(OUT, v.n + '-3-exam.png') });
    await page.evaluate(() => document.querySelector('#examgrid .examcard').click());
    await new Promise(r => setTimeout(r, 600));
    await page.screenshot({ path: path.join(OUT, v.n + '-4-exam-open.png') });
    await page.close();
    console.log('shots: ' + v.n);
  }
  await browser.close();
  console.log('OUT=' + OUT);
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });