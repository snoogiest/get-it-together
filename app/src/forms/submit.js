// What each pop-up does when it is sent.
import {dlg} from '../dom.js';
import {S,store} from '../state.js';
import {call} from '../data.js';
import {say} from '../toast.js';
import {members} from '../rules.js';
import {acct} from '../people.js';
import {render} from '../render.js';
import {bad,readFields,val} from './fields.js';
import {resetNew} from './create.js';
import {close,needAcct,open} from './dialog.js';
import {newPic,tidy} from './pictures.js';
import {show} from '../composer.js';
import {go} from '../router.js';
import {submitMute} from './notify.js';
import {canKeep,submitSignIn} from './signin.js';

export async function submit(){
  const f=S.form,c=S.ch.find(x=>x.id===(f.cid||S.cur));
  if(f.k==='challenge'){
    const title=val('f-title');if(!title)bad('Give the challenge a name.');
    const f0=readFields('f-'),solo=!!val('f-solo'),pic=await newPic('f-pic',c.pic,400,true);
    await call('edit_challenge',{challenge:c.id,options:{title,...f0,solo,pic}});tidy(c.pic,pic);close();render();say('Challenge saved.');
  }else if(f.k==='join'){
    const name=val('f-name');if(!name)bad('Enter a name.');store.set('rr-name',name);
    const r=await call('ask_to_join',{code:f.code,name});if(r!=='waiting')bad("You can't join this challenge.");
    S.ask=needAcct();resetNew();close();go('');say('Request sent.');
  }else if(f.k==='rename'){
    const name=val('f-name');if(!name)bad('Enter a name.');
    await call('rename_me',{challenge:c.id,name});store.set('rr-name',name);close();render();say('Name changed.');
  }else if(f.k==='entry'){
    const old=f.id?S.ent.find(x=>x.id===f.id):null,amount=c.kind==='check'?1:Number(val('f-amt'));
    if(!(amount>0))bad('Enter an amount above zero.');
    const photo=await newPic('f-photo',old?.photo),v={amount,source:val('f-src'),note:val('f-note'),date:val('f-date'),photo};
    if(old)await call('edit_entry',{entry:old.id,...v});else await call('post_entry',{challenge:c.id,...v});
    tidy(old?.photo,photo);close();say(old?'Entry saved.':'Posted to the board.');
  }else if(f.k==='object'){
    const text=val('f-why'),e=S.ent.find(x=>x.id===f.id);if(!text)bad('Explain your objection first.');if(!e)bad('This update was removed.');
    await call('object_to',{entry:e.id,reason:text});close();show(e.id);say('Objection submitted.');
  }else if(f.k==='manage'){
    const m=members(c).find(x=>x.mid===f.id),out=dlg.querySelector('[name=out]:checked').value;if(!m)bad('They are no longer in this challenge.');
    await call('remove_member',{challenge:c.id,person:m.mid,ban:out==='banned'});close();say(`${m.name} was ${out}.`);
  }else if(f.k==='account'){
    const a=acct(S.me),name=val('f-aname');if(!name)bad('Enter a name.');
    const pic=await newPic('f-apic',a?.pic,400,true);
    await call('save_account',{name,pic});tidy(a?.pic,pic);store.set('rr-name',name);
    if(!a&&canKeep())open({k:'ways',adding:true});else close();
    render();say(a?'Account saved.':'Account created.');
  }else if(f.k==='email'||f.k==='code'){await submitSignIn(f)}
  else if(f.k==='mute')await submitMute(c);
  else if(f.k==='sure'){await f.go();close()}
}
