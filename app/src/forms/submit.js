// What each pop-up does when it is sent.
import {$,dlg} from '../dom.js';
import {S,rid,store} from '../state.js';
import {assets,db} from '../data.js';
import {say} from '../toast.js';
import {canEdit,codeOf,everyone,members,trialDue} from '../rules.js';
import {acct} from '../people.js';
import {render} from '../render.js';
import {bad,readFields,val} from './fields.js';
import {resetNew} from './create.js';
import {close,needAcct} from './dialog.js';
import {newPic,shrink,tidy} from './pictures.js';
import {depart,joinAs,post,vote} from '../actions.js';
import {show} from '../composer.js';
import {become,testers} from '../testers.js';

export async function submit(){
  const f=S.form,c=S.ch.find(x=>x.id===(f.cid||S.cur));
  if(f.k==='challenge'){
    const title=val('f-title');if(!title)bad('Give the challenge a name.');
    const f0=readFields('f-'),solo=!!val('f-solo'),pic=await newPic('f-pic',c.pic,400,true);
    await db.doc('challenges/'+c.id).set({title,...f0,solo,code:codeOf(c),by:c.by??'',created:c.created||Date.now(),pic});tidy(c.pic,pic);tidy(c.banner,'');close();render();say('Challenge saved.');
  }else if(f.k==='join'||f.k==='rename'){
    const n=val('f-name');if(!n)bad('Enter a name.');
    if(S.uid||f.k==='rename'){if(everyone(c).some(m=>m.mid!==S.me&&m.name.toLowerCase()===n.toLowerCase()))bad('Someone here already uses that name.')}
    await joinAs(c.id,n);S.ask=f.k==='join'&&needAcct();close();render();say(f.k==='join'?"You're in.":'Name changed.');
  }else if(f.k==='entry'){
    const old=f.id?S.ent.find(x=>x.id===f.id):null,date=val('f-date'),amount=c.kind==='check'?1:Number(val('f-amt'));
    if(!(amount>0))bad('Enter an amount above zero.');
    const file=$('#f-photo')?.files[0];let photo=old?.photo||'';
    if(file)photo=(await assets.upload(await shrink(file),{type:'image/jpeg'})).id;
    await db.doc('entries/'+(old?.id||rid())).set({cid:c.id,mid:old?.mid||S.me,amount,source:val('f-src'),note:val('f-note'),date,photo,at:old?.at||Date.now()});
    close();say(old?'Entry saved.':'Posted to the board.');
  }else if(f.k==='object'){
    const text=val('f-why'),e=S.ent.find(x=>x.id===f.id);if(!text)bad('Explain your objection first.');if(!e)bad('This update was removed.');
    if(!S.tri.some(t=>t.id===e.id)){await db.doc('trials/'+e.id).set({cid:c.id,by0:S.me,at:Date.now(),due:trialDue(c,Date.now())});await vote(c,e.id,e.mid,'allow',false)}
    await vote(c,e.id,S.me,'object',false);await post(c,text,e.id,'object');close();show(e.id);say('Objection submitted.');
  }else if(f.k==='manage'){
    const m=members(c).find(x=>x.mid===f.id),out=dlg.querySelector('[name=out]:checked').value;if(!m||!canEdit(c))bad('They are no longer in this challenge.');
    await depart(c,m,false,out);close();say(`${m.name} was ${out}.`);
  }else if(f.k==='account'){
    const a=acct(S.me),name=val('f-aname');if(!name)bad('Enter a name.');
    const pic=await newPic('f-apic',a?.pic,400,true);
    await db.doc('accounts/'+S.me).set({name,pic,created:a?.created||Date.now()});tidy(a?.pic,pic);store.set('rr-name',name);
    // A new account name follows you into challenges where you used the old one, unless someone there already has it.
    if(a&&a.name!==name)for(const m of S.mem.filter(m=>m.mid===S.me&&!m.left&&m.name===a.name))if(!S.mem.some(x=>x.cid===m.cid&&x.mid!==S.me&&x.name.toLowerCase()===name.toLowerCase()))await db.doc('members/'+m.id).update({name});
    close();render();say(a?'Account saved.':'Account created.');
  }else if(f.k==='dev'){
    S.ask=false;const id='test-'+rid(),name=val('f-pname')||'Test '+(testers().length+1),p={id,name};
    if(testers().some(t=>t.name.toLowerCase()===name.toLowerCase()))bad('You already have a profile with that name.');
    await db.doc('testers/'+id).set({name,by:S.real.me,at:Date.now()});become(p,true);store.set('rr-name',name);resetNew();say(`Now testing as ${name}.`);
  }else if(f.k==='sure'){await f.go();close()}
}
