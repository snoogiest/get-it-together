// The same rules on your own computer, through dev/local-services.mjs. ?u=ana opens the app as someone else.
// Signing in is pretend here: Apple and Google just ask which email to use, and the emailed code is always 123456.
const at=new URLSearchParams(location.search),u=at.get('u')||'mike',space=at.get('space')||'',kept='dev-as:'+u+':'+space;
const as=()=>localStorage.getItem(kept)||'',who_=()=>new URLSearchParams({u,space,as:as()});
async function ask(what,opts,extra=''){
  const r=await fetch(`/_local/${what}?${who_()}${extra}`,opts),d=await r.json();if(!r.ok)throw Object.assign(new Error(d.message),d);return d;
}
const send=(what,v)=>ask(what,{method:'POST',body:JSON.stringify(v)}),path=p=>'&path='+encodeURIComponent(p),tabs=new BroadcastChannel('changes'+space);
export const me=()=>ask('user');
export const signIn=me;
export const load=()=>ask('load');
export async function call(fn,args){const r=await send('call',{fn,args});tabs.postMessage(1);return r}
export const links=async paths=>Object.fromEntries(paths.map(p=>[p,`/_local/picture?${who_()}${path(p)}`]));
export const upload=(p,blob)=>ask('picture',{method:'POST',body:blob},path(p));
export const remove=p=>ask('picture',{method:'DELETE'},path(p));
export function watch(changed){tabs.onmessage=changed}

// ?push=off hides notifications. Nothing is really sent here.
export const push=at.get('push')!=='off';
// SIGNING IN. ?ways=google shows only some of the ways, ?ways=none turns them all off.
export const ways=(at.get('ways')??'apple,google,email').split(',').filter(w=>['apple','google','email'].includes(w));
export const who=()=>ask('who');
export const cameBack=()=>null;
async function account(v){const uid=await send('account',v);localStorage.setItem(kept,uid)}
const pick=way=>{const e=prompt(`Pretend ${way} sign-in. Which email?`,u+'@example.com');if(!e)throw Object.assign(new Error('cancelled'),{code:'access_denied'});return e};
export const link=way=>account({way,adding:true,email:pick(way)});
export const signInWith=way=>account({way,adding:false,email:pick(way)});
export const sendCode=(email,adding)=>send('code',{email,adding});
export const checkCode=(email,code,adding)=>account({way:'email',adding,email,code});
export const signOut=async()=>{localStorage.setItem(kept,crypto.randomUUID())};
