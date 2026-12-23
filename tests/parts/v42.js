// V42: the device quiz's Apply button
module.exports = async (page, { part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'q';
  const shot = (n) => page.screenshot({ path: `shot-q-${tag}-${n}.png` });
  const pick = async (txt) => { await page.locator('#qzOpts .qz-o', { hasText: txt }).first().click(); await page.waitForTimeout(250); };
  const qualityCards = () => ev(() => [...document.querySelectorAll('#setQ .set-c')].map((b) => `${b.querySelector('b').textContent}${b.getAttribute('aria-checked') === 'true' ? '*' : ''}${b.querySelector('.rec') ? '(rec)' : ''}`).join(' ') + ' | ' + document.getElementById('setQNow').textContent + (document.getElementById('setQNote').hidden ? '' : ' | note: ' + document.getElementById('setQTxt').textContent));
  const store = () => ev(() => ({ OQ: window.__t.OQ, set: localStorage.getItem('sunfall-settings'), dev: localStorage.getItem('sunfall-device'), tryv: localStorage.getItem('sunfall-settings-try') }));

  if (part === 'QUIZ') {
    console.log('before', JSON.stringify(await store()));
    await page.click('#quizBtn'); await page.waitForTimeout(300);
    for (const t of (process.env.ANS || 'Tablet|Apple iPad|iPad Pro|M2').split('|')) await pick(t);
    await page.waitForSelector('#qzDone:not([hidden])');
    await page.waitForTimeout(1300);   // the meter fills
    console.log('result', JSON.stringify(await ev(() => ({ q: document.getElementById('qzQ').textContent, tier: document.getElementById('qzTier').textContent, btn: document.getElementById('qzApplyTxt').textContent, plan: document.getElementById('qzPlan').textContent, focus: document.activeElement && document.activeElement.id }))));
    await shot('result');
    if (process.env.EXPECT_RESTART) {
      await Promise.all([page.waitForNavigation({ timeout: 600000 }), page.click('#qzApply')]);
      await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
      await page.waitForTimeout(500);
      console.log('after restart', JSON.stringify(await store()), JSON.stringify(await ev(() => ({ line: document.getElementById('devText').textContent, lineShown: !document.getElementById('devLine').hidden, warn: document.getElementById('setWarn').hidden ? '' : document.getElementById('setWarn').textContent, title: !document.getElementById('title').hidden }))));
      await shot('menu-after');
      // the heavier quality's trial ends after a few seconds of drawing
      await page.waitForTimeout(9000);
      console.log('trial after 9 s', JSON.stringify(await ev(() => localStorage.getItem('sunfall-settings-try'))));
    } else {
      await page.click('#qzApply'); await page.waitForTimeout(600);
      console.log('applied', JSON.stringify(await ev(() => ({ btn: document.getElementById('qzApplyTxt').textContent, dis: document.getElementById('qzApply').disabled, plan: document.getElementById('qzPlan').textContent, focus: document.activeElement && document.activeElement.id }))), JSON.stringify(await store()));
      await shot('applied');
      await page.click('#qzGo'); await page.waitForTimeout(500);
      console.log('menu line', await ev(() => document.getElementById('devText').textContent));
    }
    await page.click('#setBtn'); await page.waitForTimeout(500);
    console.log('settings', await qualityCards());
    await shot('settings');
    // Start flying still works from the menu afterwards
    await page.click('#setClose'); await page.waitForTimeout(200);
    await ev(() => window.__t.playFromMenu());
    await page.waitForTimeout(3000);
    console.log('state after play', await ev(() => window.__t.state));
  }
};
