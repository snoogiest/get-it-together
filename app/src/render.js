// Draws whichever screen is open, and keeps it centred.
import {$,HOMEBTN,esc,homeEl,loader,view} from './dom.js';
import {S,store} from './state.js';
import {pushes} from './data.js';
import {nice,today} from './dates.js';
import {entries,mine,phase,trial} from './rules.js';
import {coin} from './people.js';
import {applyLook} from './look.js';
import {hubCard,waitCard} from './views/home.js';
import {court} from './views/trial.js';
import {one} from './views/challenge.js';
import {quiet} from './forms/notify.js';
import {at,moving} from './camera.js';

export const loadedAll=()=>S.loaded;
// Centre the open challenge. The heading and tabs hold the place set by the first tab, moving up only when another tab needs the room.
let held=0,heldFor=null;
const lift=(el,v,now)=>{if(now)el.classList.add('now');el.style.setProperty('--lift',Math.round(v)+'px');if(now){void el.offsetWidth;el.classList.remove('now')}};
export function centre(){
  const m=view.querySelector('main');if(!m)return;const base=66;
  const room=Math.max(0,view.clientHeight-(m.offsetHeight-parseFloat(getComputedStyle(m).paddingTop)+base)),key=S.cur+'|'+(S.trial||'')+'|'+loadedAll(),first=heldFor!==key;
  if(first||S.tab==='board'||S.trial){held=Math.max(0,room+48-base)/2;heldFor=key}
  lift(view,Math.min(held,room),first||at!=='app'||moving);
}
export function centreHome(now){const e=$('#start');lift(homeEl,Math.max(0,(homeEl.clientHeight-e.firstElementChild.offsetHeight)/2-84),now||at!=='home'||moving)}
export function render(){
  coin();applyLook();
  const y=(S.cur?view:homeEl).scrollTop,ok=loadedAll(),c=ok&&S.ch.find(x=>x.id===S.cur);
  if(S.cur){
    if(c&&S.trial&&!S.tri.some(t=>t.id===S.trial))S.trial=null;
    const near=view.clientHeight+view.scrollTop>view.scrollHeight-90,talk=c&&(S.trial||S.tab==='chat'),was=view.querySelectorAll('.msgs li').length,wide=[...view.querySelectorAll('details')].map(d=>d.open);
    const out=S.mem.find(m=>m.cid===S.cur&&m.mid===S.me)?.out;
    view.innerHTML=c?(S.trial?court(c):one(c)):`<main class="wrap">${HOMEBTN}${ok?`<h1>${out?'You were removed':'Challenge not found'}</h1>`:loader(1)}<p style="margin-top:10px">${ok?(out?out==='banned'?"You were removed from this challenge and can't rejoin.":'You were removed from this challenge.':'It may have been deleted. Check the code or link.'):esc(S.err)}</p></main>`;
    if(wide.length)view.querySelectorAll('details').forEach((d,i)=>{d.open=!!wide[i]});
    bar(c);tick();
    centre();
    if(c&&S.tab==='chat'&&!S.trial&&mine(c))store.set('rr-seen-'+c.id,Date.now());
    view.scrollTop=talk&&near&&was&&view.querySelectorAll('.msgs li').length>was?1e9:y;
  }else{
    const my=ok?S.ch.filter(mine).sort((a,b)=>String(a.end).localeCompare(b.end)):[],wait=S.req.filter(r=>r.mid===S.me),any=my.length+wait.length;
    document.body.classList.toggle('hub',ok?!!any:store.get('rr-hub')==='1');if(ok)store.set('rr-hub',any?'1':'');
    $('#mine').innerHTML=(any?'<h1>Your challenges</h1>'+[['on','Active'],['before','Coming up'],['done','Finished']].map(([p,n])=>{const l=my.filter(c=>phase(c)===p);return l.length?`<h2 style="margin-top:28px">${n}</h2>${l.map(hubCard).join('')}`:''}).join('')+(wait.length?`<h2 style="margin-top:28px">Waiting to join</h2>${wait.map(waitCard).join('')}`:''):!ok&&document.body.classList.contains('hub')?'<h1>Your challenges</h1>'+loader(1):'')+(S.err?`<p class="err">${esc(S.err)}</p>`:'');
    tick();homeEl.scrollTop=y;
  }
}
// The bottom bar stays in place between updates so typing is never interrupted.
function bar(c){
  const me=c&&mine(c),t=c&&S.trial?trial(c,S.trial):null,v=t?.by[S.me],juror=t?.jury.some(m=>m.mid===S.me);
  const write=t?juror&&!t.done&&!v?.final:me&&S.tab==='chat'&&!c.solo;
  $('#composer').hidden=!write;$('#sides').hidden=!t;$('#acts').hidden=!!write;
  if(write&&t){$('#s-object').checked=v?.side==='object';$('#s-allow').checked=v?.side==='allow'}
  if(pushes())quiet(write&&!t?c:null);
  $('#msg').placeholder=t?'Make your case':'Message the group';
  $('#acts').innerHTML=!c||write?'':t?`<p class="small">${t.done?'This trial is closed.':!juror?'You joined after this trial started, so you can read it but not vote.':`You finalized your decision: ${v.side==='object'?'Object':'Allow'}.`}</p>`:acts(c);
  $('#bar').hidden=!write&&!$('#acts').innerHTML.trim();
}
function acts(c){
  const me=mine(c),p=phase(c),done=c.kind==='check'&&me&&entries(c).some(e=>e.mid===S.me&&e.date===today(c));
  const main=!me||p==='done'?'':p==='before'?`<button class="go" disabled>Opens ${esc(nice(c.start))}</button>`:c.kind==='check'?`<button class="go" data-act="checkin" ${done?'disabled':''}>${done?'Checked in today':'Check in today'}</button>`:`<button class="go" data-act="log">Log progress</button>`;
  return main+(c.solo?'':`<button data-act="invite">Invite</button>`);
}
export function tick(){document.querySelectorAll('[data-cd]').forEach(e=>{const s=Math.max(0,Math.floor((e.dataset.cd-Date.now())/1000));const v=[Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60];e.querySelectorAll('b').forEach((b,i)=>{if(b.textContent!==String(v[i]))b.textContent=v[i]});if(!s&&!e.dataset.z){e.dataset.z=1;setTimeout(render,1200)}})}
