// The Activity tab.
import {esc} from '../dom.js';
import {S} from '../state.js';
import {fmt,nice,shift,today,ymd} from '../dates.js';
import {activity,mine,trial} from '../rules.js';
import {photo} from './chat.js';

// ACTIVITY. Every kind of event has its own icon, colour and label.
const ICON={score:'M6 18 18 6M8 6h10v10',check:'M5 13l5 5 9-11',join:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c.7-4.5 3.5-7 7-7s6.3 2.5 7 7M19 7v7M15.5 10.5h7',left:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c.7-4.5 3.5-7 7-7s6.3 2.5 7 7M15.5 10.5h7',object:'M12 3 2 21h20zM12 9.5v5.5M12 18v.2',no:'M6 6l12 12M18 6 6 18',flag:'M5 22V3h13l-3 4.5 3 4.5H5',crown:'M4 19 2.5 7l5.5 4L12 4l4 7 5.5-4L20 19z',pass:'M6 12l6-6 6 6M6 19l6-6 6 6'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
function feedItem(c,x){
  const time=new Date(x.at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),e=x.e,what=e&&(c.kind==='check'?'Check-in':esc(e.source||'Progress')),me=mine(c);
  const row=(k,ic,label,body,side='',cls='')=>`<li class="panel ev ${k} ${cls}"><span class="ic">${icon(ic)}</span><div><p class="small kind"><b>${label}</b> <span>${esc(time)}</span></p>${body}</div>${side?`<div class="amt">${side}</div>`:''}</li>`;
  const open=l=>`<button class="txt small" data-act="trial" data-id="${esc(e.id)}">${l}</button>`;
  if(x.t==='join')return row('join','join','New member',`<p><b>${esc(x.join)}</b> joined the challenge</p>`,'',x.went?'gone':'');
  if(x.t==='left')return row('left','left','Member left',`<p><b>${esc(x.join)}</b> ${x.verb}</p>`,'','gone');
  if(x.t==='object')return row('object','object','Objection',`<p><b>${esc(x.by)}</b> objected to ${x.of===x.by?'an':esc(x.of)+"'s"} update: ${what}, ${esc(fmt(c,e.amount))}</p>${x.said?`<p class="quote">${esc(x.said.slice(0,220))}</p>`:''}${open(trial(c,e.id).done?'View trial':'Open trial')}`);
  if(x.t==='no'||x.t==='yes')return row(x.t==='no'?'object':'join',x.t==='no'?'no':'check',x.t==='no'?'Voted out':'Allowed',`<p>${esc(x.of)}'s update, ${what}, ${x.t==='no'?'no longer counts':'stands'}</p><p class="small">${x.v.object} object, ${x.v.allow} allow</p>${open('View trial')}`);
  const t=c.solo?null:trial(c,e.id),btn=t?(t.done?'':open('In trial')):e.mid===S.me?`<button class="txt small" data-act="edit-entry" data-id="${esc(e.id)}">Edit</button>`:me&&!c.solo&&!x.went?`<button class="txt small" data-act="object" data-id="${esc(e.id)}">Object</button>`:'';
  const late=e.date&&e.date!==ymd(new Date(x.at))?`<p class="small">For ${esc(nice(e.date))}</p>`:'';
  return row('score',c.kind==='check'?'check':'score',c.kind==='check'?'Check-in':'Score update',`<p>${c.solo?'':`<b>${esc(x.name)}</b>: `}${what}</p>${e.note?`<p class="small">${esc(e.note)}</p>`:''}${late}${x.ev.length?`<p class="wins">${x.ev.map(v=>`<span class="hl">${icon(v.startsWith('Passed')?'pass':v.startsWith('Takes')?'crown':'flag')}${esc(v)}</span>`).join('')}</p>`:''}${photo(e)}`,`<p class="gain">${t?.out?`<s>+${esc(fmt(c,e.amount))}</s>`:'+'+esc(fmt(c,e.amount))}</p>${btn}`,x.went?'gone':'');
}
export function activityTab(c){
  const all=activity(c),l=all.filter(x=>S.flt==='all'||x.grp===S.flt).slice(0,150);let last='';
  const label=k=>k===today()?'Today':k===ymd(shift(new Date(),-1))?'Yesterday':nice(k);
  const pick=c.solo?'':`<div class="flt" role="group" aria-label="Show">${[['all','All'],['score','Scores'],['trial','Objections'],['people','Members']].map(([k,n])=>`<button data-act="flt" data-k="${k}" aria-pressed="${S.flt===k}">${n}</button>`).join('')}</div>`;
  return pick+(l.length?`<ul class="feed">${l.map(x=>{const k=ymd(new Date(x.at)),h=k===last?'':`<li class="dayh"><h2>${esc(label(k))}</h2></li>`;last=k;return h+feedItem(c,x)}).join('')}</ul>`:`<p class="panel">${all.length?'Nothing of this kind yet.':'Nothing here yet. Updates will show up as people log progress.'}</p>`);
}
