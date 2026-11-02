/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
// Foreground pixel/interaction parity against the last Vue implementation.
// ProgressiveBlur and spring motion are intentionally tested separately from
// settled foreground pixels. Run with node scripts/test-mun-menu.mjs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = path.join(root, 'packages/frontend');
const require = createRequire(path.join(frontend, 'package.json'));
const { createServer } = await import(require.resolve('vite'));
const { default: vue } = await import(require.resolve('@vitejs/plugin-vue'));
const { munPlugin } = await import(path.join(frontend,'node_modules/@mun-ui/vite/dist/index.js'));
const browsers = require('playwright');
const base = '643be76172';
const baselineNames = ['MkMenu', 'MkMenu.child', 'MkModal', 'MkPopupMenu', 'MkContextMenu'];
const originals = Object.fromEntries(baselineNames.map(name => {
 let source = execFileSync('git', ['show', `${base}:packages/frontend/src/components/${name}.vue`], { cwd: root, encoding: 'utf8' });
 for (const component of baselineNames) source = source.replaceAll(`'./${component}.vue'`, `'./${component}.__base.vue'`);
 return [path.join(frontend, `src/components/${name}.__base.vue`), source];
}));
const stubs = {
 '@/os.js': `export const popupMenu=async(items,anchor)=>{window.drawers.push(items.length);await new Promise(resolve=>window.drawerDone=resolve)}; export const pageWindow=to=>window.windows.push(to);export const contextMenu=items=>window.linkMenu=items;export const claimZIndex=()=>100;`,
 '@/i18n.js': `export const i18n={ts:{itsOn:'On',itsOff:'Off',openInWindow:'Window',showInPage:'Page',openInNewTab:'Tab',copyLink:'Copy'}};`,
 '@/preferences.js': `const q=new URLSearchParams(location.search);export const prefer={s:{animation:q.has('animated'),menuStyle:q.get('style')??'popup',useProgressiveBlurForModal:q.has('blur')}};`,
 '@/utility/touch.js': `export const isTouchUsing=new URLSearchParams(location.search).has('touch');`,
 '@/router.js': `export const useRouter=()=>({pushByPath:(...args)=>window.routes.push(args)});`,
 '@/utility/copy-to-clipboard.js': `export const copyToClipboard=text=>{window.copied=text};`,
 '@@/js/config.js': `export const url='https://example.invalid';`,
 '@/directives/tooltip.js': `export const attachTooltip=(element,text)=>{element.title=text;return ()=>{element.removeAttribute('title')}};export default {};`,
};
const entry = `
import {createApp,h,ref,computed,defineComponent,nextTick} from 'vue';
import Menu from '/src/components/MkMenu.vue';import Context from '/src/components/MkContextMenu.vue';import Popup from '/src/components/MkPopupMenu.vue';import Baseline from '/src/components/MkMenu.__base.vue';import ContextBaseline from '/src/components/MkContextMenu.__base.vue';import PopupBaseline from '/src/components/MkPopupMenu.__base.vue';
import {makeHotkey} from '@/utility/hotkey.js';
const q=new URLSearchParams(location.search);window.events=[];window.routes=[];window.windows=[];window.drawers=[];
const toggle=ref(false),disabled=ref(false),radio=ref('a'),label=ref('Caption');
let resolvePending;const pending=new Promise(resolve=>resolvePending=resolve);
let resolveChild;let calls=0;
const custom=defineComponent({props:['value'],setup:p=>()=>h('div',{style:'padding:5px 16px'},p.value)});
const user={id:'u',name:'User',username:'user',avatarUrl:''};
const normal=[{type:'label',text:'Menu label'},{text:'Action',caption:label,icon:'ti ti-copy',indicate:true,action:()=>events.push('action')},
 {text:'Active',active:computed(()=>true),action:()=>events.push('active')},{type:'divider'},
 {type:'switch',text:'Switch',ref:toggle,disabled},{type:'switch',text:'Icon switch',caption:'Caption',icon:'ti ti-bell',ref:toggle},
 {type:'switch',text:'Disabled',ref:toggle,disabled:true},
 {type:'radio',text:'Radio',ref:radio,options:[{label:'A',value:'a'},{label:'B',value:'b'}]},
 {type:'parent',text:'Children',icon:'ti ti-menu-2',children:()=>{calls++;return [{text:'Child action',action:()=>events.push('child')},{type:'parent',text:'Grandchildren',children:[{text:'Grandchild',action:()=>events.push('grandchild')}]}]}},
 {type:'parent',text:'Slow children',children:()=>new Promise(resolve=>resolveChild=resolve)},
 {type:'link',text:'Internal',to:'/internal',avatar:user}, {type:'a',text:'External',href:'#external',target:'_blank',download:'file'},
 {type:'user',user,active:false,indicate:true,action:()=>events.push('user')},
 {text:'Danger',danger:true,action:()=>events.push('danger')},
 {type:'component',component:custom,props:{value:label}},pending];
const items=ref(normal);const shown=ref(true);const C=q.has('context')?(q.has('base')?ContextBaseline:Context):q.has('popup')?(q.has('base')?PopupBaseline:Popup):q.has('base')?Baseline:Menu;
const props={...(q.has('context')?{ev:{pageX:940,pageY:880}}:{}),...(q.has('popup')?{anchorElement:document.getElementById('outside'),returnFocusTo:document.getElementById('outside')}:{}),align:q.get('align')??undefined,width:q.has('width')?260:undefined,maxHeight:q.has('height')?180:undefined,asDrawer:q.has('drawer'),debugShowPredictionCone:q.has('cone')};
const tracked=new Map();
for(const method of ['addEventListener','removeEventListener']){const original=document[method].bind(document);document[method]=(type,listener,options)=>{if(type==='focusin'||type==='mousedown'){let set=tracked.get(type);if(!set)tracked.set(type,set=new Set());if(method==='addEventListener')set.add(listener);else set.delete(listener)}return original(type,listener,options)}}
window.menuListenerCount=()=>[...tracked.values()].reduce((count,set)=>count+set.size,0);
const app=createApp({render:()=>shown.value?h(C,{...props,items:items.value,onClose:a=>{if(!q.has('popup')&&!q.has('context'))events.push(['close',a])},onHide:()=>events.push('hide'),onClosing:()=>{if(q.has('popup'))events.push('closing')},onClosed:()=>{events.push(['closed']);shown.value=false}}):null});
const avatar=defineComponent({props:['user'],setup:()=>()=>h('span',{style:'display:inline-block;background:#aaa;border-radius:100%'},'')});
const name=defineComponent({props:['user'],setup:p=>()=>h('span',{},p.user.name)});
const ellipsis=defineComponent({setup:()=>()=>h('span',{},[h('span',{},'.'),h('span',{},'.'),h('span',{},'.')])});
app.component('MkAvatar',avatar);app.component('MkUserName',name);app.component('MkEllipsis',ellipsis);
app.component('MkA',defineComponent({props:['to'],setup:(p,{slots})=>()=>h('a',{href:p.to,onClick:event=>{event.preventDefault();routes.push([p.to])}},slots.default?.())}));
app.directive('hotkey',{mounted:(el,b)=>{el._key=makeHotkey(b.value);el.addEventListener('keydown',el._key)},beforeUnmount:el=>el.removeEventListener('keydown',el._key)});
app.directive('tooltip',{});app.mount('#app');
window.fixture={toggle,disabled,radio,label,items,resolvePending,slow:()=>resolveChild?.([{text:'Late child',action:()=>{}}]),calls:()=>calls,unmount:()=>{shown.value=false},replace:()=>{items.value=[{text:'Replacement',action:()=>events.push('replacement')}]}};
window.ready=true;
`;
const html = `<meta name="viewport" content="width=device-width, initial-scale=1"><style>
:root{--MI-popup: #fff;--MI_THEME-fg:#222;--MI_THEME-fgHighlighted:#000;--MI_THEME-fgOnAccent:#fff;--MI_THEME-indicator:#e33;--MI_THEME-divider:#bbb;--MI-hairline:#ccc;--MI_THEME-panel:#fff;--MI_THEME-focus:#36f;--MI_THEME-error:#d22;--MI_THEME-accent:#36c;--MI_THEME-accentedBg:#e0eaff;--MI_THEME-switchOffBg:#ccc;--MI_THEME-switchOffFg:#fff;--MI_THEME-switchOnBg:#36c;--MI_THEME-switchOnFg:#fff;--MI-margin:16px;--MI-dur:0s;--MI-durFast:0s;--MI-easeOut:linear;}
body{margin:0;background:#eee;font:14px/1.5 sans-serif}#app{position:absolute;top:30px;left:30px;width:max-content}body.overlay #app{position:static;width:auto}body.drawer #app{left:0;right:0;top:auto;bottom:0;width:auto}
._button{appearance:none;padding:0;margin:0;background:none;border:0;border-radius:0;color:inherit;font:inherit;cursor:pointer;display:inline-block;text-align:initial;text-decoration:none;box-sizing:border-box}
._modalBg{position:fixed;inset:0}._popup{background:#fff;border-radius:12px}._shadow{box-shadow:0 4px 32px #0003}._indicatorCircle{display:inline-block;width:6px;height:6px;border-radius:100%;background:currentColor}.ti-fw{display:inline-block;width:1.28571429em;text-align:center}
body:not(.blur) [data-progressive-blur],body:not(.blur) [data-pb-amount]{display:none!important}body.blur{background:repeating-linear-gradient(90deg,#ddd 0 3px,#777 3px 6px)}*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}</style><div id="app"></div><button id="outside" style="position:absolute;bottom:0;right:0">Outside</button><script>if(new URLSearchParams(location.search).has('context')||new URLSearchParams(location.search).has('popup'))document.body.classList.add('overlay');for(const key of ['drawer','blur'])if(new URLSearchParams(location.search).has(key))document.body.classList.add(key);</script><script type="module" src="/__menu_entry.js"></script>`;
const fixtureConfig = {configFile:false,root:frontend,logLevel:'error',plugins:[{
 name:'menu-parity-fixture',enforce:'pre',
 configureServer(vite){vite.middlewares.use((req,res,next)=>{if(!req.url.startsWith('/__menu?'))return next();res.setHeader('Content-Type','text/html');res.end(html)})},
 async resolveId(id,importer){
  if(id==='/__menu_entry.js')return '\0menu-entry';
  if(Object.hasOwn(stubs,id))return '\0stub:'+id;
  for(const name of ['MkAvatar','MkUserName'])if(id.endsWith('/'+name+'.vue'))return '\0leaf:'+name;
  if(id.endsWith('.__base.vue'))return path.join(frontend,id.startsWith('/src/')?id.slice(1):'src/components/'+path.basename(id));
  if(id.startsWith('@@/'))return this.resolve(path.join(root,'packages/frontend-shared',id.slice(3)).replace(/\.js$/,'.ts'),importer,{skipSelf:true});
  if(id.startsWith('@/'))return this.resolve(path.join(frontend,'src',id.slice(2)).replace(/\.js$/,'.ts'),importer,{skipSelf:true});
 },
 load(id){if(id==='\0menu-entry')return entry;if(id.startsWith('\0stub:'))return stubs[id.slice(6)];if(id.startsWith('\0leaf:'))return id.endsWith('MkAvatar')?`import{defineComponent,h}from'vue';export default defineComponent({props:['user'],setup:()=>()=>h('span',{style:'display:inline-block;background:#aaa;border-radius:100%'},'')});`:`import{defineComponent,h}from'vue';export default defineComponent({props:['user'],setup:p=>()=>h('span',{},p.user.name)});`;return originals[id]},
},vue(),munPlugin({include:/\.mun$/})],resolve:{alias:{vue:path.join(frontend,'node_modules/vue/dist/vue.esm-bundler.js')}},server:{host:'127.0.0.1',port:0,hmr:false}};
let server;
let pagePath='/__menu';
if(process.env.MENU_BUILD==='1') {
 const {build,preview}=await import(require.resolve('vite'));
 const {mkdir,writeFile}=await import('node:fs/promises');
 const {createHash}=await import('node:crypto');
 const {default:unwind}=await import(path.join(frontend,'lib/rollup-plugin-unwind-css-module-class-name.ts'));
 const directory=path.join(frontend,'node_modules/.menu-parity');
 const outDir=path.join(directory,'dist');
 await mkdir(directory,{recursive:true});await writeFile(path.join(directory,'index.html'),html);
 await build({...fixtureConfig,plugins:[...fixtureConfig.plugins,unwind()],css:{modules:{generateScopedName:(name,file)=>'m'+createHash('sha1').update(file+'-'+name).digest('hex').slice(0,7)}},build:{outDir,emptyOutDir:true,target:'esnext',rolldownOptions:{experimental:{nativeMagicString:true},input:path.join(directory,'index.html'),shimMissingExports:true}}});
 server=await preview({configFile:false,root:frontend,logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}});
 pagePath='/node_modules/.menu-parity/index.html';
} else {server=await createServer(fixtureConfig);await server.listen();}
const origin=`http://127.0.0.1:${server.httpServer.address().port}`;
if(process.env.MENU_FIXTURE_ONLY){console.log(origin+pagePath+'?');await new Promise(()=>{});}
try {
 for(const name of (process.env.MENU_BROWSER??'chromium,webkit').split(',')){
  const browser=await browsers[name].launch({headless:true});
  try{
   // Some macOS headless WebKit builds expose backdrop-filter in CSS but do
   // not composite it, even on a bare div. Do not mistake that for a menu bug.
   const probe=await browser.newPage();
   await probe.setContent('<body style="background:repeating-linear-gradient(90deg,#ddd 0 3px,#777 3px 6px)"><div id="probe" style="position:absolute;inset:30px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)"></div>');
   const filtered=await probe.screenshot();await probe.locator('#probe').evaluate(el=>el.remove());
   const backdropPixels=!filtered.equals(await probe.screenshot());await probe.close();
   assert.ok(backdropPixels||name==='webkit',name+' must composite backdrop-filter');
   if(!backdropPixels)console.log(name+': bare backdrop-filter is not composited in this headless engine; checking menu blur styles/ancestors, not blur pixels');
   const errors=[];
   const open=async(query='',options={})=>{const page=await browser.newPage({viewport:{width:960,height:900},...options});page.on('pageerror',e=>errors.push(query+': '+e.message));await page.goto(origin+pagePath+'?'+query);await page.waitForFunction(()=>window.ready&&document.querySelector('[role=menu]'));await page.waitForTimeout(150);await page.evaluate(()=>new Promise(resolve=>{let previous='',stable=0;const settle=()=>{const bounds=JSON.stringify([...document.querySelectorAll('[role=menu]')].map(el=>el.getBoundingClientRect().toJSON()));stable=bounds===previous?stable+1:0;previous=bounds;if(stable>=3)resolve();else requestAnimationFrame(settle)};requestAnimationFrame(settle)}));return page};
   for(const query of ['', 'align=center','width','height','touch','drawer','drawer&touch', 'popup&style=popup', 'popup&style=drawer', 'popup&style=floating', 'context']){
    const a=await open(query+'&base'),b=await open(query);
    await a.mouse.move(900,850);await b.mouse.move(900,850);
    const sa=await a.screenshot(),sb=await b.screenshot();
    if(!sa.equals(sb)){await a.screenshot({path:'/tmp/menu-base-'+name+'.png'});await b.screenshot({path:'/tmp/menu-mun-'+name+'.png'});console.log('row bounds',await a.locator('._popup > *').evaluateAll(els=>els.map(el=>[el.textContent,el.getBoundingClientRect().toJSON()])),await b.locator('._popup > *').evaluateAll(els=>els.map(el=>[el.textContent,el.getBoundingClientRect().toJSON()])));}
    assert.ok(sa.equals(sb),name+' foreground pixels '+query);await a.close();await b.close();
   }
   const page=await open();
   const item=text=>page.getByRole('menuitem',{name:text,exact:true});
   await page.getByRole('menuitemcheckbox',{name:'Switch',exact:true}).click();
   assert.equal(await page.evaluate(()=>fixture.toggle.value),true);
   await page.getByTestId('switch-toggle').nth(0).click();
   assert.equal(await page.evaluate(()=>fixture.toggle.value),false);
   assert.deepEqual(await page.evaluate(()=>events),[]);
   await page.evaluate(()=>fixture.label.value='Changed');await page.waitForFunction(()=>document.body.textContent.includes('Changed'));
   await page.evaluate(()=>fixture.resolvePending({text:'Resolved',action:()=>events.push('resolved')}));await item('Resolved').waitFor();
   await page.evaluate(()=>fixture.items.value[1].active=false);
   await page.locator('[role=menu] > ._popup').focus();await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'ActionChanged');
   await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Resolved');
   await item('Children').hover();await page.getByRole('menuitem',{name:'Child action',exact:true}).waitFor();
   await page.getByRole('menuitem',{name:'User',exact:true}).waitFor();
   assert.equal(await page.locator('[role=menu] > ._popup > div[role=menuitem]').last().textContent(),'Changed','parent updates preserve custom Vue leaf DOM');
   const child=page.locator('[role=menu]').nth(1);const rect=await child.boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=960);
   await page.getByRole('menuitem',{name:'Grandchildren',exact:true}).hover();await page.getByRole('menuitem',{name:'Grandchild',exact:true}).waitFor();
   await page.getByRole('menuitem',{name:'Grandchild',exact:true}).click();assert.deepEqual(await page.evaluate(()=>events),['grandchild',['close',true]]);
   await page.close();
   const clickPage=await open('animated');
   const parentRow=clickPage.getByRole('menuitem',{name:'Children',exact:true});
   await parentRow.dispatchEvent('click');
   await clickPage.getByRole('menuitem',{name:'Child action',exact:true}).waitFor();
   await clickPage.evaluate(()=>window.firstChild=document.querySelectorAll('[role=menu]')[1]);
   await parentRow.dispatchEvent('click');
   await clickPage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await clickPage.evaluate(()=>window.firstChild===document.querySelectorAll('[role=menu]')[1]),true,'repeated activation preserves the child and its spring');
   await clickPage.close();
   const radioPage=await open();await radioPage.getByRole('menuitem',{name:'Radio',exact:true}).hover();await radioPage.getByRole('menuitemradio',{name:'B',exact:true}).click();assert.equal(await radioPage.evaluate(()=>fixture.radio.value),'b');assert.deepEqual(await radioPage.evaluate(()=>events),[]);await radioPage.close();
   const stale=await open();await stale.getByRole('menuitem',{name:'Slow children',exact:true}).hover();await stale.evaluate(()=>fixture.replace());await stale.evaluate(()=>fixture.slow());await stale.waitForTimeout(150);assert.equal(await stale.getByRole('menu').count(),1);await stale.close();
   const drawer=await open('drawer&touch');await drawer.getByRole('menuitem',{name:'Children',exact:true}).click();await drawer.waitForFunction(()=>window.drawers.length===1);await drawer.evaluate(()=>drawerDone());await drawer.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='close'));assert.deepEqual(await drawer.evaluate(()=>events),['hide',['close',false]]);await drawer.close();
   const animated=await open('animated');await animated.waitForTimeout(600);assert.equal(await animated.locator('._popup').evaluate(el=>getComputedStyle(el).opacity),'1');await animated.keyboard.press('Escape');await animated.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='close'));await animated.close();
   const focusPage=await open();await focusPage.locator('#outside').focus();await focusPage.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitem');assert.equal(await focusPage.evaluate(()=>document.activeElement.textContent),'ActionCaption');await focusPage.getByRole('menuitem',{name:'Active',exact:true}).click();assert.deepEqual(await focusPage.evaluate(()=>events),[['close',false]]);await focusPage.close();
   const linkPage=await open();await linkPage.getByRole('menuitem',{name:'Internal',exact:true}).click({modifiers:['Shift']});assert.deepEqual(await linkPage.evaluate(()=>windows),['/internal']);await linkPage.close();
   const contextPage=await open('context&animated');const bounds=await contextPage.getByRole('menu').boundingBox();assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=945&&bounds.y+bounds.height<=885,JSON.stringify(bounds));await contextPage.locator('#outside').click();await contextPage.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='closed'));assert.equal(await contextPage.getByRole('menu').count(),0);await contextPage.close();
   const popupPage=await open('popup&animated');await popupPage.getByText('Action',{exact:true}).click();await popupPage.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='closed'));assert.deepEqual(await popupPage.evaluate(()=>events),['action','closing',['closed']]);assert.equal(await popupPage.locator('#outside').evaluate(el=>el.inert),false);assert.equal(await popupPage.evaluate(()=>document.activeElement.id),'outside');await popupPage.close();
   for(const style of ['popup','drawer','floating']) {
    const overlay=await open('popup&animated&style='+style,{viewport:{width:390,height:844}});
    await overlay.waitForTimeout(450);
    const box=await overlay.getByRole('menu').boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=390.1&&box.y+box.height<=844.1,style+' mobile bounds '+JSON.stringify(box));
    const origin=await overlay.locator('._popup').evaluate(el=>getComputedStyle(el).transformOrigin);
    if(style==='drawer')assert.ok(Math.abs(parseFloat(origin.split(' ')[1])-box.height)<0.01);
    if(style!=='drawer') {
     // The child may cover this row immediately; move once instead of retrying
     // locator.hover against the newly opened overlapping child.
     const parentBox=await overlay.getByRole('menuitem',{name:'Children',exact:true}).boundingBox();
     await overlay.mouse.move(parentBox.x+parentBox.width/2,parentBox.y+parentBox.height/2);
     await overlay.getByRole('menuitem',{name:'Child action',exact:true}).waitFor();
     const childBox=await overlay.getByRole('menu').nth(1).boundingBox();
     assert.ok(childBox.x>=0&&childBox.x+childBox.width<=390.1,style+' child flips inside mobile viewport');
    }
    await overlay.locator('._popup').first().focus();await overlay.keyboard.press('Escape');
    await overlay.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='closed'));
    assert.equal(await overlay.evaluate(()=>document.activeElement.id),'outside',style+' restores focus');
    await overlay.close();
   }
   for(const touch of ['', '&touch']) {
    const mobile=await open('popup&animated&style=floating'+touch,{viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await mobile.getByRole('menuitem',{name:'Children',exact:true}).tap();
    await mobile.getByRole('menuitem',{name:'Child action',exact:true}).waitFor();
    await mobile.getByRole('menuitem',{name:'Grandchildren',exact:true}).tap();
    await mobile.getByRole('menuitem',{name:'Grandchild',exact:true}).tap({timeout:3000});
    await mobile.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='closed'));
    assert.deepEqual(await mobile.evaluate(()=>events),['grandchild','closing',['closed']]);
    await mobile.close();
   }
   const cleanupPage=await open('animated');await cleanupPage.getByRole('menuitem',{name:'Slow children',exact:true}).hover();await cleanupPage.evaluate(()=>fixture.unmount());await cleanupPage.evaluate(()=>fixture.slow());await cleanupPage.waitForTimeout(100);assert.equal(await cleanupPage.getByRole('menu').count(),0);assert.equal(await cleanupPage.evaluate(()=>menuListenerCount()),0,'unmount releases document menu handlers and rejects late children');await cleanupPage.close();
   const reduced=await open('animated',{reducedMotion:'reduce'});assert.equal(await reduced.locator('._popup').evaluate(el=>getComputedStyle(el).opacity),'1');assert.equal(await reduced.locator('._popup').evaluate(el=>getComputedStyle(el).transform),'none');await reduced.keyboard.press('Escape');assert.deepEqual(await reduced.evaluate(()=>events),[['close',false]]);await reduced.close();
   for(const presentation of ['', 'popup&style=popup', 'popup&style=drawer', 'popup&style=floating']) {
    const blurPage=await open('blur&animated&'+presentation);await blurPage.waitForTimeout(600);
    if(presentation.includes('style=floating')) {
     const backdrop=blurPage.locator('[data-pb-amount]').first();
     assert.match(await backdrop.locator('div').first().evaluate(el=>getComputedStyle(el).maskImage),/radial-gradient/,'floating backdrop fades radially');
     const center=await backdrop.evaluate(el=>({x:parseFloat(el.style.getPropertyValue('--pb-cx')),y:parseFloat(el.style.getPropertyValue('--pb-cy'))}));
     const panel=await blurPage.locator('._popup').boundingBox();
     assert.ok(Math.abs(center.x-(panel.x+panel.width/2))<3 && Math.abs(center.y-(panel.y+panel.height/2))<3,'floating blur follows the menu center');
    }
    const layer=blurPage.locator('[data-pb-amount] > div').first();
    assert.match(await layer.evaluate(el=>getComputedStyle(el).backdropFilter),/blur/);
    assert.equal(await layer.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement){const style=getComputedStyle(p);if(style.opacity!=='1'||style.maskImage!=='none')return false}return true}),true,'no blur-isolating ancestor');
    const box=await blurPage.getByRole('menu').boundingBox();
    const clip={x:Math.max(0,Math.floor(box.x)-25),y:Math.max(0,Math.floor(box.y)+30),width:20,height:100};
    const withBlur=await blurPage.screenshot({clip});
    await blurPage.addStyleTag({content:'[data-pb-amount]{display:none!important}'});
    const withoutBlur=await blurPage.screenshot({clip});
    if(backdropPixels)assert.equal(withBlur.equals(withoutBlur),false,name+' '+presentation+' native ProgressiveBlur visibly affects the page');await blurPage.close();
   }
   assert.deepEqual(errors,[],name+' runtime errors');console.log(name+': menu pixels, refs, switches, keyboard, nested children, radio, async guards, drawer spring, focus restoration, overlay positioning, reduced motion and ProgressiveBlur '+(backdropPixels?'pixels':'styles')+' passed');
  }finally{await browser.close()}
 }
}finally{await server.close()}
