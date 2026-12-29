// The same rules on your own computer, through dev/local-services.mjs. ?u=ana opens the app as someone else.
const at=new URLSearchParams(location.search),who=new URLSearchParams({u:at.get('u')||'mike',space:at.get('space')||''});
async function ask(what,opts,extra=''){
  const r=await fetch(`/_local/${what}?${who}${extra}`,opts),d=await r.json();if(!r.ok)throw Object.assign(new Error(d.message),d);return d;
}
const send=(what,v)=>ask(what,{method:'POST',body:JSON.stringify(v)}),path=p=>'&path='+encodeURIComponent(p),tabs=new BroadcastChannel('changes'+who.get('space'));
export const me=()=>ask('user');
export const signIn=me;
export const load=()=>ask('load');
export async function call(fn,args){const r=await send('call',{fn,args});tabs.postMessage(1);return r}
export const links=async paths=>Object.fromEntries(paths.map(p=>[p,`/_local/picture?${who}${path(p)}`]));
export const upload=(p,blob)=>ask('picture',{method:'POST',body:blob},path(p));
export const remove=p=>ask('picture',{method:'DELETE'},path(p));
export function watch(changed){tabs.onmessage=changed}
