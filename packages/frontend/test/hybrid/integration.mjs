/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer, build } from 'vite';
import vue from '@vitejs/plugin-vue';
import { munPlugin } from '@mun-ui/vite';
import { chromium, webkit } from '@playwright/test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const fixture = fileURLToPath(new URL('Counter.mun', import.meta.url));
const entry = `import {createApp} from 'vue'; import App from '/test/hybrid/App.vue'; createApp(App).mount('#app');`;
const native = `import {mount} from '@mun-ui/web'; import {namedArguments} from '@mun-ui/core'; import {Counter} from '/test/hybrid/Counter.mun'; import {popupBlur} from '/src/hybrid/popup-blur.ts'; import {headerActions} from '/src/hybrid/header-actions.ts'; import {navbarBlur} from '/src/hybrid/navbar-blur.ts'; import navBlurStyles from '/src/ui/_common_/navbar.blur.module.css'; import {createSnapshotChannel} from '/src/hybrid/contracts.ts';
const disposeCounter=mount(Counter(namedArguments({value:7,notify:()=>{}})),document.querySelector('#app'));
const host=document.createElement('div'); host.style.cssText='position:relative;width:300px;height:200px'; document.body.append(host);
const inputs=createSnapshotChannel(Object.freeze({amount:1})); const abort=new AbortController(); const disposeBlur=popupBlur.mount(host,{inputs,signal:abort.signal,services:undefined,emit:()=>{}});
const actionsHost=document.createElement('div');document.body.append(actionsHost);
let clicks=0, attached=0; window.actionStats=()=>({clicks,attached});
const actions=createSnapshotChannel(Object.freeze({buttonClass:'native-action',actions:[Object.freeze({key:0,text:'Action',icon:'ti-test',handler:()=>clicks++})]}));
const disposeActions=headerActions.mount(actionsHost,{inputs:actions,signal:abort.signal,services:{tooltip:()=>{let live=false; return el=>{if(live) attached--; live=!!el;if(live)attached++}}},emit:()=>{}});
const navPanel=document.createElement('div'); navPanel.style.cssText='position:fixed;left:0;top:0;width:250px;height:100vh;pointer-events:none'; document.body.append(navPanel);
const navHost=document.createElement('div');navPanel.append(navHost);
const navInputs=createSnapshotChannel(Object.freeze({})); window.changeNav=edge=>navInputs.publish(Object.freeze({edge})); window.drawerNav=()=>{navHost.className=navBlurStyles.edge+' '+navBlurStyles.drawer;navInputs.publish(Object.freeze({drawer:true}))};
const disposeNav=navbarBlur.mount(navHost,{inputs:navInputs,signal:abort.signal,emit:()=>{},services:undefined});
window.changeActions=()=>actions.publish(Object.freeze({buttonClass:'native-action',actions:[Object.freeze({key:0,text:'Changed',icon:'ti-test',highlighted:true,handler:()=>clicks+=2})]}));
window.changeBlur=amount=>inputs.publish(Object.freeze({amount})); window.dispose=()=>{disposeCounter();disposeBlur();disposeActions();disposeNav();abort.abort();host.remove();actionsHost.remove();navPanel.remove()};`;
const numberEntry = `import {createApp,h,ref} from 'vue'; import MkNumber from '/src/components/MkNumber.vue'; const value=ref(100),visible=ref(true); window.numberFixture={change:n=>value.value=n,hide:()=>visible.value=false}; createApp({render:()=>h('main',visible.value?[h(MkNumber,{value:value.value})]:[])}).mount('#app');`;
function config() {
  return {
    root, configFile: false,
    define: { _DEV_: 'true', _LANGS_: '[]', _VERSION_: JSON.stringify('hybrid-test') },
    plugins: [
      { name: 'hybrid-fixture', resolveId(id) { if (id === '/fixture.js' || id === '/native.js' || id === '/number.js') return '\0' + id; }, load(id) { if (id === '\0/fixture.js') return entry; if (id === '\0/native.js') return native; if (id === '\0/number.js') return numberEntry; },
        configureServer(server) { server.middlewares.use((req, res, next) => {
          if (!['/hybrid', '/native', '/number'].includes(req.url)) return next();
          res.setHeader('content-type', 'text/html');
          res.end(`<div id="app"></div><script type="module" src="/@vite/client"></script><script type="module" src="${req.url === '/native' ? '/native.js' : req.url === '/number' ? '/number.js' : '/fixture.js'}"></script>`);
        }); } },
      munPlugin({ include: /\.mun$/ }), vue(),
    ],
    resolve: { alias: { '@/': root + '/src/', '@@/': path.resolve(root, '../frontend-shared') + '/' }, dedupe: ['vue', '@mun-ui/core', '@mun-ui/web'] },
    optimizeDeps: { entries: [] },
    server: { host: '127.0.0.1', port: 0, fs: { allow: [path.resolve(root, '../..'), awaitMunRoot()] } },
  };
}
function awaitMunRoot() { return realpathSync(path.resolve(root, '../modules/Mun')); }

test('independent renderers preserve state, isolate DOM, dispose, lazy load, HMR and build', { timeout: 120000 }, async () => {
  const server = await createServer(config());
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  const original = await readFile(fixture, 'utf8');
  const outDir = await mkdtemp(path.join(tmpdir(), 'misutgaru-hybrid-'));
  try {
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const requests = [];
    page.on('request', request => requests.push(request.url()));
    await page.goto(base + '/hybrid');
    await page.locator('#vue-counter').waitFor();
    await page.locator('#vue-counter').click();
    assert.equal(await page.locator('#vue-counter').textContent(), 'Vue 2');
    assert.equal(requests.some(url => /mun-island\.ts|web\/dist|Counter\.mun/.test(url)), false, 'Vue-only mode never loads Mün runtime');
    await page.evaluate(() => window.fixture.show());
    await page.locator('#mun-counter').waitFor().catch(async error => { throw new Error(`${error.message}\n${await page.locator('body').textContent()}\n${errors.join('\n')}`); });
    await page.locator('#mun-counter').click();
    assert.equal(await page.locator('#mun-counter').textContent(), '2:1:original');
    await page.evaluate(() => { window.ownedNode = document.querySelector('#mun-counter'); window.ownedNode.focus(); });
    await page.evaluate(() => document.querySelector('#vue-counter').click());
    await page.waitForFunction(() => document.querySelector('#mun-counter')?.textContent === '3:1:original');
    assert.equal(await page.evaluate(() => window.ownedNode === document.querySelector('#mun-counter') && document.activeElement === window.ownedNode), true);
    assert.match(await page.locator('#events').textContent(), /click:1/);
    await page.evaluate(() => window.fixture.hide());
    await page.waitForFunction(() => !document.querySelector('#mun-counter'));
    assert.equal(await page.evaluate(() => window.fixtureDisposals), 1);
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.fixture.show());
      await page.locator('#mun-counter').waitFor();
      assert.equal(await page.locator('#mun-counter').textContent(), '3:0:original');
      await page.evaluate(() => window.fixture.hide());
      await page.waitForFunction(() => !document.querySelector('#mun-counter'));
    }
    await page.evaluate(() => window.fixture.delay());
    await page.waitForFunction(() => document.querySelector('[data-mun-island]'));
    await page.evaluate(() => window.fixture.hide());
    await page.waitForFunction(() => !document.querySelector('[data-mun-island]'));
    await page.evaluate(() => window.fixture.release());
    assert.equal(await page.locator('#mun-counter').count(), 0);
    await page.evaluate(() => window.fixture.fail());
    await page.waitForFunction(() => document.querySelector('#events').textContent.includes('load failed'));
    await page.locator('#vue-counter').click();
    assert.equal(await page.locator('#vue-counter').textContent(), 'Vue 4');
    await page.evaluate(() => window.fixture.hide());
    await page.waitForFunction(() => !document.querySelector('[data-mun-island]'));
    await page.evaluate(() => window.fixture.show());
    await page.locator('#mun-counter').waitFor();
    await writeFile(fixture, original.replace(':original', ':updated'));
    await page.waitForFunction(() => document.querySelector('#mun-counter')?.textContent.includes(':updated'));
    await page.locator('#mun-counter').click();
    assert.match(await page.locator('#mun-counter').textContent(), /:1:updated/);
    assert.equal(await page.locator('#vue-counter').textContent(), 'Vue 4', 'Mün HMR leaves Vue state intact');
    await page.goto(base + '/native');
    await page.locator('#mun-counter').waitFor();
    await page.locator('#mun-counter').click();
    assert.equal(await page.locator('#mun-counter').textContent(), '7:1:updated');
    assert.equal(await page.locator('[data-pb-amount]').first().getAttribute('data-pb-amount'), '1');
    await page.locator('.native-action').click();
    assert.deepEqual(await page.evaluate(() => window.actionStats()), {clicks:1,attached:1});
    await page.evaluate(() => window.changeActions());
    await page.waitForFunction(() => document.querySelector('.native-action')?.getAttribute('aria-label') === 'Changed');
    await page.locator('.native-action').click();
    assert.deepEqual(await page.evaluate(() => window.actionStats()), {clicks:3,attached:1});
    await page.evaluate(() => window.changeBlur(0));
    await page.waitForFunction(() => document.querySelector('[data-pb-amount]')?.getAttribute('data-pb-amount') === '0');
    for (const edge of ['top', 'bottom']) {
      await page.evaluate(value => window.changeNav(value), edge);
      await page.waitForFunction(value => {
        const roots = document.querySelectorAll('[data-pb-amount]');
        const root = roots[roots.length - 1];
        const mask = root?.children[0]?.style.maskImage ?? '';
        return root?.children.length === 8 && mask.startsWith('linear-gradient(') && (value === 'top' ? mask.includes('to top') : !mask.includes('to top'));
      }, edge);
    }
    await page.setViewportSize({ width: 393, height: 852 });
    await page.evaluate(() => window.drawerNav());
    await page.waitForFunction(() => {
      const roots=document.querySelectorAll('[data-pb-amount]');
      const blur=roots[roots.length-1];
      return blur.children[0].style.maskImage.includes('to left') && !blur.children[0].style.maskImage.includes('calc(');
    });
    const drawerMask = await page.locator('[data-pb-amount]').last().evaluate(root => root.children[0].style.maskImage);
    const midpointAlpha = Number(drawerMask.match(/rgba\(0, 0, 0, ([\d.]+)\) 50%/)?.[1]);
    assert.ok(Math.abs(midpointAlpha - 0.375) < 0.002, 'drawer blur must fall to quarter radius halfway across the exposed page');
    for (const width of [393, 430, 768]) {
      await page.setViewportSize({ width, height: 852 });
      const bounds=await page.locator('[data-pb-amount]').last().boundingBox();
      assert.equal(bounds.x, 250);
      assert.equal(bounds.x + bounds.width, width, 'drawer fade must reach the exposed viewport edge');
      assert.equal(bounds.height, 852);
    }
    await page.evaluate(() => window.dispose());
    assert.equal(await page.evaluate(() => window.actionStats().attached), 0);
    assert.equal(await page.locator('#mun-counter').count(), 0);
    const numberPage = await browser.newPage();
    numberPage.on('pageerror', error => errors.push(error.message));
    await numberPage.addInitScript(() => {
      let id = 0;
      const frames = new Map();
      window.requestAnimationFrame = callback => { frames.set(++id, callback); return id; };
      window.cancelAnimationFrame = key => frames.delete(key);
      window.advance = time => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(time)); };
      window.pendingFrames = () => frames.size;
    });
    await numberPage.goto(base + '/number');
    await numberPage.locator('[data-mun-island] span').first().waitFor();
    const advance = async time => { await numberPage.evaluate(value => window.advance(value), time); await numberPage.waitForTimeout(0); };
    await advance(0);
    await advance(250);
    assert.equal(await numberPage.locator('[data-mun-island]').textContent(), '50');
    await advance(500);
    assert.equal(await numberPage.locator('[data-mun-island]').textContent(), '100');
    await numberPage.evaluate(() => window.numberFixture.change(200));
    await numberPage.waitForTimeout(0);
    await advance(600);
    await advance(1100);
    assert.equal(await numberPage.locator('[data-mun-island]').textContent(), '200');
    await numberPage.evaluate(() => window.numberFixture.change(300));
    await numberPage.waitForTimeout(0);
    assert.ok(await numberPage.evaluate(() => window.pendingFrames() > 0));
    await numberPage.evaluate(() => window.numberFixture.hide());
    await numberPage.waitForFunction(() => !document.querySelector('[data-mun-island]'));
    assert.equal(await numberPage.evaluate(() => window.pendingFrames()), 0, 'onDisappear cancels animation callbacks');
    assert.deepEqual(errors, []);
    const result = await build({ ...config(), build: { outDir, write: false, rolldownOptions: { input: '/fixture.js' } } });
    const chunks = result.output.filter(item => item.type === 'chunk');
    const main = chunks.find(item => item.isEntry);
    const runtime = chunks.find(item => Object.keys(item.modules).some(id => /web\/dist\/dom\.js/.test(id)));
    assert.ok(runtime, 'production uses the independent DOM renderer');
    assert.notEqual(runtime.fileName, main.fileName, 'Mün is split from Vue entry');
    assert.equal(chunks.some(chunk => Object.keys(chunk.modules).some(id => /(?:@mun[^/]*\/vue|packages\/vue\/)/.test(id))), false);
  } finally {
    await writeFile(fixture, original);
    await browser.close();
    await server.close();
    await rm(outDir, { recursive: true, force: true });
  }
});
