/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// This fixture mounts the real popup, links, avatar and follow button. Only
// application services and the expensive MFM/error/indicator leaves are faked.
export const popupEntry = `
import { createApp, defineComponent, h, reactive, ref, shallowRef } from 'vue';
import Popup from '/src/components/MkUserPopup.vue';
import Loading from '/src/components/global/MkLoading.vue';
import Mfm from 'virtual:popup-mfm';
import { state } from 'virtual:popup-state';
const user = reactive({ id:'alice', username:'alice', host:null, name:'Alice', avatarUrl:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', avatarBlurhash:null, avatarDecorations:[], emojis:{}, isCat:false, bannerUrl:null, description:'Biography', isFollowed:true, isFollowing:false, hasPendingFollowRequestFromYou:false, isLocked:false, notesCount:5, followingCount:8, followersCount:9, followingVisibility:'followers', followersVisibility:'public' });
const showing=ref(true), mounted=ref(false), query=shallowRef(user);
const root=defineComponent({setup(){
  Object.assign(window,{ popupFixture: {
    open: () => { query.value=user; showing.value=true; mounted.value=true },
    query: () => { query.value='@alice'; showing.value=true; mounted.value=true },
    hide: () => { showing.value=false },
    remove: () => { mounted.value=false },
    update: value => Object.assign(user,value),
    resolve: value => state.pending.shift()?.resolve(value ?? {...user}),
    reject: () => state.pending.shift()?.reject(new Error('fetch failed')),
    notify: (kind,value) => state.listeners.forEach(connection => connection[kind]?.({...user,...value})),
    stats: () => ({calls:state.calls, paths:state.paths, menus:state.menus, cleaned:state.cleaned, connections:state.listeners.size, pending:state.pending.length}),
  }});
  return () => h('main', [h('button',{id:'source'},'source'), mounted.value ? h(Popup,{ showing:showing.value, q:query.value, source:document.querySelector('#source'), onClosed:()=>{mounted.value=false} }) : null]);
}});
const app=createApp(root); app.component('Mfm',Mfm); app.component('MkLoading',Loading); app.directive('user-preview',{}); app.mount('#app');
`;

export function popupMocks(root) {
 const state = `export const state=window.popupState={calls:[],paths:[],menus:[],cleaned:0,listeners:new Set(),pending:[]};`;
 const mocks = {
  'virtual:popup-state': state,
  'virtual:popup-mfm': `import {h} from 'vue'; import {state} from 'virtual:popup-state'; export default {props:['text'],render(){return h('span',{class:'test-mfm'},this.text==='Biography' ? [h('a',{href:'/bio',onClick:e=>{e.preventDefault();state.paths.push('/bio')}},this.text)] : this.text)}}`,
  '/src/components/global/MkMfm.js': `export {default} from 'virtual:popup-mfm'`,
  '/src/components/global/MkError.vue': `import {h} from 'vue'; export default {emits:['retry'],render(){return h('button',{class:'test-retry',onClick:()=>this.$emit('retry')},'Retry')}}`,
  '/src/components/MkUserOnlineIndicator.vue': `import {h} from 'vue'; export default {render(){return h('span',{class:'test-indicator'})}}`,
  '/src/components/MkImgWithBlurhash.vue': `import {h} from 'vue'; export default {render(){return h('span')}}`,
  '/src/os.js': `import {state} from 'virtual:popup-state'; export const claimZIndex=()=>100; export const popupMenu=(menu,anchor)=>{state.menus.push({menu,anchor:anchor?.className});return Promise.resolve()}; export const confirm=async()=>({canceled:false}); export const contextMenu=()=>{}; export const pageWindow=()=>{};`,
  '/src/utility/misskey-api.js': `import {state} from 'virtual:popup-state'; export function misskeyApi(name,payload){state.calls.push(name); if(name==='users/show')return new Promise((resolve,reject)=>state.pending.push({resolve,reject})); return Promise.resolve({})}`,
  '/src/utility/get-user-menu.js': `import {state} from 'virtual:popup-state'; export const getUserMenu=user=>({menu:[{text:user.name}],cleanup:()=>state.cleaned++});`,
  '/src/utility/media-proxy.js': `export const getStaticImageUrl=url=>url;`,
  '/src/utility/achievements.js': `export const claimAchievement=()=>{};`,
  '/src/utility/please-login.js': `export const pleaseLogin=async()=>true;`,
  '/src/utility/haptic.js': `export const haptic=()=>{};`,
  '/src/utility/copy-to-clipboard.js': `export const copyToClipboard=()=>{};`,
  '/src/stream.js': `import {state} from 'virtual:popup-state'; export const useStream=()=>({useChannel(){const c={on(name,fn){c[name]=fn},dispose(){state.listeners.delete(c)}};state.listeners.add(c);return c}});`,
  '/src/i.js': `export const $i={id:'me',followingCount:0};`,
  '/src/preferences.js': `export const prefer=window.popupPreferences={s:{animation:false,disableShowingAnimatedImages:false,squareAvatars:false,showAvatarDecorations:false,enableHighQualityImagePlaceholders:false,dataSaver:{avatar:false},alwaysConfirmFollow:false,defaultFollowWithReplies:false}};`,
  '/src/i18n.js': `export const i18n={ts:{loading:'Loading',followsYou:'Follows you',more:'More',noAccountDescription:'No biography',notes:'Notes',following:'Following',followers:'Followers',follow:'Follow',youFollowing:'Following',followRequest:'Request',processing:'Processing',followRequestPending:'Pending'},tsx:{unfollowConfirm:()=>'',cancelFollowRequestConfirm:()=>'',followConfirm:()=>''}};`,
  '/src/router.js': `import {ref} from 'vue';import {state} from 'virtual:popup-state'; const router={pushByPath:path=>state.paths.push(path),resolve:()=>null,currentRoute:ref({})};export const useRouter=()=>router;`,
  '/frontend-shared/js/config.js': `export const url='https://example.test',host='example.test',lang='en-US';`,
 };
 return {
  name:'popup-fixture-mocks', enforce:'pre',
  resolveId(id, importer) {
   let key = id;
   if (key.startsWith(root)) key=key.slice(root.length);
   else if (key.startsWith('@/')) key='/src/'+key.slice(2);
   else if (key.startsWith('@@/')) key='/frontend-shared/'+key.slice(3);
   else if (key === './config.js' && importer?.includes('/frontend-shared/js/')) key='/frontend-shared/js/config.js';
   else if (key === '../MkImgWithBlurhash.vue' && importer?.includes('/MkAvatar.vue')) key='/src/components/MkImgWithBlurhash.vue';
   if (key in mocks) return '\0popup-mock:'+key;
  },
  load(id) { if (id.startsWith('\0popup-mock:')) return mocks[id.slice('\0popup-mock:'.length)]; },
 };
}
