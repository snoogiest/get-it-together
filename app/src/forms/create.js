// The create form and Challenge code form on the home screen.
import {$,esc,loader} from '../dom.js';
import {S,rid} from '../state.js';
import {db} from '../data.js';
import {say} from '../toast.js';
import {banned,codeOf,mine,newCode,phase} from '../rules.js';
import {myName} from '../people.js';
import {bad,fields,readFields,step,sync,val} from './fields.js';
import {askNow,needAcct,open} from './dialog.js';
import {why} from './errors.js';
import {newPic} from './pictures.js';
import {joinAs} from '../actions.js';
import {go} from '../router.js';
import {booted,loaded} from '../main.js';

export function flow(){
  const w=$('#n-solo').checked?'solo':$('#n-group').checked?'group':'';
  if($('#who').hidden)return;
  const blocked=w==='group'&&S.local;$('#whomsg').textContent=blocked?'Sign in to Claude to do this with others. You can do it by yourself without an account.':'';
  const o=$('#opts');if(!o.innerHTML){o.innerHTML=fields('n-')+`<label id="n-namel">Your name on the leaderboard<input id="n-name" maxlength="30" value="${esc(myName())}"></label><p class="err" id="newerr" role="alert"></p><button class="go" type="submit" style="margin-top:16px">Create challenge</button>`;sync('n-')}
  $('#n-namel').hidden=w!=='group';step('#opts',!!w&&!blocked);
}
export function next(){if(!val('n-title')){$('#n-title').focus();return}$('#next').hidden=true;$('#codearea').hidden=true;step('#who',true);flow();$('#who').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'})}
export function resetNew(){$('#new').reset();$('#opts').innerHTML='';step('#opts',false);step('#who',false);$('#next').hidden=false;$('#codearea').hidden=false;$('#n-code').value='';$('#codeform').hidden=true;$('[data-act=code]').setAttribute('aria-expanded','false');$('#codeerr').textContent=''}
$('#new').addEventListener('submit',async e=>{
  e.preventDefault();if($('#who').hidden||$('#opts').hidden)return next();if(S.busy)return;S.busy=true;$('#newerr').innerHTML=loader();
  try{
    const title=val('n-title'),solo=$('#n-solo').checked,name=solo?myName()||'Me':val('n-name');if(!title)bad('Enter a title first.');if(!name)bad('Enter your name for the leaderboard.');
    const f=readFields('n-');await booted;if(S.local&&!solo){flow();return}
    const id=rid(),pic=await newPic('n-pic','',400,true);await db.doc('challenges/'+id).set({title,...f,solo,code:newCode(),by:S.me,created:Date.now(),pic});
    if(solo)await db.doc('members/'+id+'_'+S.me).set({cid:id,mid:S.me,name,joined:Date.now()});else await joinAs(id,name);
    S.wipe=true;go('c-'+id);if(solo){say('Challenge created.');askNow()}else{open({k:'invite',cid:id});S.ask=needAcct()}
  }catch(x){console.error(x);$('#newerr').textContent=why(x)}finally{S.busy=false;if($('#newerr .loader'))$('#newerr').textContent=''}
});
$('#codeform').addEventListener('submit',async e=>{
  e.preventDefault();const q=val('n-code').toUpperCase().replace(/\s/g,''),m=$('#codeerr');if(!q){m.textContent='Enter a code.';return}
  m.innerHTML=loader();await loaded;
  const c=S.ch.find(x=>!x.solo&&codeOf(x)===q);
  if(!c){m.textContent=S.local?'Sign in to Claude to join a challenge.':'No challenge has that code. Check it and try again.';return}
  S.wipe=true;go('c-'+c.id);if(!mine(c)&&!banned(c)&&phase(c)!=='done')open({k:'join',cid:c.id});
});
// CAMERA. Where we are on the canvas: start, home or app (a challenge).
