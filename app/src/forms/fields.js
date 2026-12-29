// Fields shared by the create form and the edit pop-up.
import {$,esc} from '../dom.js';
import {DAYS,nth,today} from '../dates.js';
import {entries,sched} from '../rules.js';
import {flow} from './create.js';
import {picField} from './pictures.js';

export const val=i=>$('#'+i)?.value.trim()??'';
export const foot=(ok,del)=>`<p class="err" id="ferr" role="alert"></p><div class="row" style="margin-top:14px"><button class="go" type="submit">${ok}</button><button type="button" data-act="close">Cancel</button>${del?`<button type="button" class="txt" data-act="${del[0]}" style="margin-left:auto">${del[1]}</button>`:''}</div>`;
export const step=(i,on)=>{const e=$(i);if(e.hidden===on)e.hidden=!on};
// The same option fields serve a new challenge (ids n-...) and an edit (ids f-...).
export function fields(p,e){
  const kind=e?.kind||'money',q=e?sched(e):{t:'any',d:0},is=(a,b)=>a===b?'selected':'',ms=(e?.milestones||[]).map(m=>m.at+(m.label?', '+m.label:'')).join('\n');
  return`<label>What are you counting?<select id="${p}kind" ${e&&entries(e).length?'disabled':''}>${[['money','Money ($)'],['count','A number (books, miles, pounds)'],['check','Days done (daily check-in)']].map(([k,n])=>`<option value="${k}" ${k===kind?'selected':''}>${n}</option>`).join('')}</select></label>
  <label id="${p}unitl" ${kind==='count'?'':'hidden'}>Unit<input id="${p}unit" maxlength="16" placeholder="books" value="${esc(e?.unit||'')}"></label>
  <div class="two dates"><label>Starts<input id="${p}start" type="date" required value="${esc(e?.start||today())}"></label><label>Ends<input id="${p}end" type="date" required value="${esc(e?.end||'')}"></label></div>
  <label>Goal (optional)<input id="${p}goal" type="number" inputmode="decimal" min="0" step="any" value="${esc(e?.goal||'')}"></label>
  <label>Rules (optional, one per line)<textarea id="${p}rules" maxlength="4000">${esc((e?.rules||[]).join('\n'))}</textarea></label>
  <label>Milestones (optional, one per line: a number, then a name)<textarea id="${p}ms" placeholder="1000, First thousand">${esc(ms)}</textarea></label>
  <label>When are updates due?<select id="${p}ft">${[['any','Any time'],['week','Every week'],['month','Every month'],['days','Every so many days']].map(([k,n])=>`<option value="${k}" ${is(k,q.t)}>${n}</option>`).join('')}</select></label>
  <label id="${p}fwl">Day of the week<select id="${p}fw">${DAYS.map((d,i)=>`<option value="${i}" ${is(i,q.t==='week'?q.d:0)}>${d}</option>`).join('')}</select></label>
  <label id="${p}fml">Day of the month<select id="${p}fm">${Array.from({length:31},(_,i)=>`<option value="${i+1}" ${is(i+1,q.t==='month'?q.d:1)}>${i===30?'Last day':nth(i+1)}</option>`).join('')}</select></label>
  <label id="${p}fnl">Number of days between updates<input id="${p}fn" type="number" inputmode="numeric" min="1" max="365" step="1" value="${q.t==='days'?q.d:14}"></label>
  ${picField(p+'pic','Challenge picture (optional)',e?.pic)}`;
}
// Show only the fields that apply to what is picked.
export function sync(p){
  if(!$('#'+p+'kind'))return;$('#'+p+'unitl').hidden=val(p+'kind')!=='count';
  const t=val(p+'ft');$('#'+p+'fwl').hidden=t!=='week';$('#'+p+'fml').hidden=t!=='month';$('#'+p+'fnl').hidden=t!=='days';
}
export function readFields(p){
  const start=val(p+'start'),end=val(p+'end'),kind=val(p+'kind');if(!start||!end)bad('Choose a start and end date.');if(end<start)bad('The end date is before the start date.');
  const milestones=val(p+'ms').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const m=l.match(/^\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?:[,:–-]\s*|\s+|$)(.*)$/);if(!m)bad('Start each milestone with a number. Check: '+l);return{at:Number(m[1].replace(/,/g,'')),label:m[2].trim().slice(0,50)}});
  const ft=val(p+'ft'),fd=ft==='any'?0:Number(val(p+{week:'fw',month:'fm',days:'fn'}[ft]));if(ft==='days'&&!(Number.isInteger(fd)&&fd>=1&&fd<=365))bad('Enter 1 to 365 days between updates.');
  return{kind,unit:kind==='count'?val(p+'unit'):'',start,end,goal:Number(val(p+'goal'))||0,rules:val(p+'rules').split('\n').map(x=>x.trim()).filter(Boolean),milestones,sched:{t:ft,d:fd}};
}
// Opening flow: title, then alone or with others, then the rest of the options.
document.addEventListener('change',e=>{const m=e.target.id.match(/^([fn]-)(kind|ft)$/);if(m)sync(m[1]);if(e.target.name==='who')flow()});
export const bad=m=>{const e=new Error(m);e.user=m;throw e};
