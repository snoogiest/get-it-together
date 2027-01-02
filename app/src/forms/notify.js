// The notification pop-ups: the offer, the iPhone steps, the part in Settings, and muting a chat.
import {$,dlg,esc,loader} from '../dom.js';
import {S} from '../state.js';
import {call} from '../data.js';
import {say} from '../toast.js';
import {prefs} from '../look.js';
import {muted} from '../rules.js';
import {firstSignIn,pushOff,pushOn} from '../push.js';
import {why} from './errors.js';
import {close,open} from './dialog.js';

const line=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const STEPS=[`Tap Share ${line('M12 15V3M8 6.5 12 2.5l4 4M8 10H5v11h14V10h-3')} in Safari. You may need to tap the three dots first.`,`Choose Add to Home Screen ${line('M4 4h16v16H4zM12 8v8M8 12h8')}`,`Open it from the wolf <img src="${import.meta.env.BASE_URL}icon-192.png" alt=""> and sign in the same way.`];
const KINDS=[['due','Updates due',"On the day, if you haven't posted"],['trial','Trials','Objections to you, and votes you owe'],['board','Leaderboard','When someone passes you'],['join','Joining',"Requests, and when you're let in"],['chat','Chat','New messages']];
const TIMES=[[9,'Morning'],[13,'Afternoon'],[18,'Evening']];
const err='<p class="err" id="ferr" role="alert"></p>';

export function notifyPanel(){
  if(firstSignIn())return`<h2 id="dt">Get reminded</h2><p style="margin-top:14px">iPhones only send notifications from apps on the home screen, and the home screen version starts signed out. Add a way to sign in first, so you can get back to your challenges there.</p>${err}<div class="row" style="margin-top:18px"><button type="button" class="go" data-act="keep">Keep your account</button><button type="button" data-act="close">Not now</button></div>`;
  if(S.push==='home')return`<h2 id="dt">Add it to your home screen</h2><p style="margin-top:14px">iPhones only send notifications from apps on the home screen. It takes three steps.</p><ol class="steps">${STEPS.map((s,i)=>`<li><b>${i+1}</b><span>${s}</span></li>`).join('')}</ol><div class="row" style="margin-top:22px"><button type="button" class="go" data-act="close">Got it</button></div>`;
  return`<h2 id="dt">Get reminded</h2><p style="margin-top:14px">We'll tell you when your update is due, when someone passes you, and when a trial needs your vote.</p><p class="small" style="margin-top:14px">Nothing at night. You can change what you get in Settings.</p>${err}<div class="row" style="margin-top:18px"><button type="button" class="go" data-act="push-on">Turn on notifications</button><button type="button" data-act="close">Not now</button></div>`;
}
export function notifySettings(){
  if(!S.push)return'';
  const p=prefs(),off=p.off||[],where=matchMedia('(pointer:coarse)').matches?"your phone's settings":"your browser's settings for this site";
  const body={
    no:"<p>This browser can't show them. Try Chrome, Edge, Firefox or Safari.</p>",
    blocked:`<p>They're blocked for this site, so we can't ask again. Allow them in ${where}, then come back here.</p>`,
    home:'<p>On an iPhone they work from the home screen.</p><button type="button" data-act="push-how" style="margin-top:14px">Show me how</button>',
    off:'<p>They\'re off on this device.</p><button type="button" data-act="push-on" style="margin-top:14px">Turn on notifications</button>',
    on:KINDS.map(([k,n,d])=>`<label class="tick"><input type="checkbox" name="kind" value="${k}" ${off.includes(k)?'':'checked'}><span><b>${n}</b><br><span class="small">${d}</span></span></label>`).join('')}[S.push];
  return`<fieldset><legend>Notifications</legend>${body}</fieldset>${S.push==='on'?`<fieldset><legend>Remind me in the</legend>${TIMES.map(([v,n])=>`<label class="pick"><input type="radio" name="remind" value="${v}" ${(p.remind||18)===v?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>`:''}`;
}
export const notifyFoot=()=>S.push==='on'?'<button type="button" class="txt small" data-act="push-off" style="margin-left:auto">Turn off on this device</button>':'';
export const saveKinds=()=>call('save_notify',{off:[...dlg.querySelectorAll('[name=kind]')].filter(x=>!x.checked).map(x=>x.value),remind:Number(dlg.querySelector('[name=remind]:checked').value)});

// MUTING ONE CHAT
const LONG=[[1,'1 hour'],[8,'8 hours'],[24,'1 day'],[168,'1 week'],['','Until I turn it back on']];
export const mutePanel=()=>`<h2 id="dt">Mute this chat</h2><p style="margin-top:14px">You won't be told about new messages. Everything else still reaches you.</p><fieldset><legend>For how long?</legend>${LONG.map(([v,n],i)=>`<label class="pick"><input type="radio" name="long" value="${v}" ${i===1?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>${err}<div class="row" style="margin-top:14px"><button class="go" type="submit">Mute</button><button type="button" data-act="close">Cancel</button></div>`;
export async function submitMute(c){const v=dlg.querySelector('[name=long]:checked').value;await call('mute_chat',{challenge:c.id,hours:v?Number(v):null});close();say('Chat muted.')}
const until=t=>{const d=new Date(t),time=d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});return d.toDateString()===new Date().toDateString()?time:d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+', '+time};
// The small line above the message box.
export function quiet(c){
  let p=$('#quiet');if(!c){if(p)p.hidden=true;return}
  if(!p){p=document.createElement('p');p.id='quiet';p.className='small';$('#composer').prepend(p)}
  const m=muted(c),h=m?`<span>Muted${m.until===Infinity?'':' until '+esc(until(m.until))}</span> <button type="button" class="txt small" data-act="unmute">Unmute</button>`:'<button type="button" class="txt small" data-act="mute">Mute chat</button>';
  p.hidden=false;if(p.innerHTML!==h)p.innerHTML=h;
}

export async function notifyClick(a,c){
  if(a==='push-how')return open({k:'notify'});
  if(a==='mute')return open({k:'mute',cid:c.id});
  if(a==='unmute'){try{await call('mute_chat',{challenge:c.id,hours:0});say('Chat unmuted.')}catch(e){console.error(e);say(why(e))}return}
  if(S.busy)return;S.busy=true;const k=S.form?.k,p=$('#ferr'),all=dlg.querySelectorAll('button');if(p)p.innerHTML=loader();all.forEach(x=>x.disabled=true);
  try{
    const r=await(a==='push-on'?pushOn():pushOff());
    if(a==='push-on'&&r==='on')say("Notifications are on.");
    if(k==='settings'||r==='blocked')open({k:'settings'});else if(r==='on')close();
  }catch(e){console.error(e);if($('#ferr'))$('#ferr').textContent=a==='push-on'?"That didn't work. Check your connection and try again.":why(e)}
  finally{S.busy=false;all.forEach(x=>x.disabled=false);if(p?.querySelector('.loader'))p.textContent=''}
}
