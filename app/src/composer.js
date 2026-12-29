// The message box in Chat and in trials.
import {$,view} from './dom.js';
import {S} from './state.js';
import {trial} from './rules.js';
import {render} from './render.js';
import {why} from './forms/errors.js';
import {call} from './data.js';

export function show(eid){S.trial=eid;$('#msg').value='';$('#cerr').textContent='';render();view.scrollTop=0}
let sending=false;
$('#composer').addEventListener('submit',async e=>{
  e.preventDefault();if(sending)return;const c=S.ch.find(x=>x.id===S.cur),i=$('#msg'),text=i.value.trim(),eid=S.trial,side=eid?trial(c,eid)?.by[S.me]?.side:'';
  $('#cerr').textContent='';if(!text)return;if(eid&&!side){$('#cerr').textContent='Choose a side first.';return}
  sending=true;i.value='';
  try{await call('send_message',{challenge:c.id,text,entry:eid||null});view.scrollTop=1e9}catch(x){if(!i.value)i.value=text;$('#cerr').textContent=why(x)}finally{sending=false}
});
$('#msg').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();$('#composer').requestSubmit()}});
document.addEventListener('change',async e=>{
  if(e.target.name!=='side')return;const c=S.ch.find(x=>x.id===S.cur),t=trial(c,S.trial);if(!t||t.by[S.me]?.final)return;
  $('#cerr').textContent='';try{await call('choose_side',{entry:t.id,side:e.target.value})}catch(x){$('#cerr').textContent=why(x);render()}
});
