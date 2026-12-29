// Chat messages, used in Chat and in trials.
import {esc} from '../dom.js';
import {S} from '../state.js';
import {board} from '../rules.js';
import {face,picUrl} from '../people.js';

const clock=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
export function messages(c,list){
  const b=Object.fromEntries(board(c).map(m=>[m.mid,m]));
  return`<ul class="msgs">${list.sort((x,y)=>x.at-y.at).slice(-300).map(m=>{const p=b[m.mid],n=p?.name||m.name||'Former member',side=m.side==='object'||m.side==='allow'?m.side:'';
    return`<li class="${!p||p.left?'gone':''} ${m.mid===S.me?'own':''}">${face(p,n)}<div class="${side?'side '+side:'bub'}"><p class="small"><b>${esc(n)}${m.mid===S.me?' (you)':''}</b>${p?.left?(p.deleted?' (account deleted)':p.out?' (removed)':' (left)'):''}${side?` <b>${side==='object'?'Object':'Allow'}</b>`:''} ${esc(clock(m.at))}</p><p class="txtm">${esc(m.text)}</p>${!side&&m.mid===S.me?`<button class="txt small" data-act="del-msg" data-id="${esc(m.id)}">Delete</button>`:''}</div></li>`}).join('')}</ul>`;
}
export const photo=e=>picUrl(e.photo)?`<a href="${esc(picUrl(e.photo))}" target="_blank" rel="noopener"><img src="${esc(picUrl(e.photo))}" alt="Proof photo" loading="lazy" style="max-width:140px;max-height:140px;margin-top:8px;display:block"></a>`:'';
