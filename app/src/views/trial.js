// A trial.
import {HOMEBTN,esc} from '../dom.js';
import {S} from '../state.js';
import {fmt,nice} from '../dates.js';
import {everyone,trial} from '../rules.js';
import {messages,photo} from './chat.js';

export function court(c){
  const t=trial(c,S.trial),e=S.ent.find(x=>x.id===S.trial),nm=id=>everyone(c).find(m=>m.mid===id)?.name||'Former member';
  if(!e)return`<main class="wrap">${HOMEBTN}<button class="txt" data-act="untrial">Back</button><h1>This update was removed</h1></main>`;
  const status=t.done?(t.out?'Not allowed. This update no longer counts.':t.object===t.allow?'Tied vote. The update stands.':'Allowed. The update stands.'):`In trial. Waiting on ${t.waiting.map(m=>m.mid===S.me?'you':m.name).join(', ')} to finalize.`;
  return`<main class="wrap">${HOMEBTN}<button class="txt" data-act="untrial">Back</button><h1>Trial</h1>
  <section class="panel" style="margin-top:16px"><p>${esc(nm(e.mid))}: ${c.kind==='check'?'checked in':esc(e.source||'logged progress')}, <span class="num">${esc(fmt(c,e.amount))}</span></p>${e.note?`<p class="small">${esc(e.note)}</p>`:''}<p class="small">For ${esc(nice(e.date))}. Objection by ${esc(nm(t.by0))}.</p>${photo(e)}
  <p style="margin-top:16px"><b>${esc(status)}</b></p>
  ${t.done?'':`<p class="small">If someone hasn't finalized by ${esc(new Date(t.due).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}))}, the votes so far decide it.</p>`}
  <div class="two" style="margin-top:12px"><p class="side object">Object: <b class="num">${t.object}</b></p><p class="side allow">Allow: <b class="num">${t.allow}</b></p></div>
  </section><details class="panel"><summary>Who has decided</summary><ul class="list">${[...t.jury,...everyone(c).filter(m=>m.left&&t.by[m.mid])].map(m=>{const v=t.by[m.mid];return`<li class="${m.left?'gone':''}"><p>${esc(m.name)}${m.left?' (left)':''}</p><span class="small">${v?(v.side==='object'?'Object':'Allow')+(v.final?', final':m.left||t.done?'':', still deciding'):'No vote yet'}</span></li>`}).join('')}</ul></details>
  ${c.rules?.length?`<details class="panel"><summary>Challenge rules</summary><ol class="rules">${c.rules.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></details>`:''}
  <h2 style="margin:20px 0 6px">Arguments</h2>${messages(c,S.msg.filter(m=>m.eid===e.id))}</main>`;
}
