// The Leaderboard tab, or Progress when alone, and the countdown.
import {esc} from '../dom.js';
import {S} from '../state.js';
import {begins,ends,fmt,nice} from '../dates.js';
import {board,canEdit,entries,phase,trial,updated,weekly,wentText} from '../rules.js';
import {plain} from '../people.js';

export function lanes(c){
  const b=board(c),on=phase(c)==='on';
  if(!b.length)return'<p>Nobody has joined yet.</p>';
  const run=canEdit(c),ctl=m=>!run||m.mid===S.me||m.deleted?'':!m.left?`<button class="txt small" data-act="manage" data-id="${esc(m.mid)}" aria-label="Manage ${esc(m.name)}">Manage</button>`:m.out==='banned'?`<button class="txt small" data-act="unban" data-id="${esc(m.mid)}">Unban</button>`:'';
  const top=b.find(m=>!m.left)?.sum||0,bar=(v,of)=>`<span class="prog"><i style="width:${of>0?Math.min(100,v/of*100):0}%"></i></span>`;
  if(c.solo)return`<div class="panel solo"><p>Total so far</p><p class="big">${esc(fmt(c,b[0].sum))}</p>${c.goal?`<p>of ${esc(fmt(c,c.goal))}</p>${bar(b[0].sum,c.goal)}`:''}</div>`;
  return`<ol class="board">${b.map(m=>{const st=m.left?wentText(m):entries(c).some(e=>e.mid===m.mid&&trial(c,e.id)&&!trial(c,e.id).done)?'Has an update in trial':weekly(c)&&on?(updated(c,m.mid)?'Up to date':'Update not in yet'):'';
    return`<li class="panel ${m.left?'gone':''} ${!m.left&&m.pos===1&&m.sum>0?'lead':''}"><span class="pos ${String(m.pos).length>1?'wide':''}">${m.left?'-':m.pos}</span>${plain(m.mid,m.name)}<div class="who"><p class="nm">${esc(m.name)}${m.mid===S.me?' (you)':''}</p><p class="score ${fmt(c,m.sum).length>10?'long':''}">${esc(fmt(c,m.sum))}</p>${st?`<p class="small">${esc(st)}</p>`:''}</div>${ctl(m)}${bar(m.sum,Math.max(c.goal||0,top))}</li>`}).join('')}</ol>`;
}
export const count=c=>{const p=phase(c);if(p==='done')return`<p>Finished ${esc(nice(c.end))}</p>`;const t=p==='before'?begins(c,c.start):ends(c);return`<p class="small">${p==='before'?'Starts in':'Time left'}</p><div class="cd" data-cd="${t}">${['days','hours','min','sec'].map(u=>`<span><b>0</b>${u}</span>`).join('')}</div>`};
export const short=c=>{const p=phase(c);if(p==='done')return'Finished';const n=Math.ceil(((p==='before'?begins(c,c.start):ends(c))-Date.now())/864e5);return(p==='before'?'Starts in ':'')+n+(n===1?' day':' days')+(p==='on'?' left':'')};
