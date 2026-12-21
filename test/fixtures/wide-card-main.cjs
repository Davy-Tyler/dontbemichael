'use strict';
// Electron main for wide-card.electron.test.cjs: loads the bundled card,
// walks it through each case and reports what the page showed at each step.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
app.setPath('userData', path.join(process.argv[2], 'profile'));
app.on('window-all-closed', () => {});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1300, height: 900, show: false, webPreferences: { backgroundThrottling: false } });
  win.webContents.on('console-message', (_e, level, message) => { if (level >= 2) process.stderr.write(`[page] ${message}\n`); });
  const run = (js) => win.webContents.executeJavaScript(js);
  const read = () => run('wideTest.read()');
  const steps = {};
  try {
    await win.loadFile(path.join(process.argv[2], 'page.html'));
    for (let i = 0; i < 50 && !(await run('wideTest.ready()')); i++) await wait(100);
    steps.start = await read();
    // Open wide and type: the same card, now in the center.
    await run("wideTest.open('p1')"); await wait(450);
    await run("wideTest.type(' EDITED')"); await wait(100);
    steps.wide = await read();
    // Esc in a field with text leaves the field; the next Esc sends it back.
    await run('wideTest.escInBody()'); await wait(150);
    steps.esc1 = await read();
    await run('wideTest.escHere()'); await wait(450);
    steps.esc2 = await read();
    // Cmd+Enter never approves from the wide view.
    await run("wideTest.open('p1')"); await wait(450);
    await run('wideTest.cmdEnter()'); await wait(200);
    steps.cmdEnter = await read();
    // A failed send says so and the card stays wide.
    await run('wideTest.failSends(true)'); await run('wideTest.approve()'); await wait(300);
    steps.failed = await read();
    await run('wideTest.failSends(false)');
    // Withdrawn while wide with edits: kept, buttons off, the reason, Copy text.
    await run('wideTest.setState(null)'); await run('wideTest.list([])'); await wait(400);
    steps.took = await read();
    await run('wideTest.close()'); await wait(300);
    steps.closed = await read();
    // Answered from the owner's chat while wide, with edits.
    await run("wideTest.list(['p2'])"); await wait(200);
    await run("wideTest.open('p2')"); await wait(450);
    await run("wideTest.type(' MINE')"); await wait(100);
    await run("wideTest.setState('approved')"); await run('wideTest.list([])'); await wait(400);
    steps.answered = await read();
    await run('wideTest.close()'); await wait(300);
    // Withdrawn with nothing typed: it just closes, and the live line says why.
    await run("wideTest.list(['p3'])"); await wait(200);
    await run("wideTest.open('p3')"); await wait(450);
    await run('wideTest.setState(null)'); await run('wideTest.list([])'); await wait(400);
    steps.quiet = await read();
    if (process.env.WIDE_CARD_SHOT) require('node:fs').writeFileSync(process.env.WIDE_CARD_SHOT, (await win.webContents.capturePage()).toPNG());
    process.stdout.write(`RESULT ${JSON.stringify(steps)}\n`);
    app.exit(0);
  } catch (e) { process.stderr.write(String(e && e.stack || e)); app.exit(1); }
});
