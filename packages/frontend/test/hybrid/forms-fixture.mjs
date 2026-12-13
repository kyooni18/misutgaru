/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Real MkInput, MkTextarea, MkDialog and MkModal over stubbed services, for the
// form label, unsaved-value and overlay focus scenarios.
export const formsEntry = `
import {createApp,h,ref,shallowRef} from 'vue';
import MkInput from '/src/components/MkInput.vue';
import MkTextarea from '/src/components/MkTextarea.vue';
import MkDialog from '/src/components/MkDialog.vue';
import {hotkeyDirective as hotkey} from '/src/directives/hotkey.ts';
const name=ref('Alice'), bio=ref(''), dialog=shallowRef(null), results=[];
window.forms={name,results,open:props=>{dialog.value=props}};
const stub=tag=>({props:['text','type'],render(){return h(tag,this.text??'')}});
const app=createApp({render:()=>h('main',[
 h(MkInput,{modelValue:name.value,manualSave:true,'onUpdate:modelValue':v=>{name.value=v}},{label:()=>'Display name',caption:()=>'Shown on your profile'}),
 h(MkTextarea,{modelValue:bio.value,'onUpdate:modelValue':v=>{bio.value=v}},{label:()=>'Bio'}),
 h('button',{id:'opener',onClick:()=>{dialog.value={type:'warning',text:'Delete this?',showCancelButton:true}}},'Delete'),
 h('button',{id:'asker',onClick:()=>{dialog.value={title:'Rename',input:{default:'old'}}}},'Rename'),
 dialog.value?h(MkDialog,{...dialog.value,onDone:r=>results.push(r),onClosed:()=>{dialog.value=null}}):null,
])});
app.component('Mfm',stub('span')); app.component('MkSystemIcon',stub('i')); app.component('MkLoading',stub('i')); app.directive('hotkey',hotkey);
app.mount('#app');
`;

export function formsMocks(root) {
 const mocks = {
  '/src/os.js': `export const claimZIndex=()=>100; export const confirm=async()=>({canceled:false}); export const popup=()=>({dispose(){}});`,
  '/src/preferences.js': `export const prefer={s:{animation:false,useProgressiveBlurForModal:false,menuStyle:'auto'}};`,
  '/src/utility/device-kind.js': `export const deviceKind='desktop';`,
  '/src/components/global/MkA.vue': `import {h} from 'vue'; export default {props:['to'],render(){return h('a',{href:this.to},this.$slots.default?.())}}`,
  '/src/i18n.js': `export const i18n={ts:{ok:'OK',cancel:'Cancel',gotIt:'Got it',save:'Save',preview:'Preview',_compose:{unsavedHint:'Not saved yet. Esc reverts.'}},tsx:{_dialog:{charactersExceeded:()=>'',charactersBelow:()=>''}}};`,
 };
 return {
  name: 'forms-fixture-mocks', enforce: 'pre',
  resolveId(id) {
   let key = id;
   if (key === '/forms-fixture.js') return '\0forms-fixture-entry';
   if (key.startsWith(root)) key = key.slice(root.length);
   else if (key.startsWith('@/')) key = '/src/' + key.slice(2);
   if (key in mocks) return '\0forms-mock:' + key;
  },
  load(id) {
   if (id === '\0forms-fixture-entry') return formsEntry;
   if (id.startsWith('\0forms-mock:')) return mocks[id.slice('\0forms-mock:'.length)];
  },
  configureServer(server) { server.middlewares.use((req, res, next) => {
   if (req.url !== '/forms') return next();
   res.setHeader('content-type', 'text/html');
   res.end('<div id="app"></div><script type="module" src="/@vite/client"></script><script type="module" src="/forms-fixture.js"></script>');
  }); },
 };
}
