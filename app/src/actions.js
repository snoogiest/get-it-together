// Changes to a challenge: joining, leaving, voting, posting and deleting.
import {S,rid,store} from './state.js';
import {db} from './data.js';
import {board,chat,entries,everyone,mine,trial} from './rules.js';
import {bad} from './forms/fields.js';

export async function joinAs(cid,name){
  const no=()=>{if(S.mem.some(m=>m.cid===cid&&m.mid===S.me&&m.left&&m.out==='banned'))bad("You can't join this challenge.")};no();
  store.set('rr-name',name);
  if(!S.uid){const same=S.mem.find(m=>m.cid===cid&&m.name.toLowerCase()===name.toLowerCase());if(same&&same.mid!==S.me){S.me=same.mid;store.set('rr-me',S.me);no();if(!same.left)return}}
  const old=S.mem.find(m=>m.cid===cid&&m.mid===S.me);
  await db.doc('members/'+cid+'_'+S.me).set({cid,mid:S.me,name,joined:old&&!old.left&&old.joined||Date.now()});
}
export async function depart(c,m,deleted,out){
  const pos=board(c).find(x=>x.mid===m.mid)?.pos||0;
  await db.doc('members/'+m.id).set({cid:c.id,mid:m.mid,name:m.name,joined:m.joined||0,left:Date.now(),leftPos:typeof pos==='number'?pos:0,deleted:!!deleted,out:out||''});
}
export const vote=async(c,eid,mid,side,final)=>{if(trial(c,eid)?.done)bad('This trial is closed.');await db.doc('votes/'+eid+'_'+mid).set({cid:c.id,eid,mid,side,final,at:Date.now()})};
export const post=(c,text,eid,side)=>db.doc('messages/'+rid()).set({cid:c.id,eid:eid||'',mid:S.me,name:mine(c)?.name||'',side:side||'',text,at:Date.now()});
export async function dropEntries(l){for(const e of l){await drop('messages',S.msg.filter(m=>m.eid===e.id));await drop('votes',S.vot.filter(v=>v.eid===e.id));await drop('trials',S.tri.filter(t=>t.id===e.id));await drop('entries',[e])}}
export async function dropChallenge(c){await dropEntries(entries(c));await drop('messages',chat(c));await drop('members',everyone(c));await db.doc('challenges/'+c.id).delete()}
export const drop=async(col,list)=>{for(const x of list)await db.doc(col+'/'+x.id).delete()};
