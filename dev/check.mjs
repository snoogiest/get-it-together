// Plays the same scenes in the reference (web/index.html) and in the built app (dist/), and compares them:
// every pixel, the page's HTML, and every style rule.   Run: npm run check
//   node dev/check.mjs --save    also writes the reference pictures to screenshots/extra/
// Scenes Mike asked to change are listed in CHANGED. Their new pictures, and those of scenes that only the new app has (n1, n2...),
// are written to dev/.check/ to look at. Differences are written there too. Needs Playwright with Chromium installed on the computer (not part of this project).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), out = root + 'dev/.check/', extra = root + 'screenshots/extra/';
const { chromium } = createRequire(import.meta.url)('playwright');
const SAVE = process.argv.includes('--save'), APPS = { reference: 'http://localhost:3101/', built: 'http://localhost:3102/' };
// Changes to the look that Mike asked for. The original gets them too, so everything else can still be compared.
const ASKED = (await Promise.all(['changes', 'looks'].map(f => readFile(root + 'app/src/styles/' + f + '.css', 'utf8')))).join('\n');
const phone = { deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SIZES = {
  'small-phone-light': { viewport: { width: 360, height: 740 }, colorScheme: 'light', ...phone },
  'phone-light': { viewport: { width: 390, height: 844 }, colorScheme: 'light', ...phone },
  'phone-dark': { viewport: { width: 390, height: 844 }, colorScheme: 'dark', ...phone },
  'desktop-light': { viewport: { width: 1440, height: 900 }, colorScheme: 'light' },
  'desktop-dark': { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' },
};
// Changed on purpose: joining needs approval, the test profiles are gone, and Settings has colours and backgrounds.
const CHANGED = ['06-invite', '09-join', '24-manage', '25-leave', '28-banned', '31-settings', '32-settings-switched', '34-test-profiles', '35-test-profile-start', '37-invite-link'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function play(browser, url, size) {
  const built = url === APPS.built, space = built ? '&ways=none&push=off&space=' + size : '';
  const x = await browser.newContext({ ...SIZES[size], reducedMotion: 'reduce', timezoneId: 'America/New_York', locale: 'en-US' });
  x.setDefaultTimeout(8000);
  // Same "random" ids and codes in both, but different for each person.
  await x.addInitScript(() => { let n = [...location.search].reduce((a, c) => (a * 31 + c.charCodeAt()) >>> 0, 7); crypto.getRandomValues = a => { for (let i = 0; i < a.length; i++) { n = (n * 1103515245 + 12345) >>> 0; a[i] = n >>> 16 } return a } });
  const shots = {}, errors = [], logged = [];
  // Wait until nothing is loading any more.
  const busy = new Set(); let quiet = Date.now(); const over = q => { busy.delete(q); quiet = Date.now() };
  x.on('request', q => busy.add(q)); x.on('requestfinished', over); x.on('requestfailed', over);
  const wait = async ms => { await sleep(ms); for (let i = 0; i < 200 && (busy.size || Date.now() - quiet < 120); i++) await sleep(20) };
  let now = Date.parse('2026-12-29T09:27:00-05:00');
  let stepped = 0;
  const clock = () => built && fetch(`${url}_local/clock?${space.slice(1)}`, { method: 'POST', body: JSON.stringify(new Date(now).toISOString()) });
  await clock();
  const step = async (ms = 60000) => { await wait(0); now += ms; await clock(); stepped = Date.now(); for (const p of x.pages()) await p.clock.setFixedTime(now) };
  const person = async (u, hash = '') => {
    const p = await x.newPage(); await p.clock.setFixedTime(now);
    p.on('pageerror', e => errors.push(`${u}: ${e.message}`)); p.on('console', m => m.type() === 'error' && logged.push(`${u}: ${m.text().split('\n')[0]}`));
    await p.goto(url + '?u=' + u + space + hash); if (url === APPS.reference) await p.evaluate(css => { const e = document.createElement('style'); e.textContent = css; document.body.append(e) }, ASKED); await p.addStyleTag({ content: '#dev{display:none!important}' }); await p.evaluate(() => document.fonts.ready); await wait(250); return p;
  };
  const snap = async (p, name) => {
    await p.bringToFront(); await p.mouse.move(0, 0); await p.evaluate(() => document.activeElement?.blur());
    // The countdown catches up within a second of the clock moving.
    await wait(Math.max(200, stepped + 1200 - Date.now()));
    // The pop-up message fades on its own timer, so its words are compared but it is kept out of the picture.
    await p.evaluate(() => { document.querySelector('#toast').hidden = true; return Promise.all([...document.images].map(i => i.decode().catch(() => {}))).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))) });
    // Take the picture again until two in a row match, so nothing is caught half drawn.
    let png = await p.screenshot({ caret: 'hide' }); for (let i = 0; i < 4; i++) { const again = await p.screenshot({ caret: 'hide' }), done = again.equals(png); png = again; if (done) break }
    shots[name] = { png, html: await p.evaluate(() => (document.querySelector('#topbar').outerHTML + (w => { const h = w.querySelector('#home'); if (h.inert) h.remove(); return w.outerHTML })(document.querySelector('#window').cloneNode(true)) + (document.querySelector('dialog[open]')?.outerHTML || '') + document.querySelector('#toast').textContent).replace(/<!--.*?-->/gs, '').replace(/<div id="dev".*?<\/div>/s, '').replace(/data-id="[^"]*"/g, 'data-id="x"').replace(/\/_(blob|local)\/[^"]*/g, 'picture').replace(/class=""|\s+/g, ' ')) };
  };
  const send = async p => { await p.click('#frm button[type=submit]'); await wait(150) };
  const shut = p => p.click('dialog [data-act=close]');
  const down = async p => { await p.click('[data-act=down]'); await wait(100) };

  const m = await person('mike'); await snap(m, '01-start');
  shots.rules = await m.evaluate(() => {
    const flat = l => [...l].flatMap(r => r.styleSheet ? flat(r.styleSheet.cssRules) : r.cssRules && !r.style ? [`${r.conditionText || r.name || ''}{`, ...flat(r.cssRules), '}'] : [r.cssText]);
    return [...document.styleSheets].flatMap(s => flat(s.cssRules)).map(t => t.replace(/url\([^)]*\)/g, 'url()')).filter(t => !/#dev|\.door|\.ways|\.digits/.test(t));
  });
  await down(m); await snap(m, '02-home-empty');
  await m.fill('#n-title', 'Side money race'); await m.click('#next'); await snap(m, '03-create-who');
  await m.click('label:has(#n-group)'); await m.evaluate(() => { document.querySelector('#home').scrollTop = 1e9 }); await snap(m, '04-create-options');
  await m.fill('#n-end', '2027-12-31'); await m.fill('#n-goal', '2000'); await m.fill('#n-rules', 'Only money earned after the start date\nPost proof <b>every</b> time');
  await m.fill('#n-ms', 'Halfway'); await m.selectOption('#n-ft', 'week'); await m.selectOption('#n-fw', '2'); await m.fill('#n-name', 'Mike'); await m.click('#opts button[type=submit]'); await snap(m, '05-create-error');
  await m.fill('#n-ms', '500, Halfway there'); await m.setInputFiles('#n-pic', root + 'assets/gradient-reference.png'); await m.click('#opts button[type=submit]');
  await m.waitForSelector('.code'); await snap(m, '06-invite'); const code = await m.textContent('.code'), hash = '#' + (await m.inputValue('#f-link')).split('#')[1];
  await shut(m); await wait(300); await snap(m, '07-account-offer');
  await m.fill('#f-aname', 'Mike'); await m.setInputFiles('#f-apic', root + 'assets/gradient-reference.png'); await send(m); await wait(300);
  const who = {};
  for (const [u, n] of [['ana', 'Ana'], ['leo', 'Leo'], ['sam', 'Sam'], ['kim', 'Kim']]) {
    await step(); const p = who[u] = await person(u); await down(p); await p.click('[data-act=code]');
    if (u === 'ana') { await p.fill('#n-code', 'NOPE'); await p.click('#codeform button'); await snap(p, '08-wrong-code') }
    await p.fill('#n-code', code); await p.click('#codeform button'); await p.waitForSelector('#f-name');
    if (u === 'ana') await snap(p, '09-join');
    await p.fill('#f-name', n); await send(p); await wait(300); await shut(p);
    if (built) {
      if (u === 'ana') { await snap(p, 'n1-waiting'); await snap(m, 'n2-asking') }
      await m.click('[data-act=let-in]'); await wait(100); await p.click('[data-act=open]'); await wait(100);
    }
  }
  const { ana, leo, sam, kim } = who;
  const log = async (p, amount, what) => { await step(); await p.click('[data-act=log]'); await p.fill('#f-amt', amount); await p.fill('#f-src', what); await send(p) };
  await m.click('[data-act=log]'); await snap(m, '10-log-progress'); await shut(m);
  await log(m, '320', 'Freelance'); await log(ana, '710.50', 'Design work'); await log(leo, '130', 'Resale'); await log(sam, '40', 'Yard sale'); await log(kim, '320', 'Tutoring');
  await step(); await ana.click('[data-k=feed]'); await ana.click('li:has-text("Resale") [data-act=object]'); await snap(ana, '11-object'); await ana.fill('#f-why', 'That was before the start date.'); await send(ana);
  await snap(ana, '12-trial-objector');
  await step(); await m.click('[data-k=chat]'); await m.fill('#msg', 'Big week'); await m.click('#composer button[type=submit]'); await step(); await ana.click('[data-act=untrial]'); await ana.click('[data-k=chat]'); await ana.fill('#msg', 'Catch me if you can'); await ana.click('#composer button[type=submit]');
  await wait(150); await snap(m, '13-chat'); await m.click('[data-k=board]'); await snap(m, '14-leaderboard');
  await m.click('[data-k=feed]'); await snap(m, '15-activity'); await m.click('[data-k=people]'); await snap(m, '16-activity-members');
  await m.click('[data-k=rules]'); await snap(m, '17-rules'); await m.click('[data-act=edit]'); await snap(m, '18-edit-challenge'); await shut(m);
  await m.click('[data-k=feed]'); await m.click('[data-k=all]'); await m.click('[data-act=edit-entry]'); await snap(m, '19-edit-entry'); await shut(m);
  await m.click('li [data-act=trial]'); await m.click('label:has(#s-object)'); await wait(100); await m.fill('#msg', 'I agree'); await m.click('#composer button[type=submit]');
  // Sending scrolls to the new message once it is saved, so let that finish before opening the sections.
  await m.waitForSelector('.msgs li:has-text("I agree")'); await wait(150); for (const d of await m.locator('summary').all()) await d.click(); await snap(m, '20-trial');
  for (const p of [m, ana, leo, sam, kim]) {
    await step(); if (p !== m) { await p.click('[data-k=feed]'); await p.click('li [data-act=trial]') } if (p === sam || p === kim) { await p.click('label:has(#s-object)'); await wait(100) }
    await p.click('[data-act=finalize]'); if (p === m) await snap(p, '21-finalize'); await send(p);
  }
  await snap(m, '22-trial-closed'); await m.click('[data-act=untrial]'); await snap(m, '23-activity-voted-out');
  await m.click('[data-k=board]'); await step(); await m.click('li:has-text("Sam") [data-act=manage]'); await snap(m, '24-manage'); await m.click('label:has([value=banned])'); await send(m);
  await step(); await kim.click('[data-act=untrial]'); await kim.click('[data-k=rules]'); await kim.click('[data-act=leave]'); await snap(kim, '25-leave'); await send(kim);
  await snap(m, '26-leaderboard-gone'); await m.evaluate(() => { document.querySelector('#view').scrollTop = 1e9 }); await snap(m, '27-leaderboard-gone-end'); await snap(sam, '28-banned');
  await m.click('[data-act=home]'); await wait(200);
  await m.fill('#n-title', 'Meditate'); await m.click('#next'); await m.click('label:has(#n-solo)'); await m.selectOption('#n-kind', 'check'); await m.fill('#n-end', '2027-01-31'); await m.fill('#n-goal', '30'); await m.selectOption('#n-ft', 'days'); await m.click('#opts button[type=submit]'); await wait(300);
  await m.click('[data-act=checkin]'); await wait(200); await snap(m, '29-solo-checked-in');
  await m.click('[data-act=home]'); await wait(200); await snap(m, '30-home');
  await m.click('#gear'); await wait(200); await snap(m, '31-settings'); await m.click(`label:has([value=${size.endsWith('dark') ? 'light' : 'dark'}])`); await wait(200); await snap(m, '32-settings-switched'); await shut(m);
  await m.click('#coin'); await wait(200); await snap(m, '33-account'); await shut(m); 
  if (built) {
    await sam.click('[data-act=home]'); await wait(200); await sam.click('[data-act=code]'); await sam.fill('#n-code', code); await sam.click('#codeform button'); await wait(200); await snap(sam, 'n3-banned-code');
    await kim.click('[data-act=code]'); await kim.fill('#n-code', code); await kim.click('#codeform button'); await kim.waitForSelector('#f-name'); await snap(kim, 'n4-rejoin'); await send(kim); await wait(300); await shut(kim); await kim.click('[data-act=cancel-ask]'); await wait(200); await snap(kim, 'n5-cancelled');
  } 
  // The people here share one browser, so clear the look Mike just chose on it.
  await m.evaluate(() => localStorage.removeItem('rr-look'));
  await snap(await person('zed', '#c-doesnotexist'), '36-not-found'); 
  // Opened straight from a link, the browser draws the artwork's edges in one of two ways, in the reference too.
  // So open it a few times and keep each picture: the two apps must have one in common.
  const z = await person('zed', hash), drawn = []; for (let i = 0; i < (built ? 1 : 5); i++) { if (i) { await z.reload(); await z.evaluate(() => document.fonts.ready) } await snap(z, '37-invite-link'); drawn.push(shots['37-invite-link'].png) }
  shots['37-invite-link'].also = drawn;
  if (errors.length) shots.errors = errors;
  shots.logged = logged.join(' | ');
  await x.close(); return shots;
}

// Browsers round a few edge pixels differently from run to run. A colour step of 5 out of 255 can't be seen.
async function close(browser, a, b) {
  const p = await browser.newPage();
  try {
    return await p.evaluate(async l => {
      const [a, b] = await Promise.all(l.map(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }));
      return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 5);
    }, [a.toString('base64'), b.toString('base64')]);
  } finally { await p.close() }
}

const servers = [spawn(process.execPath, ['dev/serve.mjs'], { cwd: root, env: { ...process.env, PORT: 3101 }, stdio: 'ignore' }), spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '3102', '--strictPort'], { cwd: root, stdio: 'ignore' })];
let bad = 0;
try {
  for (const u of Object.values(APPS)) for (let i = 0; ; i++) { try { if ((await fetch(u)).ok) break } catch { } if (i > 150) throw new Error('No answer from ' + u); await sleep(100) }
  await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true }); if (SAVE) await mkdir(extra, { recursive: true });
  const browser = await chromium.launch(), lines = [];
  const pick = process.argv.find(a => a.startsWith('--size='))?.slice(7);
  await Promise.all(Object.keys(SIZES).filter(s => !pick || s === pick).map(async size => {
    const [a, b] = await Promise.all(Object.values(APPS).map(u => play(browser, u, size))); let same = 0, n = 0;
    const wrong = t => { bad++; lines.push(`  DIFFERENT ${size}: ${t}`) };
    if (JSON.stringify(a.rules) !== JSON.stringify(b.rules)) { const i = a.rules.findIndex((r, i) => r !== b.rules[i]); wrong(`style rule ${i}\n    reference: ${a.rules[i]}\n    built:     ${b.rules[i]}`) }
    for (const [k, r] of [['reference', a], ['built', b]]) if (r.errors) wrong(`errors in ${k}: ${r.errors.join(' | ')}`);
    if (a.logged !== b.logged) wrong(`console messages\n    reference: ${a.logged}\n    built:     ${b.logged}`);
    for (const k of Object.keys(a).filter(k => /^\d/.test(k) && !CHANGED.includes(k))) {
      n++; const px = a[k].png.equals(b[k].png) || !!a[k].also?.some(p => b[k].also.some(q => p.equals(q))) || await close(browser, a[k].png, b[k].png), html = a[k].html === b[k].html; if (px && html) same++;
      else { wrong(`${k} (${[px ? '' : 'picture', html ? '' : 'HTML'].filter(Boolean).join(', ')})`); for (const [w, r] of [['reference', a], ['built', b]]) { await writeFile(`${out}${size}-${k}-${w}.png`, r[k].png); await writeFile(`${out}${size}-${k}-${w}.html`, r[k].html) } }
      if (SAVE) await writeFile(`${extra}${size}-${k}.png`, a[k].png);
    }
    for (const k of Object.keys(b).filter(k => /^n?\d/.test(k) && (k[0] === 'n' || CHANGED.includes(k)))) await writeFile(`${out}${size}-${k}.png`, b[k].png);
    lines.push(`${size}: ${same} of ${n} unchanged scenes identical, ${a.rules.length} style rules compared`);
  }));
  await browser.close(); console.log(lines.join('\n'));
} finally { servers.forEach(s => s.kill()) }
process.exit(bad ? 1 : 0);
