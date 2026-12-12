// Take Emberdeck's 4 entry screenshots (real renders via ?shot= staging) and
// run a click-through QA pass: menu -> map -> room -> play a card -> end turn.
const puppeteer = require('/home/hatch/workspace/makefun/token-radar-01/node_modules/puppeteer-core');
const fs = require('fs');

const BASE = 'http://localhost:8091';
const SHOTS = [
  { file: 'screenshots/1-cover.jpg', url: `${BASE}/?shot=cover&seed=7` },
  { file: 'screenshots/2-map.jpg', url: `${BASE}/?shot=map&seed=7` },
  { file: 'screenshots/3-reward.jpg', url: `${BASE}/?shot=reward&seed=7` },
  { file: 'screenshots/4-boss.jpg', url: `${BASE}/?shot=boss&seed=7` },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/home/hatch/.cache/puppeteer/chrome/linux-158.0.8127.91/chrome-linux64/chrome',
    headless: 'shell',
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-gl=swiftshader',
      '--enable-unsafe-swiftshader', '--window-size=1280,720'],
  });
  const errors = [];
  for (const shot of SHOTS) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(`${shot.file}: ${e.message}`));
    await page.setViewport({ width: 1280, height: 720 });
    await page.goto(shot.url, { waitUntil: 'load' });
    await sleep(1100);
    await page.screenshot({ path: shot.file, type: 'jpeg', quality: 84 });
    console.log(shot.file, 'bytes:', fs.statSync(shot.file).size);
    await page.close();
  }

  // QA playtest on a fresh run.
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`qa: ${e.message}`));
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await sleep(600);
  await page.click('#btn-start');
  await sleep(500);
  const reachable = await page.$$('.map-node.reachable');
  console.log('QA reachable rooms:', reachable.length);
  await reachable[0].click();
  await sleep(700);
  const qa1 = await page.evaluate(() => ({
    hand: document.querySelectorAll('.hand .card').length,
    enemies: document.querySelectorAll('.fighter.enemy').length,
    intents: [...document.querySelectorAll('.intent')].map((e) => e.textContent.trim()),
    energy: document.querySelector('.energy .orb b')?.textContent,
  }));
  console.log('QA combat:', JSON.stringify(qa1));
  // Play cards until energy/hand runs out, targeting when asked.
  for (let i = 0; i < 6; i++) {
    const played = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.hand .card:not(.unplayable)')];
      if (!cards.length) return false;
      cards[0].click();
      return true;
    });
    await sleep(450);
    await page.evaluate(() => {
      const t = document.querySelector('.fighter.enemy.targetable');
      if (t) t.click();
    });
    await sleep(450);
    if (!played) break;
  }
  const qa2 = await page.evaluate(() => ({
    hand: document.querySelectorAll('.hand .card').length,
    energy: document.querySelector('.energy .orb b')?.textContent,
    log: document.querySelector('.combat-log')?.textContent,
  }));
  console.log('QA after plays:', JSON.stringify(qa2));
  await page.click('#btn-end');
  await sleep(3200);
  const qa3 = await page.evaluate(() => ({
    hand: document.querySelectorAll('.hand .card').length,
    energy: document.querySelector('.energy .orb b')?.textContent,
    log: document.querySelector('.combat-log')?.textContent,
    hp: document.querySelector('.run-stats .hp b')?.textContent,
  }));
  console.log('QA after enemy turn:', JSON.stringify(qa3));
  await page.keyboard.press('d');
  await sleep(400);
  console.log('QA deck overlay cards:', await page.evaluate(
    () => document.querySelectorAll('.deck-grid .card').length));
  await page.keyboard.press('Escape');
  await browser.close();
  console.log('PAGEERRORS:', errors.length ? errors : 'none');
})().catch((e) => { console.error('ERR', e); process.exit(1); });
