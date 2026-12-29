// An open challenge: heading, tabs and the Rules tab.
import {HOMEBTN,esc} from '../dom.js';
import {S} from '../state.js';
import {ends,fmt,nice} from '../dates.js';
import {askers,board,canEdit,chat,dueText,goals,mine,pending,phase,schedText,unread,updated} from '../rules.js';
import {activityTab} from './activity.js';
import {count,lanes} from './leaderboard.js';
import {cpic,picUrl,plain} from '../people.js';
import {messages} from './chat.js';

// Who is asking to join. Only the person running the challenge sees it, and only when someone is waiting.
const door=c=>{const l=askers(c);return l.length?`<section class="panel"><h2>Asking to join</h2><ul class="list door">${l.map(r=>`<li>${plain(r.mid,r.name)}<div><p><b>${esc(r.name)}</b></p><div class="row"><button class="go" data-act="let-in" data-id="${esc(r.mid)}">Let in</button><button data-act="decline" data-id="${esc(r.mid)}">Decline</button></div></div></li>`).join('')}</ul></section>`:''};
export function one(c){
  const me=mine(c),p=phase(c),b=board(c),my=b.find(x=>x.mid===S.me);let body='';
  if(S.tab==='board'){
    let bits=[];
    if(me&&p==='on'){
      const i=b.indexOf(my),ahead=b.slice(0,i).reverse().find(x=>!x.left&&x.sum>my.sum),next=goals(c).find(m=>m.at>my.sum);
      if(!updated(c,S.me)&&dueText(c))bits.push(`Your ${dueText(c)==='today'?'':'next '}update is due ${dueText(c)}.`);
      if(ahead)bits.push(`${fmt(c,ahead.sum-my.sum)} behind ${ahead.name}.`);
      if(next)bits.push(`${fmt(c,next.at-my.sum)} to ${next.label||'your next milestone'}.`);
      if(c.goal>my.sum&&c.kind!=='check'){const w=Math.max(1,(ends(c)-Date.now())/6048e5),q=(c.goal-my.sum)/w;bits.push(`Reaching the goal takes about ${fmt(c,c.kind==='money'?Math.ceil(q):Math.ceil(q*10)/10)} a week.`)}
    }
    body=door(c)+lanes(c)+(bits.length?`<div class="panel" style="margin-top:20px"><h2>Your next move</h2>${bits.map(x=>`<p style="margin-top:8px">${esc(x)}</p>`).join('')}</div>`:'');
  }else if(S.tab==='feed'){
    body=activityTab(c);
  }else if(S.tab==='chat'){
    const l=chat(c);body=l.length?messages(c,l):'<p>No messages yet.</p>';
  }else{
    const g=goals(c);
    body=`<section class="panel"><h2>Rules</h2>${c.rules?.length?`<ol class="rules">${c.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>`:`<p style="margin-top:10px">No rules set yet.</p>`}</section>
    <section class="panel"><h2>Milestones</h2>${g.length?`<ul class="list">${g.map(m=>{const who=b.filter(x=>x.sum>=m.at).map(x=>x.name);return`<li><div><p>${esc(m.label||'Milestone')}</p><p class="small">${who.length?(c.solo?'Reached':'Reached by '+esc(who.join(', '))):'Not reached yet'}</p></div><span class="num">${esc(fmt(c,m.at))}</span></li>`}).join('')}</ul>`:`<p style="margin-top:10px">No milestones set yet.</p>`}</section>
    <section class="panel"><h2>Schedule</h2><p style="margin-top:10px">${esc(nice(c.start))} to ${esc(nice(c.end))}. ${esc(schedText(c))}</p></section>
    <div class="row">${canEdit(c)?`<button data-act="edit" data-id="${esc(c.id)}">Edit challenge</button>`:''}${me&&!c.solo?`<button data-act="rename">Change my name</button><button data-act="leave">Leave</button>`:''}</div>`;
  }
  const n=me?pending(c):[],u=me&&!c.solo&&S.tab!=='chat'?unread(c):0;
  return`<main class="wrap">${HOMEBTN}<div class="ttl">${picUrl(c.pic)?cpic(c):''}<h1>${esc(c.title)}</h1></div>${count(c)}
  <div class="tabs" role="tablist">${[['board',c.solo?'Progress':'Leaderboard'],['feed','Activity'],...(c.solo?[]:[['chat','Chat'+(u?` (${u})`:'')]]),['rules','Rules']].map(([k,n])=>`<button role="tab" aria-selected="${S.tab===k}" data-act="tab" data-k="${k}">${n}</button>`).join('')}</div>${n.length?`<p class="note"><span class="hl">${n.length===1?'An update is in trial and needs your decision.':n.length+' updates are in trial and need your decision.'}</span> <button class="txt" data-act="trial" data-id="${esc(n[0].id)}">Open trial</button></p>`:''}${body}</main>`;
}
