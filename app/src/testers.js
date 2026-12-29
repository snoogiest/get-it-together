import {$,esc,homeEl} from './dom.js';
import {S,raw} from './state.js';
import {db} from './data.js';
import {render} from './render.js';
import {foot} from './forms/fields.js';
import {resetNew} from './forms/create.js';
import {close} from './forms/dialog.js';
import {depart,drop,dropChallenge} from './actions.js';
import {travel} from './camera.js';

// TEST PROFILES. The owner can act as made-up people, each with its own memberships, updates, votes and messages.
export const isDev=()=>!!S.real?.owner&&!S.local;
export function act(p){
  S.as=p;S.me=p?p.id:S.real.me;S.uid=p?p.id:S.real.uid;S.owner=p?false:S.real.owner;
  raw.set('rr-as',p?JSON.stringify({id:p.id,name:p.name}):'');devBar();
}
export function devBar(){$('#dev').hidden=!isDev();$('#devbtn').textContent=`Testing as: ${S.as?S.as.name:'Main account'} (switch)`}
export function become(p,fresh){
  act(p);resetNew();$('#msg').value='';$('#cerr').textContent='';close();$('#toast').hidden=true;
  if(fresh){document.body.classList.remove('hub');location.hash='';S.cur=null;S.trial=null;render();homeEl.scrollTop=0;travel('start')}else render();
}
export const testers=()=>S.tst.filter(t=>t.by===S.real?.me).sort((a,b)=>a.at-b.at);
export function devPanel(){
  const row=(id,n,on)=>`<li><p style="align-self:center">${esc(n)}${on?' (current)':''}</p><div class="row" style="flex-wrap:nowrap">${on?'':`<button type="button" data-act="as" data-id="${esc(id)}">Switch</button>`}${id?`<button type="button" class="txt small" data-act="del-as" data-id="${esc(id)}">Delete</button>`:''}</div></li>`;
  return`<h2 id="dt">Test profiles</h2><p class="small" style="margin-top:8px">Only you can see this. Switching keeps you on the same page.</p><ul class="list">${row('','Main account',!S.as)}${testers().map(t=>row(t.id,t.name,S.as?.id===t.id)).join('')}</ul>
  <label>New profile name (optional)<input id="f-pname" maxlength="30" placeholder="Test ${testers().length+1}"></label>${foot('Create and switch')}`;
}
export async function dropTester(id){
  const own=S.mem.filter(m=>m.mid===id);
  for(const m of own){const c=S.ch.find(x=>x.id===m.cid),alone=!S.mem.some(x=>x.cid===m.cid&&x.mid!==id);
    if(!c)await drop('members',[m]);else if(alone)await dropChallenge(c);else if(m.left)await db.doc('members/'+m.id).update({deleted:true});else await depart(c,m,true)}
  await db.doc('prefs/'+id).delete();await db.doc('testers/'+id).delete();if(S.as?.id===id)become(null);
}
