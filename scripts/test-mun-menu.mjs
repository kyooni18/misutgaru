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
const originals = Object.fromEntries(['MkMenu', 'MkMenu.child'].map(name => [path.join(frontend, `src/components/${name}.__base.vue`), execFileSync('git', ['show', `${base}:packages/frontend/src/components/${name}.vue`], { cwd: root, encoding: 'utf8' }).replace("'./MkMenu.vue'", "'./MkMenu.__base.vue'").replace("'./MkMenu.child.vue'", "'./MkMenu.child.__base.vue'")]));
const stubs = {
 '@/os.js': `export const popupMenu=async(items,anchor)=>{window.drawers.push(items.length);await new Promise(resolve=>window.drawerDone=resolve)}; export const pageWindow=to=>window.windows.push(to);export const contextMenu=items=>window.linkMenu=items;export const claimZIndex=()=>100;`,
 '@/i18n.js': `export const i18n={ts:{itsOn:'On',itsOff:'Off',openInWindow:'Window',showInPage:'Page',openInNewTab:'Tab',copyLink:'Copy'}};`,
 '@/preferences.js': `export const prefer={s:{animation:new URLSearchParams(location.search).has('animated')}};`,
 '@/utility/touch.js': `export const isTouchUsing=new URLSearchParams(location.search).has('touch');`,
 '@/router.js': `export const useRouter=()=>({pushByPath:(...args)=>window.routes.push(args)});`,
 '@/utility/copy-to-clipboard.js': `export const copyToClipboard=text=>{window.copied=text};`,
 '@@/js/config.js': `export const url='https://example.invalid';`,
 '@/directives/tooltip.js': `export const attachTooltip=(element,text)=>{element.title=text;return ()=>{element.removeAttribute('title')}};export default {};`,
};
const entry = `
import {createApp,h,ref,computed,defineComponent,nextTick} from 'vue';
import Menu from '/src/components/MkMenu.vue';import Baseline from '/src/components/MkMenu.__base.vue';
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
const items=ref(normal);const shown=ref(true);const C=q.has('base')?Baseline:Menu;
const props={align:q.get('align')??undefined,width:q.has('width')?260:undefined,maxHeight:q.has('height')?180:undefined,asDrawer:q.has('drawer'),debugShowPredictionCone:q.has('cone')};
const app=createApp({render:()=>shown.value?h(C,{...props,items:items.value,onClose:a=>events.push(['close',a]),onHide:()=>events.push('hide')}):null});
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
const html = `<style>
:root{--MI-popup: #fff;--MI_THEME-fg:#222;--MI_THEME-fgHighlighted:#000;--MI_THEME-fgOnAccent:#fff;--MI_THEME-indicator:#e33;--MI_THEME-divider:#bbb;--MI-hairline:#ccc;--MI_THEME-panel:#fff;--MI_THEME-focus:#36f;--MI_THEME-error:#d22;--MI_THEME-accent:#36c;--MI_THEME-accentedBg:#e0eaff;--MI_THEME-switchOffBg:#ccc;--MI_THEME-switchOffFg:#fff;--MI_THEME-switchOnBg:#36c;--MI_THEME-switchOnFg:#fff;--MI-margin:16px;--MI-dur:0s;--MI-durFast:0s;--MI-easeOut:linear;}
body{margin:0;background:#eee;font:14px/1.5 sans-serif}#app{position:absolute;top:30px;left:30px;width:max-content}body.drawer #app{left:0;right:0;top:auto;bottom:0;width:auto}
._button{appearance:none;padding:0;margin:0;background:none;border:0;border-radius:0;color:inherit;font:inherit;cursor:pointer;display:inline-block;text-align:initial;text-decoration:none;box-sizing:border-box}
._popup{background:#fff;border-radius:12px}._shadow{box-shadow:0 4px 32px #0003}._indicatorCircle{display:inline-block;width:6px;height:6px;border-radius:100%;background:currentColor}.ti-fw{display:inline-block;width:1.28571429em;text-align:center}
[data-progressive-blur],[data-pb-amount]{display:none!important}*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}</style><div id="app"></div><button id="outside" style="position:absolute;bottom:0;right:0">Outside</button><script>if(new URLSearchParams(location.search).has('drawer'))document.body.className='drawer';</script><script type="module" src="/__menu_entry.js"></script>`;
const server = await createServer({configFile:false,root:frontend,logLevel:'error',plugins:[{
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
},vue(),munPlugin({include:/\.mun$/})],resolve:{alias:{vue:path.join(frontend,'node_modules/vue/dist/vue.esm-bundler.js')}},server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();
const origin=`http://127.0.0.1:${server.httpServer.address().port}`;
if(process.env.MENU_FIXTURE_ONLY){console.log(origin+'/__menu?');await new Promise(()=>{});}
try {
 for(const name of (process.env.MENU_BROWSER??'chromium,webkit').split(',')){
  const browser=await browsers[name].launch({headless:true});
  try{
   const errors=[];
   const open=async(query='')=>{const page=await browser.newPage({viewport:{width:960,height:900}});page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/__menu?'+query);await page.waitForFunction(()=>window.ready&&document.querySelector('[role=menu]'));await page.waitForTimeout(150);return page};
   for(const query of ['', 'align=center','width','height','touch','drawer','drawer&touch']){
    const a=await open(query+'&base'),b=await open(query);
    await a.mouse.move(900,850);await b.mouse.move(900,850);
    const sa=await a.screenshot(),sb=await b.screenshot();
    if(!sa.equals(sb)){await a.screenshot({path:'/tmp/menu-base-'+name+'.png'});await b.screenshot({path:'/tmp/menu-mun-'+name+'.png'});console.log('base',await a.locator('[role=menu]').evaluate(el=>({html:el.outerHTML,rect:el.getBoundingClientRect().toJSON()})));console.log('native',await b.locator('[role=menu]').evaluate(el=>({html:el.outerHTML,rect:el.getBoundingClientRect().toJSON()})));}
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
   const child=page.locator('[role=menu]').nth(1);const rect=await child.boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=960);
   await page.getByRole('menuitem',{name:'Grandchildren',exact:true}).hover();await page.getByRole('menuitem',{name:'Grandchild',exact:true}).waitFor();
   await page.getByRole('menuitem',{name:'Grandchild',exact:true}).click();assert.deepEqual(await page.evaluate(()=>events),['grandchild',['close',true]]);
   await page.close();
   const radioPage=await open();await radioPage.getByRole('menuitem',{name:'Radio',exact:true}).hover();await radioPage.getByRole('menuitemradio',{name:'B',exact:true}).click();assert.equal(await radioPage.evaluate(()=>fixture.radio.value),'b');assert.deepEqual(await radioPage.evaluate(()=>events),[]);await radioPage.close();
   const stale=await open();await stale.getByRole('menuitem',{name:'Slow children',exact:true}).hover();await stale.evaluate(()=>fixture.replace());await stale.evaluate(()=>fixture.slow());await stale.waitForTimeout(150);assert.equal(await stale.getByRole('menu').count(),1);await stale.close();
   const drawer=await open('drawer&touch');await drawer.getByRole('menuitem',{name:'Children',exact:true}).click();await drawer.waitForFunction(()=>window.drawers.length===1);await drawer.evaluate(()=>drawerDone());await drawer.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='close'));assert.deepEqual(await drawer.evaluate(()=>events),['hide',['close',false]]);await drawer.close();
   const animated=await open('animated');await animated.waitForTimeout(600);assert.equal(await animated.locator('._popup').evaluate(el=>getComputedStyle(el).opacity),'1');await animated.keyboard.press('Escape');await animated.waitForFunction(()=>events.some(e=>Array.isArray(e)&&e[0]==='close'));await animated.close();
   assert.deepEqual(errors,[],name+' runtime errors');console.log(name+': menu pixels, refs, switches, keyboard, nested children, radio, async guards, drawer and spring passed');
  }finally{await browser.close()}
 }
}finally{await server.close()}
