// The rules: members, positions, trials, milestones and update schedules. No HTML in here.
import {DAYS,begins,day,fmt,nth,shift,today,ymd} from './dates.js';
import {S,store} from './state.js';

export const codeOf=c=>String(c.code||c.id).toUpperCase();
export const phase=c=>{const t=today(c);return t<c.start?'before':t<=c.end?'on':'done'};
// everyone = all who ever joined; members = those still in. People who leave are marked, never removed.
export const everyone=c=>S.mem.filter(m=>m.cid===c.id);
export const members=c=>everyone(c).filter(m=>!m.left);
export const wentText=m=>(m.deleted?'Account deleted':m.out?'Removed from the group':'Left the group')+(m.leftPos?`, was number ${m.leftPos}`:'');
export const entries=c=>S.ent.filter(e=>e.cid===c.id);
export const mine=c=>members(c).find(m=>m.mid===S.me);
// The creator runs the challenge. If they leave, it passes to whoever has been in it longest.
const lead=c=>{const l=members(c);return l.some(m=>m.mid===c.by)?c.by:[...l].sort((a,b)=>(a.joined||0)-(b.joined||0))[0]?.mid};
export const canEdit=c=>lead(c)===S.me;
// People asking to join a challenge I run.
export const askers=c=>canEdit(c)?S.req.filter(r=>r.cid===c.id&&r.mid!==S.me):[];
// Trials. Everyone who was in the group when the objection was made has a say.
// It closes when all of them have finalized, or when the next update day arrives, with the votes cast so far.
// It always lasts at least 24 hours unless everyone finalizes. With no update schedule it closes after 7 days. More Object than Allow removes the update; a tie keeps it.
// The server decides this when a trial opens; here it is only for telling people beforehand.
export const trialDue=(c,at)=>{const d=nextDue(c,shift(day(today(c,at)),1));return d?Math.max(at+864e5,begins(c,ymd(d))):at+6048e5};
export function trial(c,eid){
  const t=S.tri.find(x=>x.id===eid);if(!t)return null;
  const votes=S.vot.filter(v=>v.eid===eid),by=Object.fromEntries(votes.map(v=>[v.mid,v]));
  const jury=members(c).filter(m=>(m.joined||0)<=t.at),waiting=jury.filter(m=>!by[m.mid]?.final);
  const object=votes.filter(v=>v.side==='object').length,allow=votes.filter(v=>v.side==='allow').length,due=t.due,done=!waiting.length||Date.now()>=due;
  return{...t,by,jury,waiting,object,allow,due,done,out:done&&object>allow};
}
const counted=c=>entries(c).filter(e=>!trial(c,e.id)?.out);
export const pending=c=>entries(c).filter(e=>{const t=trial(c,e.id);return t&&!t.done&&t.waiting.some(m=>m.mid===S.me)});
export const chat=c=>S.msg.filter(m=>m.cid===c.id&&!m.eid);
export const muted=c=>S.mut.find(m=>m.cid===c.id&&m.until>Date.now());
export const unread=c=>{const t=Math.max(Number(store.get('rr-seen-'+c.id))||0,mine(c)?.joined||0);return chat(c).filter(m=>m.mid!==S.me&&m.at>t).length};
export function board(c){
  const t={};counted(c).forEach(e=>{const r=t[e.mid]??={sum:0,at:0};r.sum+=Number(e.amount)||0;r.at=Math.max(r.at,e.at||0)});
  const r=everyone(c).map(m=>({...m,sum:t[m.mid]?.sum||0,at:t[m.mid]?.at||0})).sort((a,b)=>b.sum-a.sum||a.at-b.at||(a.joined||0)-(b.joined||0));
  // Only people still in the group take up a position.
  const on=r.filter(x=>!x.left);on.forEach((x,i)=>x.pos=i&&on[i-1].sum===x.sum?on[i-1].pos:i+1);r.forEach(x=>{if(x.left)x.pos=x.leftPos||'-'});return r;
}
export function goals(c){const g=(c.milestones||[]).filter(m=>m.at>0).map(m=>({...m}));if(c.goal>0&&!g.some(m=>m.at===c.goal))g.push({at:c.goal,label:'Goal'});return g.sort((a,b)=>a.at-b.at)}
// The activity feed is worked out from the entries, so edits and deletions correct it.
export function feed(c){
  const names=Object.fromEntries(everyone(c).map(m=>[m.mid,m.name])),went=Object.fromEntries(everyone(c).map(m=>[m.mid,m.left||0])),tot={},out=[],howOf=m=>m.deleted?'deleted':m.out?'removed':'left';
  everyone(c).forEach(m=>{tot[m.mid]=0;out.push({at:m.joined||0,join:m.name,mid:m.mid,key:'j-'+m.mid,how:'joined',verb:'joined',went:m.left});if(m.left)out.push({at:m.left,join:m.name,mid:m.mid,key:'l-'+m.mid,how:howOf(m),verb:{deleted:'deleted their account',removed:'was removed from the group',left:'left the group'}[howOf(m)],went:m.left})});
  entries(c).filter(e=>e.mid in names).sort((a,b)=>a.at-b.at).forEach(e=>{
    const a=tot[e.mid],b=a+(trial(c,e.id)?.out?0:Number(e.amount)||0),ev=[];tot[e.mid]=b;
    const others=Object.entries(tot).filter(([k,v])=>k!==e.mid&&v>0&&!(went[k]&&went[k]<=e.at)),top=Math.max(0,...others.map(o=>o[1]));
    const passed=others.filter(([,v])=>a<=v&&v<b).map(([k])=>k),got=goals(c).filter(m=>a<m.at&&b>=m.at).pop();
    if(b>a&&passed.length)ev.push('Passed '+passed.map(k=>names[k]).join(', '));
    if(top&&a<=top&&b>top)ev.push('Takes the lead');
    goals(c).filter(m=>a<m.at&&b>=m.at).forEach(m=>ev.push('Reached '+fmt(c,m.at)+(m.label?': '+m.label:'')));
    out.push({at:e.at,e,mid:e.mid,key:'a-'+e.id,passed:b>a?passed:[],reached:got?'Reached '+(got.label||fmt(c,got.at)):'',name:names[e.mid],ev,went:went[e.mid]});
  });
  return out.sort((a,b)=>b.at-a.at);
}
// Update schedule: any time, a weekday, a day of the month, or every so many days from the start date.
// Day 31 means the last day of the month; shorter months use their last day.
export const sched=c=>c.sched;
export const weekly=c=>sched(c).t!=='any';
const dayNo=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5;
function isDue(c,d){
  const{t,d:n}=sched(c);
  if(t==='week')return d.getDay()===n;
  if(t==='month')return d.getDate()===Math.min(n,new Date(d.getFullYear(),d.getMonth()+1,0).getDate());
  if(t==='days'){const k=dayNo(d)-dayNo(day(c.start));return k>0&&k%n===0}
  return false;
}
// First update day from the given date on, or null.
function nextDue(c,from){if(!weekly(c))return null;for(let i=0;i<800;i++){const d=shift(from,i);if(isDue(c,d))return d}return null}
const memo=new Map();
// A round opens the day after an update day and closes at the end of the next one.
function roundStart(c){
  const k=[c.id,today(c),c.start,JSON.stringify(sched(c))].join();if(memo.has(k))return memo.get(k);
  const s=day(c.start),now=day(today(c));let v=begins(c,c.start);for(let i=1;i<800;i++){const d=shift(now,-i);if(d<s)break;if(isDue(c,d)){v=begins(c,ymd(shift(d,1)));break}}
  memo.set(k,v);return v;
}
export const schedText=c=>{const{t,d}=sched(c);return t==='week'?`Updates are due every ${DAYS[d]}.`:t==='month'?`Updates are due on the ${d>30?'last day':nth(d)} of every month.`:t==='days'?`Updates are due every ${d===1?'day':d+' days'}.`:'Log progress any time.'};
export const dueText=c=>{const d=nextDue(c,day(today(c)));return!d||ymd(d)>c.end?'':ymd(d)===today(c)?'today':d.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})};
export const updated=(c,mid)=>entries(c).some(e=>e.mid===mid&&e.at>=roundStart(c));
export function activity(c){
  const nm=id=>everyone(c).find(m=>m.mid===id)?.name||'Former member',out=[];
  for(const x of feed(c)){
    if(!x.join)out.push({...x,t:'score',grp:'score'});
    else if(!c.solo)out.push({...x,t:x.how==='joined'?'join':'left',grp:'people'});
  }
  if(!c.solo)for(const e of entries(c)){
    const t=trial(c,e.id);if(!t)continue;
    const said=S.msg.filter(m=>m.eid===e.id&&m.mid===t.by0).sort((a,b)=>a.at-b.at)[0]?.text||'';
    out.push({at:t.at,t:'object',grp:'trial',e,by:nm(t.by0),of:nm(e.mid),said});
    if(t.done)out.push({at:t.waiting.length?t.due:Math.max(t.at,...Object.values(t.by).map(v=>v.at||0)),t:t.out?'no':'yes',grp:'trial',e,of:nm(e.mid),v:t});
  }
  return out.sort((a,b)=>b.at-a.at);
}
