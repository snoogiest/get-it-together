// Every pop-up: what it shows.
import {APP_URL} from '../config.js';
import {$,dlg,esc,loader} from '../dom.js';
import {S} from '../state.js';
import {today} from '../dates.js';
import {codeOf,entries,members,mine,trialDue} from '../rules.js';
import {acct,first,img,myName} from '../people.js';
import {ACCENTS,BACKS,prefs,savePrefs} from '../look.js';
import {fields,foot,sync} from './fields.js';
import {why} from './errors.js';
import {picField} from './pictures.js';
import {submit} from './submit.js';
import {mutePanel,notifyFoot,notifyPanel,notifySettings,saveKinds} from './notify.js';
import {offer} from '../push.js';
import {canKeep,signInPanel,signedIn} from './signin.js';
import {moving} from '../camera.js';

export function open(f){
  S.form=f;const c=S.ch.find(x=>x.id===(f.cid||S.cur)),t=today(c);let h='';
  if(f.k==='challenge'){
    h=`<h2 id="dt">Edit challenge</h2><label>Name<input id="f-title" required maxlength="60" value="${esc(c.title)}"></label>
    <label>Who is doing this?<select id="f-solo"><option value="1">By myself</option><option value="" ${c.solo?'':'selected'}>With others</option></select></label>${fields('f-',c)}${foot('Save changes',['del-ch','Delete'])}`;
  }else if(f.k==='join'){
    const q=f.found;
    h=`<h2 id="dt">Join ${esc(q.title)}</h2>${q.rules?.length?`<p style="margin-top:14px">The rules</p><ol class="rules" style="margin-bottom:0">${q.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>`:''}
    <label>Your name on the board<input id="f-name" required maxlength="30" value="${esc(S.mem.find(m=>m.cid===q.id&&m.mid===S.me)?.name||myName())}"></label>${S.mem.some(m=>m.cid===q.id&&m.mid===S.me)?'<p class="small" style="margin-top:8px">Welcome back. Your past updates will count again.</p>':''}<p class="small" style="margin-top:14px">The person running this challenge approves everyone who joins.</p>${foot('Agree and ask to join')}`;
  }else if(f.k==='rename'){
    h=`<h2 id="dt">Change your name</h2>
    <label>Your name on the board<input id="f-name" required maxlength="30" value="${esc(mine(c)?.name||myName())}"></label>${foot('Save')}`;
  }else if(f.k==='entry'){
    const e=f.id?S.ent.find(x=>x.id===f.id):null,max=t<c.end?t:c.end;
    h=`<h2 id="dt">${e?'Edit entry':'Log progress'}</h2>${c.kind==='check'?'':`<label>${c.kind==='money'?'Amount ($)':'How many '+esc(c.unit||'')+'?'}<input id="f-amt" type="number" inputmode="decimal" min="0.01" step="any" required value="${esc(e?.amount||'')}"></label>
    <label>${c.kind==='money'?'Where did it come from?':'What was it?'}<input id="f-src" maxlength="80" ${c.kind==='money'?'required':''} list="srcs" value="${esc(e?.source||'')}"></label><datalist id="srcs">${[...new Set(entries(c).map(x=>x.source).filter(Boolean))].slice(0,20).map(s=>`<option value="${esc(s)}">`).join('')}</datalist>`}
    <label>Date<input id="f-date" type="date" required ${c.kind==='check'&&e?'disabled':''} min="${esc(c.start)}" max="${esc(max)}" value="${esc(e?.date||max)}"></label>
    <label>Note (optional)<input id="f-note" maxlength="200" value="${esc(e?.note||'')}"></label>
    <label>Proof photo (optional)<input id="f-photo" type="file" accept="image/*"></label>${foot(e?'Save changes':'Post update',e&&['del-ent','Delete'])}`;
  }else if(f.k==='invite'){
    const u=APP_URL+'#j-'+codeOf(c);
    h=`<h2 id="dt">Invite others</h2><p style="margin-top:14px">Challenge code</p><p class="code">${esc(codeOf(c))}</p><p style="margin-top:10px">They enter this under Challenge code, or open the link below. You approve each person before they get in.</p><label>Link<input id="f-link" readonly value="${esc(u)}"></label><p class="err" id="ferr" role="status"></p><div class="row" style="margin-top:14px"><button class="go" type="button" data-act="copy" data-t="${esc(codeOf(c))}">Copy code</button><button type="button" data-act="copy" data-t="${esc(u)}">Copy link</button><button type="button" data-act="close">Done</button></div>`;
  }else if(f.k==='object'){
    h=`<h2 id="dt">Object to this update</h2><label>Why shouldn't it count?<textarea id="f-why" required maxlength="1000"></textarea></label><p class="small" style="margin-top:10px">This puts the update in trial. Everyone in the group can argue either side and vote. It settles when everyone finalizes, or on ${esc(new Date(trialDue(c,Date.now())).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}))} at the latest.</p>${foot('Submit objection')}`;
  }else if(f.k==='manage'){
    const m=members(c).find(x=>x.mid===f.id);if(!m)return close();
    h=`<h2 id="dt" style="margin-bottom:14px">Remove ${esc(m.name)}?</h2><label class="pick"><input type="radio" name="out" value="kicked" checked><span>Kick</span></label><label class="pick"><input type="radio" name="out" value="banned"><span>Ban</span></label><p>Kick: they can ask to rejoin with the code.<br>Ban: they can't come back unless you unban them.</p><p class="small" style="margin-top:10px">Their updates and messages stay, shown faded.</p>${foot('Remove')}`;
  }else if(f.k==='account'){
    h=accountPanel(f);
  }else if(['ways','email','code'].includes(f.k)){
    h=signInPanel(f);
  }else if(f.k==='notify'){
    h=notifyPanel();
  }else if(f.k==='mute'){
    h=mutePanel();
  }else if(f.k==='settings'){
    h=settingsPanel();
  }else if(f.k==='sure'){
    h=`<h2 id="dt">${esc(f.q)}</h2><p style="margin-top:10px">${esc(f.d)}</p>${foot(f.ok)}`;
  }
  dlg.classList.toggle('clear',['settings','notify','mute','account','ways','email','code'].includes(f.k));dlg.innerHTML=`<form id="frm">${h}</form>`;
  sync('f-');
  if(!dlg.open)dlg.showModal();else dlg.querySelector('#f-email,#f-code')?.focus();
}
export const close=()=>{S.form=null;if(dlg.open)dlg.close()};
// After making or joining a challenge without an account, offer one. It can always be skipped.
export const needAcct=()=>!acct(S.me);
export const askNow=()=>setTimeout(()=>{if(!dlg.open&&needAcct())open({k:'account',ask:true})},moving?1080:150);
dlg.addEventListener('close',()=>{S.form=null;if(S.ask){S.ask=false;askNow()}else offer()});
function accountPanel(f){
  const a=acct(S.me);
  const n=S.ch.filter(mine).length;
  return`<h2 id="dt">${a?'Your account':f.ask?'Save your progress':'Create your account'}</h2>
  ${a?`<div class="me"><span class="cpic">${first(a.name)}${img(a.pic)}</span><div><p><b>${esc(a.name)}</b></p><p class="small">${n} ${n===1?'challenge':'challenges'}, since ${esc(new Date(a.created).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))}</p></div></div>${signedIn()}`:`<p style="margin-top:14px">${f.ask?'Create an account to keep this challenge with your name and picture. You can skip this and do it later.':'Your name and picture show up in every challenge you make or join.'}</p>`}
  <label>Name<input id="f-aname" required maxlength="30" autocomplete="nickname" value="${esc(myName())}"></label>
  ${picField('f-apic','Profile picture (optional)',a?.pic)}
  <p class="err" id="ferr" role="alert"></p><div class="row" style="margin-top:18px"><button class="go" type="submit">${a?'Save changes':'Create account'}</button><button type="button" data-act="close">${f.ask?'Not now':'Cancel'}</button></div>${!a&&canKeep()?'<p style="margin-top:20px">Already have an account? <button type="button" class="txt" data-act="sign-in">Sign in</button></p>':''}`;
}
function settingsPanel(){
  const p=prefs(),ck=x=>x?'checked':'';
  return`<h2 id="dt">Settings</h2>
  <fieldset><legend>Mode</legend>${[['light','Light'],['dark','Dark'],['','Match my device']].map(([v,n])=>`<label class="pick"><input type="radio" name="look" value="${v}" ${ck((p.look||'')===v)}><span>${n}</span></label>`).join('')}</fieldset>
  <fieldset><legend>Accent: <span id="aname">${(ACCENTS.find(a=>a[0]===p.accent)||ACCENTS[0])[1]}</span></legend><div class="swatches">${ACCENTS.map(([v,n])=>`<label title="${n}"><input type="radio" name="accent" value="${v}" aria-label="${n}" ${ck((p.accent||'')===v)}><span data-accent="${v||'wine'}"></span></label>`).join('')}</div></fieldset>
  <fieldset><legend>Background</legend>${BACKS.map(([v,n])=>`<label class="pick"><input type="radio" name="back" value="${v}" ${ck((p.back||'')===v)}><span>${n}</span></label>`).join('')}</fieldset>${notifySettings()}
  ${S.install?'<fieldset><legend>App</legend><button type="button" data-act="install">Install the app</button></fieldset>':''}
  <p class="err" id="ferr" role="alert"></p><div class="row" style="margin-top:24px"><button type="button" class="go" data-act="close">Done</button>${notifyFoot()}</div>`;
}
dlg.addEventListener('change',async e=>{
  const n=e.target.name;if(S.form?.k!=='settings'||!['look','accent','back','kind','remind'].includes(n))return;$('#ferr').textContent='';
  if(n==='accent')$('#aname').textContent=ACCENTS.find(a=>a[0]===e.target.value)[1];
  try{await(['look','accent','back'].includes(n)?savePrefs({[n]:e.target.value}):saveKinds())}catch(x){console.error(x);const q=$('#ferr');if(q)q.textContent=why(x)}
});
dlg.addEventListener('submit',async e=>{
  e.preventDefault();if(S.busy)return;S.busy=true;const b=e.target.querySelector('[type=submit]');b.disabled=true;const fe=$('#ferr');fe.innerHTML=loader();
  try{await submit()}catch(x){console.error(x);const p=$('#ferr');if(p)p.textContent=why(x)}finally{S.busy=false;b.disabled=false;if(fe.querySelector('.loader'))fe.textContent=''}
});
