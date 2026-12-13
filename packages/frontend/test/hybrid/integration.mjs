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
import { popupEntry, popupMocks } from './popup-fixture.mjs';
import { formsMocks } from './forms-fixture.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const fixture = fileURLToPath(new URL('Counter.mun', import.meta.url));
const popupFixture = path.join(root, 'src/components/MkUserPopupCard.mun');
const entry = `import {createApp} from 'vue'; import App from '/test/hybrid/App.vue'; createApp(App).mount('#app');`;
const native = `import {mount} from '@mun-ui/web'; import {namedArguments} from '@mun-ui/core'; import {Counter} from '/test/hybrid/Counter.mun'; import {popupBlur} from '/src/hybrid/popup-blur.ts'; import {headerActions} from '/src/hybrid/header-actions.ts'; import {navbarBlur} from '/src/hybrid/navbar-blur.ts'; import navBlurStyles from '/src/ui/_common_/navbar.blur.module.css'; import navLayout from '/src/ui/_common_/navbar.vue?vue&type=style&index=0&module=true&lang.module.scss'; import {createSnapshotChannel} from '/src/hybrid/contracts.ts';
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
const navContext={inputs:navInputs,signal:abort.signal,emit:()=>{},services:undefined};
let disposeNav=navbarBlur.mount(navHost,navContext);
window.mountDrawer=(animated=true)=>{disposeNav();navInputs.publish(Object.freeze({drawer:true,animated}));disposeNav=navbarBlur.mount(navHost,navContext);return navHost.querySelector('[data-pb-amount]').dataset.pbAmount};
window.detachDrawer=()=>disposeNav();
window.safeDrawer=()=>{
 navPanel.className=navLayout.root+' '+navBlurStyles.drawerPanel;navPanel.style.width='';
 navPanel.style.setProperty('--navbar-safe-top','47px');navPanel.style.setProperty('--navbar-safe-bottom','34px');navPanel.style.setProperty('--navbar-safe-left','20px');
 const body=document.createElement('div');body.className=navLayout.body;
 const top=document.createElement('div');top.className=navLayout.head;
 const list=document.createElement("div");list.className=navLayout.list;
 const middle=document.createElement('div');middle.className=navLayout.middle;middle.style.minHeight='1200px';
 const bottom=document.createElement('div');bottom.className=navLayout.foot;bottom.textContent='Account';
 top.style.minHeight="80px";list.append(middle);body.append(top,list,bottom);navPanel.append(body);return {top:navLayout.head,bottom:navLayout.foot,body:navLayout.body,list:navLayout.list};
};
window.changeActions=()=>actions.publish(Object.freeze({buttonClass:'native-action',actions:[Object.freeze({key:0,text:'Changed',icon:'ti-test',highlighted:true,handler:()=>clicks+=2})]}));
window.changeBlur=amount=>inputs.publish(Object.freeze({amount})); window.dispose=()=>{disposeCounter();disposeBlur();disposeActions();disposeNav();abort.abort();host.remove();actionsHost.remove();navPanel.remove()};`;
const numberEntry = `import {createApp,h,ref} from 'vue'; import MkNumber from '/src/components/MkNumber.vue'; const value=ref(100),visible=ref(true); window.numberFixture={change:n=>value.value=n,hide:()=>visible.value=false}; createApp({render:()=>h('main',visible.value?[h(MkNumber,{value:value.value})]:[])}).mount('#app');`;
const editorEntry = `import {postFormEditor} from '/src/hybrid/post-form.ts'; import {createSnapshotChannel} from '/src/hybrid/contracts.ts';
const base={c:{},t:{annotation:'CW',hashtags:'Tags',note:'Note',tooLong:'Too long'},cw:'',useCw:false,cwRemaining:null,cwOver:false,text:'',textRemaining:null,textOver:false,disabled:false,readOnly:false,placeholder:'',channelColor:null,withHashtags:false,hashtags:'',datalistId:'tags',recentHashtags:[]};
const inputs=createSnapshotChannel(Object.freeze(base)); const events=[]; const elements={};
window.editor={events,elements,set:patch=>inputs.publish(Object.freeze({...inputs.getSnapshot(),...patch}))};
postFormEditor.mount(document.querySelector('#app'),{inputs,signal:new AbortController().signal,emit:(name,payload)=>{events.push([name,typeof payload==='string'?payload:payload?.type]); if(name==='text') window.editor.set({text:payload})},services:{slot:key=>el=>{elements[key]=el}}});
import {mount} from '@mun-ui/web'; import {postFormLedgerView} from '/src/components/MkPostForm.mun';
const ledgerHost=document.createElement('div'); document.body.append(ledgerHost); let disposeLedger=()=>{}; window.ledgerEvents=[];
window.showLedger=ledger=>{disposeLedger(); disposeLedger=mount(postFormLedgerView({c:{},t:{notSent:'Not sent',inputKept:'Your text is kept.',retry:'Retry',draftRestored:'Draft restored',clearDraft:'Clear draft'},ledger},name=>window.ledgerEvents.push(name)),ledgerHost)};`;
function config() {
  return {
    root, configFile: false,
    define: { _DEV_: 'true', _LANGS_: '[]', _VERSION_: JSON.stringify('hybrid-test') },
    plugins: [
      { name: 'hybrid-fixture', resolveId(id) { if (id === '/fixture.js' || id === '/native.js' || id === '/number.js' || id === '/editor.js') return '\0' + id; }, load(id) { if (id === '\0/fixture.js') return entry; if (id === '\0/native.js') return native; if (id === '\0/number.js') return numberEntry; if (id === '\0/editor.js') return editorEntry; },
        configureServer(server) { server.middlewares.use((req, res, next) => {
          if (!['/hybrid', '/native', '/number', '/editor'].includes(req.url)) return next();
          res.setHeader('content-type', 'text/html');
          res.end(`<div id="app"></div><script type="module" src="/@vite/client"></script><script type="module" src="${req.url === '/native' ? '/native.js' : req.url === '/number' ? '/number.js' : req.url === '/editor' ? '/editor.js' : '/fixture.js'}"></script>`);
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
  const originalPopup = await readFile(popupFixture, 'utf8');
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
    await page.evaluate(() => window.fixture.hide());
    await page.evaluate(() => window.fixture.showCard());
    await page.locator('.mkup-menu').waitFor();
    assert.equal(await page.locator('.mkup-followed').textContent(), 'Follows you');
    assert.equal(await page.locator('.mkup-banner').evaluate(el => getComputedStyle(el).height), '78px');
    assert.equal(await page.locator('.mkup-menu').getAttribute('aria-label'), 'More');
    await page.locator('.mkup-menu').click();
    assert.equal(await page.locator('#card-events').textContent(), '1:');
    await page.locator('.mkup-name').click();
    assert.equal(await page.locator('#card-events').textContent(), '1:profile');
    await page.locator('.mkup-statusItem').click();
    assert.equal(await page.locator('#card-events').textContent(), '1:notes');
    await page.locator('.mkup-follow').click();
    assert.equal(await page.locator('.mkup-follow').textContent(), 'Following');
    await page.evaluate(() => { window.cardMenu = document.querySelector('.mkup-menu'); window.fixture.updateCard(); });
    await page.waitForFunction(() => !document.querySelector('.mkup-followed'));
    assert.equal(await page.locator('.mkup-name').textContent(), 'Updated');
    assert.equal(await page.locator('.mkup-statusItem').textContent(), 'Notes42');
    assert.equal(await page.locator('.mkup-follow').textContent(), 'Following');
    assert.equal(await page.evaluate(() => window.cardMenu === document.querySelector('.mkup-menu')), true, 'snapshot updates retain the native menu');
    for (const width of [1280, 393]) {
      await page.setViewportSize({ width, height: 852 });
      const layout = await page.locator('.mkup-shell').evaluate(card => {
        const box = selector => card.querySelector(selector).getBoundingClientRect();
        const banner = box('.mkup-banner'), title = box('.mkup-title'), description = box('.mkup-description'), status = box('.mkup-status');
        return { width: card.getBoundingClientRect().width, banner: banner.height, ordered: banner.bottom <= title.top && title.bottom <= description.top && description.bottom <= status.top };
      });
      assert.deepEqual(layout, { width: 300, banner: 78, ordered: true });
    }
    await writeFile(popupFixture, originalPopup.replace('ti ti-dots', 'ti ti-dots hmr-card'));
    await page.locator('.hmr-card').waitFor({ state: 'attached' });
    assert.equal(await page.locator('.mkup-follow').textContent(), 'Following', 'card HMR retains Vue control state');
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.fixture.hideCard());
      await page.waitForFunction(() => !document.querySelector('.mkup-menu'));
      await page.evaluate(() => window.fixture.showCard());
      await page.locator('.mkup-menu').waitFor();
    }
    await page.evaluate(() => window.fixture.hideCard());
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
    for (let cycle = 0; cycle < 3; cycle++) {
      assert.equal(await page.evaluate(() => window.mountDrawer()), '0', 'native onAppear starts without blur');
      await page.waitForFunction(() => {
        const root = document.querySelectorAll('[data-pb-amount]');
        const blur = root[root.length - 1];
        const opacity = Number(getComputedStyle(blur.children[0]).opacity);
        return blur.dataset.pbAmount === '1' && opacity > 0 && opacity < 1;
      });
      await page.waitForFunction(() => Number(getComputedStyle([...document.querySelectorAll('[data-pb-amount]')].at(-1).children[0]).opacity) === 1);
    }
    assert.equal(await page.evaluate(() => window.mountDrawer(false)), '1', 'application animation preference disables entrance fade');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.evaluate(() => window.mountDrawer()), '1', 'reduced motion skips native entrance fade');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const safeClasses = await page.evaluate(() => window.safeDrawer());
    const safeTop = await page.locator('.' + safeClasses.top).evaluate(el => ({ padding: getComputedStyle(el).paddingTop, height: el.getBoundingClientRect().height }));
    assert.deepEqual(safeTop, { padding: '47px', height: 127 });
    assert.equal(await page.locator('.' + safeClasses.bottom).evaluate(el => getComputedStyle(el).paddingBottom), '34px');
    const safeBody = page.locator('.' + safeClasses.body);
    assert.equal(await safeBody.evaluate(el => getComputedStyle(el).paddingLeft), '20px');
    const list = page.locator('.' + safeClasses.list);
    assert.equal(await list.evaluate(el => { el.scrollTop = 400; return el.scrollTop; }), 400);
    assert.equal((await page.locator('.' + safeClasses.top).boundingBox()).y, 0, 'safe header remains pinned while scrolling');
    const safeBlur = await page.locator('[data-pb-amount]').last().boundingBox();
    assert.equal(safeBlur.y, 0, 'blur also covers the status bar');
    assert.equal(safeBlur.height, 852);
    assert.equal(safeBlur.x + safeBlur.width, 768);
    await page.evaluate(() => { window.mountDrawer(); window.detachDrawer(); });
    await page.waitForTimeout(50);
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
    const moduleIds = new Set(chunks.flatMap(chunk => Object.keys(chunk.modules)));
    const copies = pattern => [...moduleIds].filter(id => pattern.test(id));
    assert.equal(copies(/@vue\/runtime-core\/dist\/runtime-core\.esm-bundler\.js$/).length, 1, 'one Vue runtime');
    assert.equal(copies(/\/packages\/core\/dist\/state\.js$/).length, 1, 'one Mün state runtime');
    assert.equal(copies(/\/packages\/web\/dist\/dom\.js$/).length, 1, 'one Mün DOM renderer');
  } finally {
    await writeFile(fixture, original);
    await writeFile(popupFixture, originalPopup);
    await browser.close();
    await server.close();
    await rm(outDir, { recursive: true, force: true });
  }
});


test('live Vue popup preserves widgets, navigation, follow state and cancellation across the native card boundary', { timeout: 120000 }, async () => {
  const options = config();
  options.plugins.unshift(popupMocks(root), {
    name: 'popup-fixture-entry',
    resolveId(id) { if (id === '/popup-fixture.js') return '\0popup-fixture-entry'; },
    load(id) { if (id === '\0popup-fixture-entry') return popupEntry; },
    configureServer(server) { server.middlewares.use((req, res, next) => {
      if (req.url !== '/popup-test') return next();
      res.setHeader('content-type', 'text/html');
      res.end('<div id="app"></div><script type="module" src="/@vite/client"></script><script type="module" src="/popup-fixture.js"></script>');
    }); },
  });
  const server = await createServer(options);
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  const originalPopup = await readFile(popupFixture, 'utf8');
  try {
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
    await page.goto(base + '/popup-test');
    await page.waitForFunction(() => window.popupFixture);
    await page.evaluate(() => window.popupFixture.open());
    await page.locator('.mkup-menu').waitFor();
    await page.locator('[data-pb-amount]').waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-pb-amount]').count(), 1, 'popup has exactly one progressive blur layer');
    assert.equal(await page.locator('.mkup-name').textContent(), 'Alice');
    assert.equal(await page.locator('.mkup-username').textContent(), '@alice');
    assert.equal(await page.locator('.mkup-descriptionContent').textContent(), 'Biography');
    const descriptionBounds = await page.locator('.mkup-shell').evaluate(card => {
      const native = card.querySelector('.mkup-description').getBoundingClientRect();
      const vue = card.querySelector('.mkup-descriptionContent').getBoundingClientRect();
      return [native.x === vue.x, native.y === vue.y, native.width === vue.width, native.height === vue.height];
    });
    assert.deepEqual(descriptionBounds, [true, true, true, true], 'Vue MFM and Mün separators share one grid cell');
    await page.evaluate(() => window.popupFixture.update({ description: null }));
    await page.waitForFunction(() => document.querySelector('.mkup-description')?.textContent === 'No biography');
    assert.equal(await page.locator('.mkup-descriptionContent').count(), 0);
    await page.evaluate(() => window.popupFixture.update({ description: 'Biography' }));
    await page.locator('.mkup-descriptionContent').waitFor();
    assert.equal(await page.locator('.mkup-followed').textContent(), 'Follows you');
    assert.equal(await page.locator('.mkup-statusItem').count(), 2, 'followers-only following count is hidden before following');
    await page.evaluate(() => { window.refreshedFollow = document.querySelector('.mkup-follow'); window.popupFixture.update({ isFollowing:true }); });
    await page.waitForFunction(() => document.querySelector('.mkup-follow .ti-minus') && document.querySelectorAll('.mkup-statusItem').length === 3);
    assert.equal(await page.evaluate(() => window.refreshedFollow === document.querySelector('.mkup-follow')), true, 'a user refresh preserves follow control identity');
    await page.evaluate(() => window.popupFixture.update({ isFollowing:false }));
    await page.waitForFunction(() => document.querySelector('.mkup-follow .ti-plus') && document.querySelectorAll('.mkup-statusItem').length === 2);
    assert.equal(await page.locator('.mkup-avatar img').count(), 1, 'the established Vue avatar is rendered');
    for (const width of [1280, 393]) {
      await page.setViewportSize({ width, height: 852 });
      const layout = await page.locator('.mkup-shell').evaluate(shell => {
        const card = shell.querySelector('.mkup-card').getBoundingClientRect();
        const outer = shell.getBoundingClientRect();
        const menu = shell.querySelector('.mkup-menu').getBoundingClientRect();
        const follow = shell.querySelector('.mkup-follow').getBoundingClientRect();
        return { width: outer.width, sameCard: card.width === outer.width && card.height === outer.height, separated: menu.right <= follow.left };
      });
      assert.deepEqual(layout, { width: 300, sameCard: true, separated: true });
    }
    const legacyLayout = await page.locator('.mkup-shell').evaluate(shell => {
      const legacy = document.createElement('div');
      legacy.style.cssText = 'position:fixed;left:-2000px;top:0;width:300px;overflow:clip';
      const body = document.createElement('div');
      for (const selector of ['.mkup-banner', '.mkup-avatarBack', '.mkup-avatarLink', '.mkup-title', '.mkup-descriptionContent', '.mkup-status', '.mkup-menu', '.mkup-follow']) body.append(shell.querySelector(selector).cloneNode(true));
      legacy.append(body);
      document.body.append(legacy);
      const relative = (parent, selector) => {
        const outer = parent.getBoundingClientRect(), rect = parent.querySelector(selector).getBoundingClientRect();
        return [rect.x - outer.x, rect.y - outer.y, rect.width, rect.height];
      };
      const selectors = ['.mkup-banner', '.mkup-avatarBack', '.mkup-avatarLink', '.mkup-title', '.mkup-descriptionContent', '.mkup-status', '.mkup-menu', '.mkup-follow'];
      const differences = selectors.flatMap(selector => relative(shell, selector).map((value, i) => Math.abs(value - relative(legacy, selector)[i])));
      differences.push(Math.abs(shell.getBoundingClientRect().height - legacy.getBoundingClientRect().height));
      legacy.remove();
      return Math.max(...differences);
    });
    assert.ok(legacyLayout < 1, `subgrid card should preserve the original block layout (max difference: ${legacyLayout}px)`);
    await page.locator('.mkup-descriptionContent a').click();
    await page.locator('.mkup-name').click();
    await page.locator('.mkup-statusItem').last().click();
    assert.deepEqual((await page.evaluate(() => window.popupFixture.stats())).paths, ['/bio', '/@alice', '/@alice/followers']);
    await page.locator('.mkup-menu').click();
    await page.waitForFunction(() => window.popupFixture.stats().cleaned === 1);
    let stats = await page.evaluate(() => window.popupFixture.stats());
    assert.equal(stats.menus[0].anchor, '_button mkup-menu');
    assert.equal(stats.menus[0].menu[0].text, 'Alice');
    assert.equal(stats.connections, 1);
    await page.evaluate(() => { window.originalMenu = document.querySelector('.mkup-menu'); window.originalFollow = document.querySelector('.mkup-follow'); });
    await page.locator('.mkup-follow').click();
    await page.waitForFunction(() => window.popupFixture.stats().calls.includes('following/create'));
    await page.waitForFunction(() => !document.querySelector('.mkup-follow .ti-plus') && !document.querySelector('.mkup-follow .ti-minus'));
    await page.evaluate(() => window.popupFixture.notify('follow', { isFollowing:true, hasPendingFollowRequestFromYou:false, followingCount:11, followersCount:10, isFollowed:false }));
    await page.waitForFunction(() => document.querySelectorAll('.mkup-statusItem').length === 3 && !document.querySelector('.mkup-followed'));
    assert.match(await page.locator('.mkup-status').textContent(), /11/);
    assert.match(await page.locator('.mkup-status').textContent(), /10/);
    assert.equal(await page.locator('.mkup-follow .ti-minus').count(), 1, 'real follow button tracks stream event');
    assert.equal(await page.evaluate(() => window.originalMenu === document.querySelector('.mkup-menu') && window.originalFollow === document.querySelector('.mkup-follow')), true);
    await writeFile(popupFixture, originalPopup.replace('ti ti-dots', 'ti ti-dots hmr-live-card'));
    await page.locator('.hmr-live-card').waitFor({ state: 'attached' });
    assert.equal(await page.evaluate(() => window.originalFollow === document.querySelector('.mkup-follow')), true, 'native HMR does not remount the real Vue follow button');
    assert.equal(await page.locator('.mkup-follow .ti-minus').count(), 1);
    await page.locator('.mkup-follow').click();
    await page.waitForFunction(() => window.popupFixture.stats().calls.includes('following/delete'));
    await page.evaluate(() => window.popupFixture.notify('unfollow', { isFollowing:false, hasPendingFollowRequestFromYou:false }));
    await page.waitForFunction(() => document.querySelectorAll('.mkup-statusItem').length === 2);
    await page.evaluate(() => window.popupFixture.hide());
    await page.waitForFunction(() => !document.querySelector('.mkup-shell'));
    assert.equal((await page.evaluate(() => window.popupFixture.stats())).connections, 0);
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.popupFixture.open());
      await page.locator('.mkup-menu').waitFor();
      assert.equal((await page.evaluate(() => window.popupFixture.stats())).connections, 1);
      await page.evaluate(() => window.popupFixture.remove());
      await page.waitForFunction(() => !document.querySelector('.mkup-shell'));
      assert.equal((await page.evaluate(() => window.popupFixture.stats())).connections, 0);
    }
    await page.evaluate(() => window.popupFixture.query());
    await page.waitForFunction(() => window.popupFixture.stats().pending === 1);
    await page.evaluate(() => window.popupFixture.reject());
    await page.locator('.test-retry').waitFor();
    await page.locator('.test-retry').click();
    await page.waitForFunction(() => window.popupFixture.stats().pending === 1);
    await page.evaluate(() => window.popupFixture.resolve());
    await page.locator('.mkup-menu').waitFor();
    assert.equal(await page.locator('.mkup-name').textContent(), 'Alice', 'fetch retry restores the card');
    await page.evaluate(() => window.popupFixture.remove());
    await page.waitForFunction(() => !document.querySelector('.mkup-shell'));
    await page.evaluate(() => window.popupFixture.query());
    await page.waitForFunction(() => window.popupFixture.stats().pending === 1);
    await page.evaluate(() => window.popupFixture.hide());
    await page.waitForFunction(() => !document.querySelector('.mkup-shell'));
    await page.evaluate(() => window.popupFixture.reject());
    await page.waitForTimeout(50);
    assert.equal(await page.locator('.test-retry').count(), 0, 'stale fetch rejection cannot revive a closed popup');
    assert.deepEqual(errors, []);
    const retryPage = await browser.newPage();
    let failedOnce = false;
    await retryPage.route('**/src/hybrid/user-popup-card.ts*', route => {
      if (!failedOnce) { failedOnce = true; return route.abort('failed'); }
      return route.continue();
    });
    await retryPage.goto(base + '/popup-test');
    await retryPage.waitForFunction(() => window.popupFixture);
    await retryPage.evaluate(() => window.popupFixture.open());
    await retryPage.locator('.test-retry').waitFor();
    await retryPage.locator('.test-retry').click();
    await retryPage.locator('.mkup-menu').waitFor();
    assert.equal(failedOnce, true, 'popup can retry a failed native module load');
    await retryPage.close();
    const animationPage = await browser.newPage();
    await animationPage.goto(base + '/popup-test');
    await animationPage.waitForFunction(() => window.popupFixture);
    await animationPage.evaluate(() => {
      const style = document.documentElement.style;
      style.setProperty('--MI-motion-duration-surface-enter', '1s');
      style.setProperty('--MI-motion-duration-feedback', '100ms');
      style.setProperty('--MI-motion-ease-emphasized', 'ease');
      style.setProperty('--MI-motion-ease-exit', 'ease');
      style.setProperty('--MI-durFast', '100ms');
      style.setProperty('--MI-easeOut', 'ease');
      window.popupPreferences.s.animation = true;
      window.popupFixture.open();
    });
    await animationPage.waitForFunction(() => document.querySelector('.mkup-shell')?.parentElement?.className.includes('transition_popup_enterActive'));
    assert.equal(await animationPage.locator('.mkup-shell').evaluate(el => getComputedStyle(el.parentElement).transitionDuration), '1s');
    await animationPage.evaluate(() => window.popupFixture.hide());
    await animationPage.waitForFunction(() => !document.querySelector('.mkup-shell'));
    await animationPage.close();
    const delayedPage = await browser.newPage();
    let release;
    let started;
    const requested = new Promise(resolve => { started = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    await delayedPage.route('**/src/hybrid/user-popup-card.ts*', async route => { started(); await gate; await route.continue().catch(() => {}); });
    await delayedPage.goto(base + '/popup-test');
    await delayedPage.waitForFunction(() => window.popupFixture);
    await delayedPage.evaluate(() => window.popupFixture.open());
    await requested;
    await delayedPage.evaluate(() => window.popupFixture.hide());
    await delayedPage.waitForFunction(() => !document.querySelector('.mkup-shell'));
    release();
    await delayedPage.waitForTimeout(100);
    assert.equal(await delayedPage.locator('.mkup-menu').count(), 0, 'a late native import cannot mount a closed popup');
    await delayedPage.close();
  } finally {
    await writeFile(popupFixture, originalPopup);
    await browser.close();
    await server.close();
  }
});

test('native post form editor keeps the caret and defers IME input like v-model', { timeout: 60000 }, async () => {
  const server = await createServer(config());
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/editor`);
    const area = page.getByTestId('post-form-text');
    await area.click();
    await page.keyboard.type('hello world');
    await area.evaluate(el => el.setSelectionRange(0, 0));
    await page.keyboard.type('> ');
    assert.equal(await area.inputValue(), '> hello world');
    assert.equal(await area.evaluate(el => el.selectionStart), 2);
    assert.deepEqual(await page.evaluate(() => window.editor.events.filter(([name]) => name === 'text').at(-1)), ['text', '> hello world']);
    assert.ok(await page.evaluate(() => window.editor.elements.textarea instanceof HTMLTextAreaElement));

    // Composition input reaches the shell only once, when it ends.
    const before = await page.evaluate(() => window.editor.events.filter(([name]) => name === 'text').length);
    await area.evaluate(el => {
      el.dispatchEvent(new CompositionEvent('compositionstart'));
      el.value += 'ㅎ';
      el.dispatchEvent(new InputEvent('input', { isComposing: true }));
      el.value = el.value.slice(0, -1) + '하';
      el.dispatchEvent(new CompositionEvent('compositionend', { data: '하' }));
    });
    const texts = await page.evaluate(() => window.editor.events.filter(([name]) => name === 'text'));
    assert.equal(texts.length, before + 1);
    assert.deepEqual(texts.at(-1), ['text', '> hello world하']);

    // The error describes the field without overlapping the editing surface.
    await page.evaluate(() => window.editor.set({ textRemaining: -2, textOver: true }));
    await page.getByRole('alert').waitFor();
    const field = page.getByRole('textbox', { name: 'Note' });
    assert.equal(await field.getAttribute('aria-invalid'), 'true');
    assert.equal(await field.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')).textContent), 'Too long-2');
    // Shell-driven values (a cleared draft) replace the field.
    await page.evaluate(() => window.editor.set({ text: '', textRemaining: null, textOver: false }));
    await page.waitForFunction(() => document.querySelector('textarea').value === '');

    // CW and hashtags keep a visible label once text is typed (no placeholder-only names).
    await page.evaluate(() => window.editor.set({ useCw: true, withHashtags: true }));
    for (const label of ['CW', 'Tags']) {
      const named = page.locator('label', { hasText: label });
      assert.equal(await named.evaluate(el => document.getElementById(el.htmlFor)?.tagName), 'INPUT', `${label} label points at its field`);
      assert.equal(await page.getByLabel(label, { exact: true }).getAttribute('placeholder'), null);
    }

    // A failed send says why and offers Retry in place; a restored draft offers Clear.
    await page.evaluate(() => window.showLedger({ kind: 'failed', reason: 'Network down', busy: false }));
    const ledger = page.getByTestId('post-form-ledger');
    assert.equal(await ledger.getAttribute('role'), 'alert');
    assert.match(await ledger.textContent(), /Not sent.*Network down.*Your text is kept\./);
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.evaluate(() => window.showLedger({ kind: 'restored' }));
    assert.equal(await ledger.getAttribute('role'), 'status');
    await page.getByRole('button', { name: 'Clear draft' }).click();
    assert.deepEqual(await page.evaluate(() => window.ledgerEvents), ['retry', 'clearDraft']);
  } finally {
    await browser.close();
    await server.close();
  }
});

test('form labels name their fields, unsaved values revert, and dialogs keep focus and typed text', { timeout: 60000 }, async () => {
  const options = config();
  options.plugins.unshift(formsMocks(root));
  const server = await createServer(options);
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/forms`);
    const name = page.getByRole('textbox', { name: 'Display name' });
    await name.waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Bio' }).count(), 1, 'textarea is named by its label');
    // Clicking the label text focuses the field natively; the caption describes it.
    await page.locator('label', { hasText: 'Display name' }).click();
    assert.equal(await name.evaluate(el => document.activeElement === el), true);
    const description = () => name.evaluate(el => (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map(id => document.getElementById(id)?.textContent?.trim()).join('|'));
    assert.equal(await description(), 'Shown on your profile');
    // An unsaved manual-save value says so, and Escape returns it to the saved value.
    await name.fill('Bob');
    await page.getByText('Not saved yet. Esc reverts.').waitFor();
    assert.equal(await description(), 'Shown on your profile|Not saved yet. Esc reverts.');
    await name.press('Escape');
    assert.equal(await name.inputValue(), 'Alice');
    assert.equal(await page.getByText('Not saved yet. Esc reverts.').count(), 0);
    assert.equal(await page.evaluate(() => window.forms.name.value), 'Alice');

    // A destructive confirm rests on Cancel, is a named dialog, and returns focus to its opener.
    await page.locator('#opener').focus();
    await page.keyboard.press('Enter');
    // The modal root is a zero-height positioning layer, so wait for it in the tree, not for a box.
    await page.getByRole('dialog', { name: 'Delete this?' }).waitFor({ state: 'attached' });
    await page.waitForFunction(() => document.activeElement?.dataset.testid === 'modal-dialog-cancel');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.forms.results.length === 1);
    assert.equal(await page.evaluate(() => window.forms.results[0].canceled), true, 'Enter on the resting focus cancels');
    await page.waitForFunction(() => document.activeElement?.id === 'opener');
    await page.waitForFunction(() => document.querySelector('[role=dialog]') == null);

    // A backdrop click never throws away text typed into a dialog; Escape still cancels.
    // (Opened from the keyboard: WebKit does not focus a mouse-clicked button, so there is no opener to return to.)
    await page.locator('#asker').focus();
    await page.keyboard.press('Enter');
    const rename = page.getByRole('dialog', { name: 'Rename' });
    await rename.waitFor({ state: 'attached' });
    await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT' && document.activeElement.closest('[role=dialog]'));
    await page.keyboard.press('End');
    await page.keyboard.type('er');
    await page.mouse.click(4, 4);
    await page.waitForTimeout(100);
    assert.equal(await rename.count(), 1, 'edited input dialog survives a stray backdrop click');
    assert.equal(await rename.getByRole('textbox').inputValue(), 'older');
    assert.equal(await page.evaluate(() => window.forms.results.length), 1);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.forms.results.length === 2);
    await page.waitForFunction(() => document.activeElement?.id === 'asker');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await server.close();
  }
});

test('narrow native timeline actions stay reachable and activate once', { timeout: 60000 }, async () => {
  const server = await createServer(config());
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, hasTouch: true });
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/number`);
    await page.evaluate(async () => {
      const { timeline } = await import('/src/hybrid/timeline.ts');
      const { createSnapshotChannel } = await import('/src/hybrid/contracts.ts');
      const host = document.body.appendChild(document.createElement('article'));
      const appear = {
        id: 'test', poll: { multiple: false }, files: [{ id: 'image', type: 'image/png', name: 'image.png', isSensitive: true, properties: {} }],
        user: { username: 'alice', name: 'Alice' }, text: 'A test note', reactionAcceptance: 'likeOnly',
        repliesCount: 12, renoteCount: 5, createdAt: new Date().toISOString(), visibility: 'public',
      };
      window.actions = [];
      const services = {
        i18n: {
          ts: { reply: 'Reply', menu: 'Menu', clip: 'Clip', like: 'Like', details: 'Details', renote: 'Renote',
            sensitive: 'Sensitive', clickToShow: 'Reveal', hide: 'Hide', _poll: { showResult: 'Results', vote: 'Vote' } },
          tsx: { _poll: { totalVotes: ({ n }) => String(n), votesCount: ({ n }) => String(n) } },
        },
        pollVote: () => new Promise(resolve => { window.actions.push('vote'); window.cancelVote = () => resolve(false); }),
        mediaPrefs: () => ({ oneImageAppearance: '16_9' }), splitMedia: files => ({ banners: [], previewable: files }),
        hideByDefault: () => true, updateGallery: () => {}, claimGallery: () => {}, releaseGallery: () => {},
        mediaRef: () => () => {}, blurhashColor: () => '#222', mediaImageUrl: () => services.avatarUrl(),
        canReveal: async () => true, mediaClick: () => window.actions.push('open'),
        userPage: () => '/profile', avatarUrl: () => 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
        acct: () => 'alice', link: () => ({}), notePage: () => '/note', formatNumber: String,
        absoluteTime: () => '', relativeTime: () => '2m', urlPreviewEnabled: () => false,
        userPreview: () => () => {}, ref: () => () => {}, widthRef: set => el => { if (el) set(host.clientWidth); },
        live: createSnapshotChannel({ reactionCount: 1, myReaction: null, pollChoices: [{ text: 'First', votes: 1 }, { text: 'Second', votes: 2 }] }),
        openThread: () => {}, reply: () => {}, toggleReact: () => {},
        showMenu: () => window.actions.push('menu'), renote: () => window.actions.push('renote'), clip: () => window.actions.push('clip'),
      };
      const inputs = createSnapshotChannel({ muted: false, appear, note: appear, canRenote: true, settings: { showActionsOnlyHover: true, showClipButton: true } });
      const feed = createSnapshotChannel({
        rows: [{ id: appear.id, entry: { inputs, services } }], queued: 4, animation: false, blur: true,
      });
      timeline.mount(host, {
        inputs: feed, signal: new AbortController().signal, emit: () => {},
        services: {
          i18n: { ts: { newNote: 'New notes', newNotesWaiting: 'Notes are waiting', noMoreHistory: 'End of history' } },
          // The host marks the previous top note when it releases the queue.
          releaseQueue: () => feed.publish({ ...feed.getSnapshot(), queued: 0, ended: true,
            rows: feed.getSnapshot().rows.map(row => ({ ...row, mark: { newer: 3, label: 'Above: 3 new' } })) }),
        },
      });
    });
    const release = page.getByRole('button', { name: /New notes.*4/ });
    await page.locator('article [data-pb-amount]').waitFor({ state: 'attached' });
    assert.equal(await page.locator('article [data-pb-amount]').isVisible(), false);
    assert.equal(await page.getByRole('status').textContent(), 'Notes are waiting');
    await release.press('Enter');
    await release.waitFor({ state: 'detached' });
    await page.locator('article [data-pb-amount]').waitFor({ state: 'detached' });
    // The tide line names the boundary; held-note status clears; the history end is stated.
    await page.getByRole('separator', { name: 'Above: 3 new' }).waitFor();
    assert.equal(await page.getByRole('status').textContent(), '');
    await page.getByText('End of history').waitFor();
    // React leads the action row.
    assert.equal(await page.locator('[data-hovered] button').first().getAttribute('aria-label'), 'Like (1)');
    await page.getByRole('button', { name: 'Renote (5)' }).press('Enter');
    await page.getByRole('button', { name: 'Clip' }).press('Space');
    await page.getByRole('button', { name: 'Menu' }).tap();
    assert.deepEqual(await page.evaluate(() => window.actions), ['renote', 'clip', 'menu']);
    const choice = page.getByRole('button', { name: 'First' });
    await choice.press('Enter');
    await choice.press('Space');
    assert.equal(await choice.getAttribute('aria-disabled'), 'true');
    await page.evaluate(() => window.cancelVote());
    await page.waitForFunction(() => document.querySelector('button[aria-disabled="false"]'));
    await page.getByRole('button', { name: 'Results' }).press('Space');
    await page.getByRole('button', { name: 'Vote' }).waitFor();
    await page.getByRole('button', { name: 'Sensitive · Reveal' }).press('Enter');
    await page.getByRole('button', { name: 'image.png' }).press('Space');
    assert.deepEqual(await page.evaluate(() => window.actions.slice(3)), ['vote', 'open']);
    await page.addStyleTag({ content: 'article { font-size: 200%; } button { font: inherit; }' });
    const targets = await page.locator('[data-hovered] button').evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()));
    assert.equal(targets.length, 6);
    for (const target of targets) assert.ok(target.left >= 0 && target.right <= 320 && target.width >= 44 && target.height >= 44);
  } finally {
    await browser.close();
    await server.close();
  }
});

test('shared navigation, controlled switches and offline retry', { timeout: 60000 }, async () => {
  const options = config();
  const fixture = `
    import { createApp, h, ref } from 'vue';
    import Tabs from '/src/components/global/MkPageHeader.tabs.vue';
    import Toggle from '/src/components/MkSwitch.vue';
    import Failure from '/src/components/global/MkError.vue';
    const tab = ref('0'), checked = ref(true), failed = ref(false);
    const tabs = ['Home', '로컬', 'Social', 'Global', 'Notifications and updates'].map((title, i) => ({ title, key: String(i) }));
    window.events = [];
    window.fail = () => { failed.value = true; };
    createApp({ render: () => [
      h(Tabs, { tabs, tab: tab.value, 'onUpdate:tab': key => { tab.value = key; } }),
      h(Toggle, { modelValue: checked.value, 'onUpdate:modelValue': value => { checked.value = value; },
        onChange: value => window.events.push(value) }, { default: () => 'Show replies' }),
      failed.value ? h(Failure, { onRetry: () => window.events.push('retry') }) : null,
    ] }).directive('tooltip', {}).mount('#app');
  `;
  const mocks = {
    '/number.js': fixture,
    '@/utility/haptic.js': 'export function haptic() {}',
    '@/directives/tooltip.js': 'export function attachTooltip() {}',
    '@/i18n.js': "export const i18n={ts:{itsOn:'On',itsOff:'Off',help:'Help',retry:'Retry',somethingHappened:'Failed'}}",
    '@/instance.js': 'export const instance={}',
    // Tab options read the animation preference; the real store loads the whole app.
    '@/preferences.js': 'export const prefer={s:{animation:false}}',
  };
  options.plugins.unshift({
    name: 'shared-controls-fixture', enforce: 'pre',
    resolveId(id) {
      const key = id.startsWith(root + '/src/') ? '@/' + id.slice(root.length + 5) : id;
      if (Object.hasOwn(mocks, key)) return '\0controls-' + key;
    },
    load(id) { if (id.startsWith('\0controls-')) return mocks[id.slice(10)]; },
  });
  const server = await createServer(options);
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 480 } });
    page.setDefaultTimeout(5000);
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/number`);
    const toggle = page.getByRole('switch', { name: 'Show replies' });
    await toggle.press('Space');
    await page.getByRole('switch', { checked: false }).waitFor();
    await page.locator('label').click();
    await page.getByRole('switch', { checked: true }).waitFor();
    await page.getByRole('button', { name: 'Home' }).press('End');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Notifications and updates', pressed: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.route('**/*', route => route.abort());
    await page.evaluate(() => window.fail());
    await page.getByRole('button', { name: 'Retry' }).click();
    assert.deepEqual(await page.evaluate(() => window.events), [false, true, 'retry']);
  } finally {
    await browser.close();
    await server.close();
  }
});

test('Mün navigation preserves destinations, filters, drawer actions and keyboard access across shell sizes', { timeout: 60000 }, async () => {
  const options = config();
  const mocks = {
    '/number.js': `
      import {createApp, h, ref} from 'vue';
      import Header from '/src/components/global/MkPageHeader.vue';
      import Tabs from '/src/components/MkTabs.vue';
      import Dock from '/src/ui/_common_/mobile-post-button.vue';
      import {sidebar} from '/src/hybrid/sidebar.ts';
      import {createSnapshotChannel} from '/src/hybrid/contracts.ts';
      const dock = ref(false), feed = ref(false), files = ref(false);
      window.showFeed = () => { feed.value = true; dock.value = true; };
      window.mountSide = () => {
        const el = document.createElement('div');
        el.id = 'sidebar';
        el.style.cssText = 'height:calc(100vh - 16px);width:234px;position:fixed;top:8px;left:10px';
        document.body.append(el);
        const item = (key, title, icon) => ({key, title, icon:'ti ti-'+icon});
        const inputs = createSnapshotChannel({
          account:{name:'Min',username:'min',host:'example.org',avatarUrl:'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='},
          blur:true,homeActive:true,
          text:{home:'Home',navbar:'Navigation',pinned:'Pinned',edit:'Edit',note:'Compose',widgets:'Widgets',account:'Account',unread:'Unread'},
          primary:[item('search','Search','search'),{...item('alerts','Notifications','bell'),indicated:true,count:'7'}],
          slots:[item('chat','Chat','messages'),{...item('drive','Drive','cloud'),href:'/my/drive',active:true},item('clips','Clips','paperclip'),item('channels','Channels','device-tv')],
          secondary:[item('settings','Settings','settings'),item('explore','Explore','hash'),item('more','More','grid-dots')],
        });
        window.rail = () => {el.style.width = '72px';inputs.publish({...inputs.getSnapshot(),rail:true})};
        sidebar.mount(el,{inputs,signal:new AbortController().signal,emit:()=>{},services:{
          open:(key,_,inWindow)=>{window.last=key;window.inWindow=!!inWindow},compose:()=>window.last='compose',editSlots:()=>window.last='edit',
        }});
      };
      import {prefer} from '@/preferences.js';
      const bottom = ref(false), mobile = ref(true), tab = ref('home');
      const tabs = ['home', 'planet', 'users', 'world'].map(key => ({ title: key, iconOnly: true, icon: 'ti ti-' + key, key }));
      window.mode = (below, phone, blur) => { bottom.value = below; mobile.value = phone; prefer.s.useBlurEffect = blur; };
      const app = createApp({ render: () => {
        const props = { tabs: feed.value ? tabs.map(t => ({ ...t, iconOnly: false })) : tabs, tab: tab.value, 'onUpdate:tab': key => { tab.value = key; } };
        return [
          h(Header, { ...(bottom.value ? {} : props), displayMyAvatar: true, canOmitTitle: true,
            feed: feed.value ? { name:tab.value, icon:'ti ti-'+tab.value, filters:[
              {key:'files', label:'Files only', icon:'ti ti-photo', enabled:files.value, toggle:()=>{files.value=!files.value}},
              {key:'replies', label:'Replies', icon:'ti ti-messages', disabled:files.value, enabled:false},
            ] } : undefined,
            overridePageMetadata: { title: 'Timeline' },
            actions: [{text:'Options', icon:'ti ti-adjustments', handler:()=>{}}] }),
          dock.value && mobile.value ? h(Dock, {dock:true}) : null,
          bottom.value ? h(Tabs, {...props, centered:true, tabHighlightUpper:true, blur:prefer.s.useBlurEffect}) : null,
        ];
      }});
      app.provide('shell', {isMobile: mobile, timelineDock:dock, openDrawer() { window.opened = true; }});
      app.mount('#app');
    `,
    '@/preferences.js': "import {reactive} from 'vue'; export const prefer=reactive({s:{useBlurEffect:true}})",
    '@/di.js': "export const DI={mobileShell:'shell',pageMetadata:'metadata'}",
    '@/utility/identity-services.js': "export const noteSettings={value:{}}, identityServices={userPage:()=>'',acct:()=>'',avatarUrl:()=>'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='}",
    '@/directives/tooltip.js': 'export function attachTooltip() {}',
    '@/navbar.js': 'export const navbarItemDef={}',
    '@/os.js': 'export function popupMenu() {} export function post(){window.last="compose"}',
    '@/accounts.js': 'export function getAccountMenu() {}',
    '@/i.js': 'export const $i={hasUnreadNotification:true}',
    '@/i18n.js': "export const i18n={ts:{filter:'Filters',note:'Compose',timeline:'Timeline',menu:'Menu',account:'Account',notifications:'Notifications',widgets:'Widgets',unread:'Unread'}}",
  };
  options.plugins.unshift({
    name: 'header-fixture', enforce: 'pre',
    resolveId(id) {
      const key = id.startsWith(root + '/src/') ? '@/' + id.slice(root.length + 5) : id;
      if (Object.hasOwn(mocks, key)) return '\0header-' + key;
    },
    load(id) { if (id.startsWith('\0header-')) return mocks[id.slice(8)]; },
  });
  const server = await createServer(options);
  await server.listen();
  const browser = await (process.env.HYBRID_BROWSER === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 480 } });
    page.setDefaultTimeout(6000);
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/number`);
    await page.addStyleTag({ content: 'body { margin: 0 } ._button { font: inherit; border: none; padding: 0 }' });
    const button = name => page.getByRole('button', { name, exact: true });
    await page.locator('header [data-pb-amount]').waitFor({ state: 'attached' });
    assert.equal(await page.locator('header [data-pb-amount]').isVisible(), false);
    await button('Menu').click();
    assert.equal(await page.evaluate(() => window.opened), true);
    await button('Notifications, Unread').click();
    await page.getByRole('heading', { name: 'Notifications' }).waitFor();
    await button('Timeline').click();
    await button('planet').click();
    await page.getByRole('button', {name:'planet', pressed:true}).waitFor();
    await page.evaluate(() => window.mode(true, true, true));
    await page.locator('[data-pb-amount]').nth(1).waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-pb-amount]').nth(1).isVisible(), false);
    await button('Widgets').click();
    await page.getByRole('heading', { name: 'Widgets' }).waitFor();
    await button('Timeline').click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.setViewportSize({ width: 740, height: 480 });
    await page.evaluate(() => window.mode(false, false, false));
    await page.locator('[data-pb-amount]').first().waitFor({ state: 'detached' });
    await page.locator('header').getByRole('button', { name: 'planet', pressed: true }).waitFor();
    await page.addStyleTag({ content: '#app { overflow: auto; height: 240px } header { position: sticky; top: 0 } #app::after { content: ""; display: block; height: 900px }' });
    await page.locator('#app').evaluate(el => { el.scrollTop = 400; });
    await button('world').click();
    await page.waitForFunction(() => document.querySelector('#app').scrollTop === 0);
    await page.setViewportSize({ width: 320, height: 540 });
    await page.evaluate(() => { window.mode(false, true, true); window.showFeed(); });
    await button('Filters').waitFor();
    assert.ok(await page.locator('header').evaluate(el => el.offsetHeight <= 66));
    await button('Filters').click();
    await page.addStyleTag({ content: 'header [role="group"] button i { display: inline-block; width: 24px }' });
    await button('Files only').click();
    await page.waitForFunction(() => {
      const tab = document.querySelector('header button[aria-label="world"]');
      const strip = tab.closest('[role="group"]').getBoundingClientRect();
      return tab.getBoundingClientRect().right <= strip.right + 1;
    });
    await page.getByRole('button', { name: 'Files only', pressed: true }).waitFor();
    assert.ok(await button('Replies').isDisabled());
    await page.keyboard.press('Escape');
    await button('Files only').waitFor({ state: 'detached' });
    assert.equal(await button('Filters').evaluate(el => document.activeElement === el), true);
    await button('Notifications, Unread').click();
    await page.getByRole('heading', { name: 'Notifications' }).waitFor();
    await page.locator('nav').getByRole('button', {name:'Timeline'}).click();
    await button('Compose').click();
    assert.equal(await page.evaluate(() => window.last), 'compose');
    await page.setViewportSize({ width: 1280, height: 830 });
    await page.evaluate(() => { window.mode(false, false, true); window.mountSide(); });
    const nav = page.getByRole('navigation', { name: 'Navigation' });
    // A place is a link to its address and marks itself as the current page;
    // plain click navigates in-app, Shift asks for a window, and Ctrl/Cmd is
    // left to the browser (new tab).
    const drive = nav.getByRole('link', { name: 'Drive' });
    assert.equal(await drive.getAttribute('href'), '/my/drive');
    assert.equal(await drive.getAttribute('aria-current'), 'page');
    await drive.click();
    assert.deepEqual(await page.evaluate(() => [window.last, window.inWindow]), ['drive', false]);
    await drive.click({ modifiers: ['Shift'] });
    assert.equal(await page.evaluate(() => window.inWindow), true);
    await page.evaluate(() => {
      window.last = null;
      document.addEventListener('click', ev => { window.passed = !ev.defaultPrevented; ev.preventDefault(); }, { once: true });
    });
    await drive.click({ modifiers: ['ControlOrMeta'] });
    assert.deepEqual(await page.evaluate(() => [window.last, window.passed]), [null, true]);
    await page.evaluate(() => window.rail());
    await page.setViewportSize({ width: 680, height: 500 });
    await nav.getByRole('button', { name: 'More' }).press('Enter');
    assert.equal(await page.evaluate(() => window.last), 'more');
    await nav.getByRole('button', { name: 'Compose' }).click();
    assert.equal(await page.evaluate(() => window.last), 'compose');
  } finally {
    await browser.close();
    await server.close();
  }
});
