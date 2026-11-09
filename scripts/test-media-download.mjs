/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
// One browser regression fixture: real note menu, Vue modal, Mün compiler,
// native controls and browser downloads; only app services/data are fixtures.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = path.join(root, 'packages/frontend');
const require = createRequire(path.join(frontend, 'package.json'));
const { createServer } = await import(require.resolve('vite'));
const { default: vue } = await import(require.resolve('@vitejs/plugin-vue'));
const { munPlugin } = await import(path.join(frontend, 'node_modules/@mun-ui/vite/dist/index.js'));
const { chromium, webkit, expect } = require('@playwright/test');
const stubs = {
 '@/os.js': `let z=100;export const claimZIndex=()=>++z;export const popupAsyncWithDialog=async(component,props,events)=>{window.showDialog(await component,props,events);return{dispose:()=>window.hideDialog()}};export const popupMenu=async()=>{};export const contextMenu=()=>{};export const pageWindow=()=>{};export const confirm=async()=>({canceled:false});`,
 '@/i18n.js': `const media={title:'Download media',description:'Choose which files to download. Originals download separately. Your browser may ask you to allow multiple downloads.',selectAll:'Select all',clearSelection:'Clear selection',downloading:'Fetching files…',sent:'Sent to browser',failed:'Could not fetch this file. Retry or open the original to save it.',openOriginal:'Open original',stopAndClose:'Stop and close',empty:'No files to download.'};export const i18n={ts:new Proxy({_mediaDownload:media,close:'Close',sensitive:'Sensitive',retry:'Retry',somethingHappened:'Something went wrong',itsOn:'On',itsOff:'Off'},{get:(o,k)=>o[k]??k}),tsx:{_mediaDownload:{selectedCount:({count})=>count+' selected',downloadSelected:({count})=>'Download '+count+' files',results:({sent,failed})=>sent+' sent to browser · '+failed+' failed. Check your browser downloads.'}}};`,
 '@/preferences.js': `import{ref}from'vue';export const prefer={s:{animation:true,menuStyle:'popup',useProgressiveBlurForModal:false,disableShowingAnimatedImages:true,confirmWhenRevealingSensitiveMedia:false},r:{nsfw:ref('respect'),dataSaver:ref({media:false})}};`,
 '@/utility/touch.js': `export const isTouchUsing=false;`,
 '@/utility/media-proxy.js': `export const getStaticImageUrl=url=>url;`,
 '@/i.js': `export let $i=null;export const login=value=>$i=value?{id:'me',policies:{canUseTranslator:false}}:null;`,
 '@/instance.js': `export const instance={};`,
 '@/utility/achievements.js': `export const claimAchievement=()=>{};`,
 '@/utility/misskey-api.js': `export const misskeyApi=async()=>({isFavorited:false,isMutedThread:false});`,
 '@/utility/copy-to-clipboard.js': `export const copyToClipboard=()=>{};`,
 '@/store.js': `export const store={};`,
 '@/local-storage.js': `export const miLocalStorage={getItem:()=>null};`,
 '@/utility/get-user-menu.js': `export const getUserMenu=()=>({menu:[],cleanup:()=>{}});`,
 '@/cache.js': `export const clipsCache={};export const favoritedChannelsCache={};`,
 '@/utility/navigator.js': `export const isSupportShare=()=>false;`,
 '@/utility/get-embed-code.js': `export const genEmbedCode=()=>{};`,
 '@/plugin.js': `export const getPluginHandlers=()=>[];`,
 '@/events.js': `export const globalEvents={emit:()=>{}};`,
 '@/router.js': `export const useRouter=()=>({pushByPath:()=>{}});`,
 '@/directives/tooltip.js': `export const attachTooltip=()=>()=>{};`,
 '@@/js/config.js': `export const url='https://example.invalid';`,
};
const entry = `
import{createApp,h,ref,shallowRef}from'vue';
import Picker from '/src/components/MkMediaDownloadDialog.vue';
import Menu from '/src/components/MkPopupMenu.vue';
import{getNoteMenu}from'/src/utility/get-note-menu.ts';
import{hotkeyDirective}from'/src/directives/hotkey.ts';
import{login}from'@/i.js';
const files=[
 {id:'photo',name:'A very long original filename '+ 'photograph_'.repeat(12)+'.png',type:'image/png',thumbnailUrl:'/thumb.svg',url:'/media/photo',size:1200},
 {id:'video',name:'Sensitive video.mp4',type:'video/mp4',isSensitive:true,thumbnailUrl:'/sensitive.svg',url:'/media/video',size:2400},
 {id:'audio',name:'Recording.ogg',type:'audio/ogg',url:'/media/audio',size:800},
];
const q=new URLSearchParams(location.search);if(q.has('many'))for(let n=0;n<14;n++)files.push({...files[2],id:'extra'+n,name:'Recording '+n+'.ogg'});
const note={id:'note',text:'Fixture',cw:null,user:{id:'other',username:'fixture'},userId:'other',visibility:'public',url:'https://example.invalid/note',files};
const menu=shallowRef(null),dialog=shallowRef(null);let cleanup;
window.showDialog=(component,props,events)=>dialog.value={component,props,events};window.hideDialog=()=>dialog.value=null;
window.menuPresence=()=>{const has=note=>getNoteMenu({note,translation:ref(null),translating:ref(false)}).menu.some(item=>item.text==='Download media');
 const result=[];for(const signedIn of[false,true]){login(signedIn);result.push(has(note),has({...note,files:[]}),has({...note,text:null,files:[],renoteId:'note',renote:note}),has({...note,renote:note,renoteId:'note',files:[]}))}login(false);return result};
function open(){const result=getNoteMenu({note,translation:ref(null),translating:ref(false),returnFocusTo:document.querySelector('#open')});cleanup=result.cleanup;menu.value=result.menu}
const app=createApp({render:()=>h('main',{},[
 h('button',{id:'open',onClick:open},'Note menu'),
 menu.value?h(Menu,{items:menu.value,anchorElement:document.querySelector('#open'),onClosed:()=>{menu.value=null;document.querySelector('#open').focus();cleanup()}}):null,
 dialog.value?h(dialog.value.component,{...dialog.value.props,onClosed:()=>dialog.value?.events.closed()}):null,
])});app.directive('hotkey',hotkeyDirective);app.directive('tooltip',{});app.mount('#app');
window.ready=true;
`;
const html = `<meta name="viewport" content="width=device-width,initial-scale=1"><style>
:root{--MI_THEME-fg:#222;--MI_THEME-fgHighlighted:#111;--MI_THEME-popup:#fff;--MI_THEME-panel:#fff;--MI-popup:#fff;--MI_THEME-bg:#f0f2f5;--MI_THEME-accent:#2452b8;--MI_THEME-fgOnAccent:white;--MI_THEME-divider:#ddd;--MI_THEME-buttonBg:#eceef3;--MI_THEME-buttonHoverBg:#e0e5ee;--MI_THEME-focus:#2452b8;--MI_THEME-link:#2452b8;--MI-margin:16px;--MI-radius:16px;--MI-easeOut:ease-out;--MI-motion-duration-surface-enter:0ms;--MI-dur:0ms;--MI-durFast:0ms;}
body{margin:0;background:#e4e7ed;font:14px/1.5 system-ui;color:#222}#open{margin:24px;min-height:44px}._button{appearance:none;padding:0;margin:0;background:none;border:0;border-radius:0;color:inherit;font:inherit;cursor:pointer;display:inline-block;text-align:initial;text-decoration:none;box-sizing:border-box}._modalBg{position:fixed;inset:0;background:#0005}._popup{background:#fff;border-radius:12px}._shadow{box-shadow:0 4px 32px #0003}.ti-fw{display:inline-block;width:1.3em}*{box-sizing:border-box}
</style><div id="app"></div><script type="module" src="/__media_entry.js"></script>`;
const server = await createServer({
 configFile: false, root: frontend, logLevel: 'error', define: { _DEV_: 'false' },
 plugins: [{ name: 'media-download-fixture', enforce: 'pre',
  configureServer(vite) { vite.middlewares.use((req, res, next) => {
   if (req.url.startsWith('/__media?')) { res.setHeader('Content-Type', 'text/html'); res.end(html); }
   else if (req.url === '/thumb.svg') { res.setHeader('Content-Type','image/svg+xml');res.end('<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><rect width="56" height="56" fill="#afc7a3"/></svg>'); }
   else next();
  }); },
  async resolveId(id, importer) {
   if (id === '/__media_entry.js') return '\0media-entry';
   if (id.endsWith('/achievements.js')) id='@/utility/achievements.js';
   if (Object.hasOwn(stubs,id)) return '\0stub:'+id;
   if (['MkRippleEffect','MkAvatar','MkUserName','MkButton'].some(name=>id.endsWith('/'+name+'.vue'))) return '\0empty-component';
   if (id.startsWith('@@/')) return this.resolve(path.join(root,'packages/frontend-shared',id.slice(3)).replace(/\.js$/,'.ts'),importer,{skipSelf:true});
   if (id.startsWith('@/')) return this.resolve(path.join(frontend,'src',id.slice(2)).replace(/\.js$/,'.ts'),importer,{skipSelf:true});
  },
  load(id) { if(id==='\0media-entry')return entry;if(id.startsWith('\0stub:'))return stubs[id.slice(6)];if(id==='\0empty-component')return 'export default {render:()=>null}'; },
 }, vue(), munPlugin({ include: /\.mun$/ })],
 resolve: { dedupe: ['vue','@mun-ui/core','@mun-ui/web'] },
 optimizeDeps: { entries: [] }, server: { host: '127.0.0.1', port: 0, hmr: false },
});
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const remote = createHttpServer((req,res) => {
 if(req.url==='/allowed')res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Content-Type','application/octet-stream');res.end('remote original bytes');
});
await new Promise(resolve=>remote.listen(0,'127.0.0.1',resolve));
const remoteOrigin=`http://127.0.0.1:${remote.address().port}`;
const screenshots = '/tmp/misutgaru-media-download';
await mkdir(screenshots,{recursive:true});
try {
 for (const [name, launcher] of Object.entries({chromium,webkit})) {
  const browser=await launcher.launch({headless:true});
  try {
   for (const width of [1280,393,320]) {
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:width===393,acceptDownloads:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const fetched=[],downloads=[];let fail=true,slow=false;
    page.on('download',download=>downloads.push(download));
    await page.route('**/media/*',async route=>{
     fetched.push(new URL(route.request().url()).pathname);
     if(slow)await new Promise(resolve=>setTimeout(resolve,1000));
     try { await route.fulfill({status:fail&&route.request().url().endsWith('/video')?503:200,contentType:'application/octet-stream',body:'original fixture bytes'}); } catch { /* expected for aborted requests */ }
    });
    await page.goto(origin+'/__media?'+(width===320?'many':''));
    await page.waitForFunction(()=>window.ready);
    assert.deepEqual(await page.evaluate(()=>window.menuPresence()),[true,false,true,false,true,false,true,false]);
    const open=async()=>{await page.locator('#open').click();await page.getByRole('menuitem',{name:'Download media',exact:true}).click();await page.getByRole('dialog',{name:'Download media'}).waitFor();};
    await open();
    const dialog=page.getByRole('dialog',{name:'Download media'});
    assert.equal(fetched.length,0,'opening the picker must never download originals');
    assert.equal(await page.locator('img[src="/sensitive.svg"]').count(),0);
    assert.equal(await dialog.locator('video,audio').count(),0);
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),'initial focus is inside the dialog');
    await page.screenshot({path:path.join(screenshots,`${name}-${width}.png`)});
    const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);
    assert.ok(bounds.y>=0&&bounds.y+bounds.height<=800+1,'dialog and footer fit vertically');
    assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),true,'no horizontal overflow');
    if(width===393){
     await page.evaluate(()=>document.body.style.fontSize='28px');
     assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),true,'200% text retains reflow');
     const primary=await dialog.getByRole('button',{name:/^Download/}).boundingBox();
     assert.ok(primary.y+primary.height<=800,'200% text keeps the action visible');
     await page.screenshot({path:path.join(screenshots,`${name}-393-text200.png`)});
     await page.evaluate(()=>document.body.style.fontSize='');
    }
    await page.getByRole('button',{name:'Clear selection',exact:true}).click();
    await expect(page.getByRole('button',{name:'Download 0 files',exact:true})).toBeDisabled();
    const checkboxes=dialog.getByRole('checkbox');
    await page.getByRole('button',{name:'Select all',exact:true}).click();
    assert.equal(await dialog.locator('input:checked').count(),await checkboxes.count());
    await page.getByRole('button',{name:'Clear selection',exact:true}).click();
    if(width===393)await checkboxes.nth(0).locator('..').tap();
    else {await checkboxes.nth(0).focus();await page.keyboard.press('Space');}
    await expect(checkboxes.nth(0)).toBeChecked();
    await checkboxes.nth(1).focus();await page.keyboard.press('Space');
    const focused=await checkboxes.nth(1).evaluate(el=>document.activeElement===el);
    assert.ok(focused,'selection updates retain checkbox focus');
    await page.getByRole('button',{name:'Download 2 files',exact:true}).click();
    await expect(dialog.getByRole('link',{name:'Open original'})).toBeVisible();
    await expect(dialog.getByRole('status')).toContainText('1 sent to browser · 1 failed');
    assert.deepEqual(fetched,['/media/photo','/media/video']);
    await expect.poll(()=>downloads.length).toBe(1);
    assert.ok(downloads[0].suggestedFilename().endsWith('.png'));
    assert.equal(await readFile(await downloads[0].path(),'utf8'),'original fixture bytes');
    fail=false;
    await page.getByRole('button',{name:'Download 1 files',exact:true}).click();
    await expect(dialog.getByRole('status')).toContainText('2 sent to browser · 0 failed');
    assert.deepEqual(fetched,['/media/photo','/media/video','/media/video'],'retry does not download prior successes');
    await expect.poll(()=>downloads.length).toBe(2);
    assert.equal(downloads[1].suggestedFilename(),'Sensitive video.mp4');
    await page.getByRole('button',{name:'Close',exact:true}).last().focus();
    await page.keyboard.press('Tab');
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),'Tab stays in dialog');
    await dialog.focus();await page.keyboard.press('Shift+Tab');
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),'reverse Tab stays in dialog');
    await checkboxes.nth(2).focus();await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#open')).toBeFocused();
    await open();
    slow=true;const before=fetched.length;
    await page.getByRole('button',{name:/^Download \d+ files$/}).click();
    await expect.poll(()=>fetched.length).toBe(before+1);
    await expect(dialog.getByRole('button',{name:/^Download \d+ files$/})).toBeDisabled();
    await expect(checkboxes.first()).toBeDisabled();
    await dialog.getByRole('button',{name:/^Download \d+ files$/}).evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
    await page.getByRole('button',{name:'Stop and close',exact:true}).last().click();
    await expect(dialog).toHaveCount(0);
    await page.waitForTimeout(1100);
    assert.equal(fetched.length,before+1,'closing aborts and prevents remaining transfers');
    assert.equal(downloads.length,2,'aborted fetch must not dispatch a download');
    await open();await page.mouse.click(1,1);
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#open')).toBeFocused();
    assert.equal(fetched.length,before+1,'outside dismissal must not start a download');
    // A real second HTTP origin, not a fetch mock: allow CORS, then deny it.
    await page.evaluate(async url=>{
     const {downloadMedia}=await import('/src/utility/download-media.ts');
     await downloadMedia({url,name:'Remote original.bin'},new AbortController().signal);
    },remoteOrigin+'/allowed');
    await expect.poll(()=>downloads.length).toBe(3);
    assert.equal(downloads[2].suggestedFilename(),'Remote original.bin');
    assert.equal(await readFile(await downloads[2].path(),'utf8'),'remote original bytes');
    const denied=await page.evaluate(async url=>{
     const {downloadMedia}=await import('/src/utility/download-media.ts');
     try{await downloadMedia({url,name:'Denied.bin'},new AbortController().signal);return false}catch{return true}
    },remoteOrigin+'/denied');
    assert.ok(denied,'cross-origin refusal is recoverable, not a navigation');
    assert.equal(downloads.length,3);
    assert.ok(page.url().startsWith(origin));
    // WebKit also surfaces its expected CORS diagnostic as a pageerror, even
    // though the rejected fetch above is caught. No other exception is allowed.
    assert.deepEqual(errors.filter(error=>!(error.includes(remoteOrigin.replace('http://','')+'/denied')&&error.includes('access control'))),[]);
    await page.close();
    console.log(`PASS ${name} ${width}px: menu visibility/renotes, native selection, downloads, partial retry, focus, abort, overflow`);
   }
  } finally { await browser.close(); }
 }
 console.log(`Screenshots: ${screenshots}`);
} finally { await server.close(); await new Promise(resolve=>remote.close(resolve)); }
