// Messages about what other people just did.
import {S} from './state.js';
import {fmt} from './dates.js';
import {say} from './toast.js';
import {feed,mine} from './rules.js';

export let seen=null,told=null;export function news(){
  const ids=new Set(S.ent.map(e=>e.id));
  if(seen)for(const e of S.ent)if(!seen.has(e.id)&&e.mid!==S.me){const c=S.ch.find(x=>x.id===e.cid);if(c&&mine(c)){const x=feed(c).find(y=>y.e?.id===e.id);if(x)say(`${x.name} added ${fmt(c,e.amount)} in ${c.title}. ${x.ev.join('. ')}`)}}
  seen=ids;
}
export function heard(){
  const ids=new Set(S.msg.map(m=>m.id));
  if(told)for(const m of S.msg)if(!told.has(m.id)&&m.mid!==S.me){
    const c=S.ch.find(x=>x.id===m.cid);if(!c||!mine(c))continue;
    if(m.eid){if(S.trial!==m.eid||S.cur!==c.id){const e=S.ent.find(x=>x.id===m.eid),first=S.msg.filter(x=>x.eid===m.eid).length===1;say(first?`${m.name} objected to ${e?.mid===S.me?'your update':'an update'} in ${c.title}.`:`${m.name} spoke in a trial in ${c.title}.`)}}
    else if(S.cur!==c.id||S.tab!=='chat'||S.trial)say(`${m.name}: ${m.text.slice(0,80)}`)}
  told=ids;
}
