// Notifications on this device. S.push says how things stand here:
// '' not offered, 'off', 'on', 'blocked' (refused earlier, and we can't ask again), 'home' (an iPhone that needs the home screen first), 'no' (this browser can't).
import {dlg} from './dom.js';
import {S,store} from './state.js';
import {call,pushes} from './data.js';
import {mine} from './rules.js';
import {acct} from './people.js';
import {open} from './forms/dialog.js';
import {prefs,savePrefs} from './look.js';
import {moving} from './camera.js';
import {hear} from './router.js';

const can='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const installed=navigator.standalone||matchMedia('(display-mode:standalone)').matches;
const ready=()=>navigator.serviceWorker.ready;
const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));

export async function checkPush(){
  if(!pushes())return S.push='';
  if(!can)return S.push=apple&&!installed?'home':'no';
  if(Notification.permission==='denied')return S.push='blocked';
  const sub=Notification.permission==='granted'&&S.me&&await(await ready()).pushManager.getSubscription();
  return S.push=sub&&store.get('rr-push')===S.me?'on':'off';
}
async function save(sub){
  // Saving a device starts this person's settings on the server, so put the look they chose there first.
  if(!S.prf.length)await savePrefs(prefs());
  const{endpoint,keys}=sub.toJSON();
  await call('save_device',{endpoint,p256dh:keys.p256dh,auth:keys.auth,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});store.set('rr-push',S.me);
}
// Runs once the app has loaded. Saves this device again each time, in case its address or time zone changed.
export async function startPush(){
  if(!pushes())return;
  if(can){
    navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.go!==undefined)hear(e.data.go)});
    await navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js');
    const sub=S.me&&Notification.permission==='granted'&&store.get('rr-push')&&await(await ready()).pushManager.getSubscription();
    if(sub)await save(sub);
  }
  await checkPush();offer();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkPush().catch(()=>{})});
}
// Call straight from a tap: phones only show their question then.
export async function pushOn(){
  if(await Notification.requestPermission()!=='granted')return checkPush();
  const pm=(await ready()).pushManager,key=await call('push_key');if(!key)throw new Error('no key yet');
  const o={userVisibleOnly:true,applicationServerKey:bytes(key)};let sub;
  try{sub=await pm.subscribe(o)}catch(e){const old=await pm.getSubscription();if(!old)throw e;await old.unsubscribe();sub=await pm.subscribe(o)}
  await save(sub);return checkPush();
}
export async function pushOff(){
  store.drop('rr-push');const sub=can&&await(await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if(sub){await call('drop_device',{endpoint:sub.endpoint});await sub.unsubscribe()}
  return checkPush();
}
// Offered once on each device, inside a challenge, after the person has a name here. A guest on an iPhone is asked to sign in first,
// because the home screen version starts afresh, so they see the home screen steps another time.
export const firstSignIn=()=>S.push==='home'&&S.ways.length>0&&S.who?.guest!==false;
let t;
export function offer(){
  clearTimeout(t);if(!['off','home'].includes(S.push)||!S.cur)return;
  t=setTimeout(()=>{
    const c=S.ch.find(x=>x.id===S.cur),now=firstSignIn()?'guest':'yes',was=store.get('rr-push-asked');
    if(dlg.open||S.ask||moving||!c||!mine(c)||!acct(S.me)||was==='yes'||was===now)return;
    store.set('rr-push-asked',now);open({k:'notify'});
  },1400);
}
