// The create form and Challenge code form on the home screen.
import {$,esc,loader} from '../dom.js';
import {S,store} from '../state.js';
import {call} from '../data.js';
import {say} from '../toast.js';
import {myName} from '../people.js';
import {bad,fields,readFields,step,sync,val} from './fields.js';
import {askNow,needAcct,open} from './dialog.js';
import {why} from './errors.js';
import {newPic} from './pictures.js';
import {go} from '../router.js';

export function flow(){
  const w=$('#n-solo').checked?'solo':$('#n-group').checked?'group':'';
  if($('#who').hidden)return;
  const o=$('#opts');if(!o.innerHTML){o.innerHTML=fields('n-')+`<label id="n-namel">Your name on the leaderboard<input id="n-name" maxlength="30" value="${esc(myName())}"></label><p class="err" id="newerr" role="alert"></p><button class="go" type="submit" style="margin-top:16px">Create challenge</button>`;sync('n-')}
  $('#n-namel').hidden=w!=='group';step('#opts',!!w);
}
export function next(){if(!val('n-title')){$('#n-title').focus();return}$('#next').hidden=true;$('#codearea').hidden=true;step('#who',true);flow();$('#who').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'})}
export function resetNew(){$('#new').reset();$('#opts').innerHTML='';step('#opts',false);step('#who',false);$('#next').hidden=false;$('#codearea').hidden=false;$('#n-code').value='';$('#codeform').hidden=true;$('[data-act=code]').setAttribute('aria-expanded','false');$('#codeerr').textContent=''}
$('#new').addEventListener('submit',async e=>{
  e.preventDefault();if($('#who').hidden||$('#opts').hidden)return next();if(S.busy)return;S.busy=true;$('#newerr').innerHTML=loader();
  try{
    const title=val('n-title'),solo=$('#n-solo').checked,name=solo?myName()||'Me':val('n-name');if(!title)bad('Enter a title first.');if(!name)bad('Enter your name for the leaderboard.');
    const f=readFields('n-'),pic=await newPic('n-pic','',400,true);
    if(!solo)store.set('rr-name',name);
    const id=await call('create_challenge',{options:{title,...f,solo,pic},name,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
    S.wipe=true;go('c-'+id);if(solo){say('Challenge created.');askNow()}else{open({k:'invite',cid:id});S.ask=needAcct()}
  }catch(x){console.error(x);$('#newerr').textContent=why(x)}finally{S.busy=false;if($('#newerr .loader'))$('#newerr').textContent=''}
});
// Looks up a code. Answers with what to tell the person when they can't join, or nothing when all is well.
export async function tryCode(code){
  const[q]=await call('find_challenge',{code});
  if(!q)return'No challenge has that code. Check it and try again.';
  if(q.state==='in'){S.wipe=true;go('c-'+q.id);return''}
  if(q.state==='open'){open({k:'join',found:q,code});return''}
  return{waiting:"You already asked to join this one. You're waiting to be let in.",banned:"You can't join this challenge.",finished:'This challenge has finished.'}[q.state];
}
$('#codeform').addEventListener('submit',async e=>{
  e.preventDefault();const q=val('n-code').toUpperCase().replace(/\s/g,''),m=$('#codeerr');if(!q){m.textContent='Enter a code.';return}if(S.busy)return;S.busy=true;
  m.innerHTML=loader();try{m.textContent=await tryCode(q)}catch(x){console.error(x);m.textContent=why(x)}finally{S.busy=false}
});
