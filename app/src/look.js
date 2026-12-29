import {S,store} from './state.js';
import {call} from './data.js';

export const prefs=()=>S.prf.find(p=>p.id===S.me)||{look:store.get('rr-look')||''};
// Kept on this device, and with the person once they have made or joined something.
export async function savePrefs({look}){if(S.me)await call('save_look',{look});store.set('rr-look',look);applyLook()}
export function applyLook(){
  const root=document.documentElement,{look}=prefs();store.set('rr-look',look);
  if(look)root.dataset.look=look;else delete root.dataset.look;
  root.dataset.tone=getComputedStyle(document.body).backgroundColor.startsWith('rgb(35')?'dark':'light';
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>applyLook());
new MutationObserver(()=>applyLook()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
