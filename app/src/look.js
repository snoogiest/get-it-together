// Each person's own look: light or dark, accent colour and background.
import {S,store} from './state.js';
import {call} from './data.js';

// The names are saved, so never reuse one for something else. The colours and designs are in styles/looks.css.
export const ACCENTS=[['','Wine'],['ember','Ember'],['gold','Gold'],['forest','Forest'],['ocean','Ocean'],['violet','Violet'],['steel','Steel']];
export const BACKS=[['','Tribal'],['peaks','Peaks'],['slashes','Slashes'],['glow','Glow'],['plain','Plain']];
const KEYS=['look','accent','back'];
export const prefs=()=>S.prf.find(p=>p.id===S.me)||Object.fromEntries(KEYS.map(k=>[k,store.get('rr-'+k)||'']));
// Kept on this device, and with the person once they have made or joined something.
export async function savePrefs(v){
  // The first time, everything chosen on this device goes along.
  const p={...prefs(),...v};if(!S.prf.length)v=p;wear(p);
  try{if(S.me){if('look'in v)await call('save_look',{look:p.look});if('accent'in v||'back'in v)await call('save_style',{accent:p.accent,back:p.back})}else for(const k of KEYS)store.set('rr-'+k,p[k])}
  finally{applyLook()}
}
function wear(p){
  const root=document.documentElement;
  for(const k of KEYS){store.set('rr-'+k,p[k]||'');if(p[k])root.dataset[k]=p[k];else delete root.dataset[k]}
  root.dataset.tone=getComputedStyle(document.body).backgroundColor.startsWith('rgb(35')?'dark':'light';
}
export const applyLook=()=>wear(prefs());
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>applyLook());
new MutationObserver(()=>applyLook()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
