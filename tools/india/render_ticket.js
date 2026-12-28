// node render_ticket.js: draws ticket.html in Chrome and saves ticket.png (needs playwright-core)
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 860, height: 570 } });
  await p.goto('file://' + __dirname + '/ticket.html');
  await p.evaluate(() => document.fonts.ready);
  await p.locator('#shot').screenshot({ path: __dirname + '/ticket.png', omitBackground: true });
  await b.close();
})();
