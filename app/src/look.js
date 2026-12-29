import {S,store} from './state.js';
import {db} from './data.js';

export const prefs=()=>S.prf.find(p=>p.id===S.me)||{};
export async function savePrefs(patch){const{id,...p}=prefs();await db.doc('prefs/'+S.me).set({...p,...patch});applyLook()}
export function applyLook(){
  const p=prefs(),root=document.documentElement,look=S.ready.prf?p.look||'':store.get('rr-look')||'';
  if(S.ready.prf)store.set('rr-look',look);
  if(look)root.dataset.look=look;else delete root.dataset.look;
  root.dataset.tone=getComputedStyle(document.body).backgroundColor.startsWith('rgb(35')?'dark':'light';
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>applyLook());
new MutationObserver(()=>applyLook()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
