// A challenge on the home screen.
import {esc} from '../dom.js';
import {S} from '../state.js';
import {fmt} from '../dates.js';
import {askers,board,dueText,goals,members,pending,phase,unread,updated} from '../rules.js';
import {short} from './leaderboard.js';
import {cpic} from '../people.js';

// A challenge I asked to join.
export const waitCard=r=>`<div class="goalcard panel"><p><b>${esc(r.title)}</b></p><p class="small" style="margin-top:10px">Waiting to be let in.</p><button class="txt small" data-act="cancel-ask" data-id="${esc(r.cid)}">Cancel request</button></div>`;
export function hubCard(c){
  const b=board(c),my=b.find(m=>m.mid===S.me),next=goals(c).find(m=>m.at>my.sum),n=pending(c).length,q=askers(c).length,u=c.solo?0:unread(c);
  const todo=[q?`${q} ${q===1?'person is':'people are'} asking to join`:'',n?`${n} ${n===1?'trial needs':'trials need'} your decision`:'',u?`${u} new ${u===1?'message':'messages'}`:'',phase(c)==='on'&&!updated(c,S.me)&&dueText(c)?`Update due ${dueText(c)}`:''].filter(Boolean);
  const top=c.goal||next?.at||0,pct=top?Math.min(100,my.sum/top*100):0;
  return`<div class="goalcard panel"><button class="open" data-act="open" data-id="${esc(c.id)}">${cpic(c)}<span class="tx"><span class="t">${esc(c.title)}</span><span class="stat"><b>${esc(fmt(c,my.sum))}</b>${c.goal?` of ${esc(fmt(c,c.goal))}`:''}</span>${c.solo?'':`<span>Number <b>${my.pos}</b> of ${members(c).length}</span>`}${top?`<span class="prog"><i style="width:${pct}%"></i></span>`:''}${next?`<span class="small">${esc(fmt(c,next.at-my.sum)+' to '+(next.label||'your next milestone'))}</span>`:''}<span class="small">${esc(short(c))}</span>${todo.map(t=>`<span class="small"><span class="hl">${esc(t)}</span></span>`).join('')}</span></button></div>`;
}
