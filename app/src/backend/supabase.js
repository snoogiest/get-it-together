// The real server. Its address and public key come from VITE_SUPABASE_URL and VITE_SUPABASE_KEY when the app is built.
import {createClient} from '@supabase/supabase-js';
import {PUSH,WAYS} from '../config.js';

// Apple and Google send people back here with the outcome in the address. Read it before the library tidies the address.
const q=new URLSearchParams(location.search),err=q.get('error_code')||q.get('error');
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_KEY,{auth:{flowType:'pkce'}}),pics=sb.storage.from('pics');
const ok=({data,error})=>{if(error)throw error;return data};
// What to put in order, so pages can't skip or repeat a row.
const TABLES={challenges:['created','id'],members:['joined','cid','mid'],requests:['at','cid','mid'],entries:['at','id'],trials:['at','eid'],votes:['at','eid','mid'],messages:['at','id'],mutes:['cid'],accounts:['id'],prefs:['id']};

export const me=async()=>ok(await sb.auth.getSession()).session?.user.id||'';
export const signIn=async()=>ok(await sb.auth.signInAnonymously()).user.id;
export const call=async(fn,args)=>ok(await sb.rpc(fn,args));
async function all(table){
  const out=[];
  for(;;){let q=sb.from(table).select('*');for(const c of TABLES[table])q=q.order(c);const l=ok(await q.range(out.length,out.length+999));out.push(...l);if(l.length<1000)return out}
}
export const load=async()=>Object.fromEntries(await Promise.all(Object.keys(TABLES).map(async t=>[t,await all(t)])));
export const links=async paths=>Object.fromEntries(ok(await pics.createSignedUrls(paths,3600)).map(l=>[l.path,l.signedUrl]));
export const upload=async(path,blob)=>{ok(await pics.upload(path,blob,{contentType:'image/jpeg'}))};
export const remove=async path=>{ok(await pics.remove([path]))};
let on=false;
export function watch(changed){
  if(on)return;on=true;let t;const soon=()=>{clearTimeout(t);t=setTimeout(changed,150)};
  // Also after reconnecting, and when the app comes back to the front, in case something was missed.
  sb.channel('changes').on('postgres_changes',{event:'*',schema:'public'},soon).subscribe(s=>{if(s==='SUBSCRIBED')soon()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)soon()});
}

// SIGNING IN
export const ways=WAYS,push=PUSH;
export async function who(){const u=ok(await sb.auth.getSession()).session?.user;return u&&{guest:!!u.is_anonymous,email:u.email||'',way:u.app_metadata?.provider||''}}
const trip={get:()=>{try{return JSON.parse(sessionStorage.getItem('rr-trip'))}catch{return null}},set:v=>{try{sessionStorage.setItem('rr-trip',JSON.stringify(v))}catch{}}};
// What the person was doing when they left for Apple or Google, once: {way, adding, hash, error}.
export function cameBack(){
  const t=trip.get();trip.set(null);if(err)history.replaceState(null,'',location.pathname);
  return t&&(err||q.has('code'))?{...t,error:err}:null;
}
async function leave(way,adding){
  trip.set({way,adding,hash:location.hash});const o={provider:way,options:{redirectTo:location.origin+location.pathname}};
  ok(await(adding?sb.auth.linkIdentity(o):sb.auth.signInWithOAuth(o)));await new Promise(()=>{});
}
export const link=way=>leave(way,true);
export const signInWith=way=>leave(way,false);
export const sendCode=async(email,adding)=>{ok(await(adding?sb.auth.updateUser({email}):sb.auth.signInWithOtp({email,options:{shouldCreateUser:false}})))};
export async function checkCode(email,token,adding){ok(await sb.auth.verifyOtp({email,token,type:adding?'email_change':'email'}));if(adding)ok(await sb.auth.refreshSession())}
export const signOut=async()=>{ok(await sb.auth.signOut({scope:'local'}))};
