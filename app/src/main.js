// Starts the app: connects storage, then keeps the lists up to date.
import {S,raw,rid,store} from './state.js';
import {db,localDb,setAssets,setDb} from './data.js';
import {today} from './dates.js';
import {applyLook} from './look.js';
import {loadedAll,render,tick} from './render.js';
import {flow} from './forms/create.js';
import {act,devBar,isDev} from './testers.js';
import {reach,travel} from './camera.js';
import {heard,news,seen,told} from './notices.js';
// These two only listen for clicks and typing.
import './clicks.js';
import './composer.js';

let bootDone,loadDone;export const booted=new Promise(r=>bootDone=r),loaded=new Promise(r=>loadDone=r);
async function start(){
  applyLook();
  S.cur=location.hash.match(/^#c-([a-z0-9]+)$/)?.[1]||null;if(S.cur)travel('app',true);else reach();
  render();
  const use=n=>Promise.race([Promise.resolve(window.claude?.use?.(n)).catch(()=>null),new Promise(r=>setTimeout(r,12000,null))]);
  const [x,u]=await Promise.all([use('db'),use('user')]);setDb(x??null);
  if(!db){setDb(localDb());S.local=true}
  S.uid=S.local?null:(await u?.id())||null;S.owner=S.local||((await u?.isOwner())??false);
  S.me=S.uid||store.get('rr-me')||rid();if(!S.uid)store.set('rr-me',S.me);
  if(!S.local)use('assets').then(a=>{setAssets(a)});
  S.real={me:S.me,uid:S.uid,owner:S.owner};if(isDev()){let p=null;try{p=JSON.parse(raw.get('rr-as'))}catch{}if(p?.id)act(p)}devBar();
  bootDone();flow();
  const slow=setTimeout(()=>{S.err="Can't reach your challenges yet. Still trying.";render()},12000);
  for(const[k,col]of[['ch','challenges'],['mem','members'],['ent','entries'],['tri','trials'],['vot','votes'],['msg','messages'],['tst','testers'],['acc','accounts'],['prf','prefs']])
    db.collection(col).onSnapshot(s=>{
      S[k]=s.docs.map(q=>({...q.data(),id:q.id}));S.ready[k]=true;
      if(!s.metadata.fromCache){clearTimeout(slow);S.err=''}
      if(loadedAll()){loadDone();if(S.as&&!s.metadata.fromCache&&k==='tst'&&!S.tst.some(t=>t.id===S.as.id))act(null);if((k==='ent'||!seen)&&!s.metadata.fromCache)news();if((k==='msg'||!told)&&!s.metadata.fromCache)heard();render();}
    },()=>{clearTimeout(slow);S.err='Updates have stopped. Reload to reconnect.';render()});
}
let clockWas=Date.now(),dayWas=today();
setInterval(()=>{const n=Date.now(),o=clockWas;clockWas=n;if(S.tri.some(t=>t.due>o&&t.due<=n)||dayWas!==today()){dayWas=today();render()}else tick()},1000);
start();
