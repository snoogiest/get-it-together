// Every button. Each has data-act saying what it does.
import {$,dlg,view} from './dom.js';
import {S} from './state.js';
import {call} from './data.js';
import {say} from './toast.js';
import {canEdit,everyone,trial} from './rules.js';
import {render} from './render.js';
import {next} from './forms/create.js';
import {close,open} from './forms/dialog.js';
import {why} from './forms/errors.js';
import {signInClick} from './forms/signin.js';
import {notifyClick} from './forms/notify.js';
import {show} from './composer.js';
import {install} from './install.js';
import {calm,travel} from './camera.js';
import {go} from './router.js';

document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act,c=S.ch.find(x=>x.id===S.cur);
  if(a==='open')go('c-'+b.dataset.id);
  else if(a==='home'){b.querySelector('.wolves')?.classList.add('run','quick');go('')}
  else if(a==='settings'||a==='account'){
    // The pop-up opens almost at once, while the button finishes its move behind it.
    const k=a==='settings'?'spin':'flip';b.classList.remove(k);void b.offsetWidth;b.classList.add(k);
    setTimeout(()=>{if(!dlg.open)open({k:a})},calm.matches?0:90);
  }
  else if(a==='flt'){S.flt=b.dataset.k;render();document.querySelector(`[data-act=flt][data-k=${S.flt}]`)?.focus({preventScroll:true})}
  else if(a==='tab'){S.tab=b.dataset.k;$('#msg').value='';$('#cerr').textContent='';render();document.querySelector(`[data-k=${S.tab}]`).focus({preventScroll:true});view.scrollTop=S.tab==='chat'?1e9:0}
  else if(['keep','sign-in','way','resend','sign-out'].includes(a))signInClick(a,b);
  else if(['push-on','push-off','push-how','mute','unmute'].includes(a))notifyClick(a,c);
  else if(a==='install'){if(await install())close()}
  else if(a==='down')travel('home');
  else if(a==='next')next();
  else if(a==='code'){const f=$('#codeform');f.hidden=!f.hidden;b.setAttribute('aria-expanded',!f.hidden);if(!f.hidden)$('#n-code').focus()}
  else if(a==='edit')open({k:'challenge',cid:c.id});
  else if(a==='rename')open({k:a,cid:c.id});
  else if(a==='let-in'||a==='decline'||a==='cancel-ask'){
    b.disabled=true;
    try{if(a==='cancel-ask')await call('cancel_request',{challenge:b.dataset.id});else await call('answer_request',{challenge:c.id,person:b.dataset.id,let_in:a==='let-in'})}catch(x){console.error(x);b.disabled=false;say(why(x))}
  }
  else if(a==='manage')open({k:'manage',cid:c.id,id:b.dataset.id});
  else if(a==='unban'){const m=everyone(c).find(x=>x.mid===b.dataset.id);if(m&&canEdit(c))open({k:'sure',q:`Unban ${m.name}?`,d:'They can ask to rejoin with the challenge code.',ok:'Unban',go:()=>call('unban',{challenge:c.id,person:m.mid})})}
  else if(a==='object')open({k:'object',cid:c.id,id:b.dataset.id});
  else if(a==='trial')show(b.dataset.id);
  else if(a==='untrial'){S.trial=null;S.tab='feed';$('#msg').value='';render();view.scrollTop=0}
  else if(a==='finalize'){const t=trial(c,S.trial),v=t?.by[S.me];if(!v){$('#cerr').textContent='Choose a side first.';return}
    open({k:'sure',q:'Finalize your decision?',d:`Your vote will be locked as ${v.side==='object'?'Object':'Allow'}, and you won't be able to write in this trial again.`,ok:'Finalize decision',go:()=>call('finalize',{entry:t.id})})}
  else if(a==='del-msg')open({k:'sure',q:'Delete this message?',d:'It will be removed for everyone.',ok:'Delete',go:()=>call('delete_message',{message:b.dataset.id})});
  else if(a==='log')open({k:'entry',cid:c.id});
  else if(a==='edit-entry')open({k:'entry',cid:c.id,id:b.dataset.id});
  else if(a==='invite')open({k:'invite',cid:c.id});
  else if(a==='close')close();
  else if(a==='copy'){try{await navigator.clipboard.writeText(b.dataset.t);$('#ferr').textContent='Copied.'}catch{$('#ferr').textContent='Copying is blocked here. Press and hold the text to copy it.'}}
  else if(a==='checkin'){b.disabled=true;try{await call('post_entry',{challenge:c.id,amount:1});say('Checked in.')}catch(x){say(why(x));b.disabled=false}}
  else if(a==='leave')open({k:'sure',q:'Leave this challenge?',d:'Your updates and messages stay, shown faded. You can ask to rejoin later and pick up where you left off.',ok:'Leave',go:async()=>{await call('leave_challenge',{challenge:c.id});go('')}});
  else if(a==='del-ent'){const id=S.form.id;open({k:'sure',q:'Delete this entry?',d:'The board and activity will be recalculated.',ok:'Delete',go:()=>call('delete_entry',{entry:id})})}
  else if(a==='del-ch')open({k:'sure',q:'Delete this challenge?',d:'It will be deleted for everyone, with all its entries. This cannot be undone.',ok:'Delete challenge',go:async()=>{await call('delete_challenge',{challenge:c.id});go('')}});
});
