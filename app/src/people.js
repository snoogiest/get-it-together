import {$,esc} from './dom.js';
import {S,store} from './state.js';

// ACCOUNTS. One per person: a name and a picture, used everywhere they appear. The id comes from whoever is signed in,
// so real email sign-in can replace that later without touching the rest.
export const acct=mid=>S.acc.find(a=>a.id===mid);
export const myName=()=>acct(S.me)?.name||store.get('rr-name')||'';
export const picUrl=id=>/^[\w-]{8,64}$/.test(id||'')?'/_blob/'+id:'';
export const img=id=>picUrl(id)?`<img src="${picUrl(id)}" alt="">`:'';
export const first=n=>esc([...String(n||'')][0]?.toUpperCase()||'');
export const face=(p,n)=>`<span class="face"><span class="pfp" aria-hidden="true">${first(n)}${img(acct(p?.mid)?.pic)}</span>${p?.pos&&p.pos!=='-'?`<b title="Leaderboard position">${p.pos}</b>`:''}</span>`;
export const plain=(mid,n)=>`<span class="face"><span class="pfp" aria-hidden="true">${first(n)}${img(acct(mid)?.pic)}</span></span>`;
export const cpic=c=>`<span class="cpic" aria-hidden="true">${first(c.title)}${img(c.pic)}</span>`;
// A picture that no longer loads falls back to the initial behind it.
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true);
let coinWas='';
export function coin(){
  const a=acct(S.me),k=a?a.name+'|'+(a.pic||''):'';if(k===coinWas&&$('#coin .disc').innerHTML)return;coinWas=k;
  $('#coin').classList.toggle('has',!!a);$('#coin').setAttribute('aria-label',a?'Account: '+a.name:'Account');
  $('#coin .disc').innerHTML=a?first(a.name)+img(a.pic):'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.6"/><path d="M2.8 22c.6-5 4.3-8 9.2-8s8.6 3 9.2 8z"/></svg>';
}
// LOOK. Each person's own setting: light, dark, or whatever the device uses.
