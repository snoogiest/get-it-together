// The app's only link to storage. Reading: refresh() fills the lists in state.js with what this person may see.
// Changing: call() runs one of the functions in supabase/migrations/, which check the rules, and then refreshes.
import {S,store} from './state.js';

let b,loading=null,again=null,onLoad=()=>{};
export async function connect(loaded){
  onLoad=loaded;
  b=import.meta.env.VITE_SUPABASE_URL?await import('./backend/supabase.js'):await import('./backend/local.js');
  S.ways=b.ways;known(await b.me());
  if(S.me)S.who=await b.who();
  // Back from signing in: bring along what this device had as a guest.
  const secret=store.get('rr-move');
  if(secret&&S.who&&!S.who.guest){
    // Only a connection problem is worth trying again. Our own rules say no for good.
    try{await b.call('finish_move',{secret})}catch(e){if(e.code!=='P0001')throw e;console.error(e)}
    store.drop('rr-move');
  }
}
function known(uid){S.me=uid;if(uid)b.watch(()=>refresh().catch(()=>{}))}
// People become guests the first time they make or join something, not just by visiting.
async function signIn(){if(!S.me){known(await b.signIn());S.who=await b.who()}}

export async function call(fn,args={}){
  await signIn();let r;
  // Errors marked P0001 are written by our own rules, for people to read.
  try{r=await b.call(fn,args)}catch(e){if(e.code==='P0001')e.user=e.message;throw e}
  await refresh().catch(()=>{});return r;
}
// One load at a time. A call during a load gets a fresh one after it.
export function refresh(){
  if(loading)return again??=loading.catch(()=>{}).then(()=>{again=null;return refresh()});
  return loading=load().finally(()=>{loading=null});
}
const ms=t=>t?Date.parse(t):0;
async function load(){
  const d=S.me?await b.load():{},l=t=>d[t]||[],names={};
  S.ch=l('challenges').map(({starts,ends,created,...c})=>({...c,start:starts,end:ends,created:ms(created)}));
  S.mem=l('members').map(({gone,left_pos,...m})=>({...m,id:m.cid+'_'+m.mid,joined:ms(m.joined),left:ms(gone),leftPos:left_pos||0}));
  S.mem.forEach(m=>names[m.cid+m.mid]=m.name);
  S.req=l('requests').map(r=>({...r,at:ms(r.at)}));
  S.ent=l('entries').map(e=>({...e,at:ms(e.at)}));
  S.tri=l('trials').map(({eid,...t})=>({...t,id:eid,at:ms(t.at),due:ms(t.due)}));
  S.vot=l('votes').map(v=>({...v,id:v.eid+'_'+v.mid,at:ms(v.at)}));
  S.msg=l('messages').map(m=>({...m,eid:m.eid||'',at:ms(m.at),name:names[m.cid+m.mid]||''}));
  S.mut=l('mutes').map(m=>({...m,until:m.until?ms(m.until):Infinity}));
  S.acc=l('accounts').map(a=>({...a,created:ms(a.created)}));S.prf=l('prefs');
  await links();S.loaded=true;S.err='';onLoad();
}

// PICTURES. Private, so each needs a link that works for an hour. S.url holds the current ones.
const got={};
async function links(){
  const want=[...new Set([...S.ch.map(c=>c.pic),...S.acc.map(a=>a.pic),...S.ent.map(e=>e.photo)])].filter(p=>p&&!(got[p]>Date.now()-3e6));
  if(!want.length)return;
  try{const l=await b.links(want);for(const p of want)if(l[p]){S.url[p]=l[p];got[p]=Date.now()}}catch(e){console.error(e)}
}
export async function upload(blob){await signIn();const path=S.me+'/'+crypto.randomUUID();await b.upload(path,blob);return path}
export const removePicture=path=>b.remove(path);

// SIGNING IN. A guest adds a way to sign in and stays the same person. Apple and Google leave the page and come back.
export const pushes=()=>!!b?.push;
export const cameBack=()=>b.cameBack();
export async function keepWith(way){await signIn();await b.link(way);S.who=await b.who()}
export const sendCode=(email,adding)=>b.sendCode(email,adding);
export async function keepWithCode(email,code){await b.checkCode(email,code,true);S.who=await b.who()}
// Signing in to an account made earlier. The page starts afresh as that person, and connect() above moves the guest's challenges.
async function pack(){store.drop('rr-move');if(S.me&&S.who?.guest)store.set('rr-move',await b.call('start_move',{}))}
export async function signInWith(way){await pack();await b.signInWith(way);location.reload()}
export async function signInWithCode(email,code){await pack();await b.checkCode(email,code,false);location.reload()}
export async function signOut(){await b.signOut();for(const k of['rr-name','rr-hub','rr-move','rr-push','rr-push-asked'])store.drop(k);location.hash='';location.reload()}
