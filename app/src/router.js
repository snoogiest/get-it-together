// The address decides what is open: #c- and an id is a challenge, #j- and a code is an invite link.
import {offer} from './push.js';
import {$,dlg,view} from './dom.js';
import {S} from './state.js';
import {render} from './render.js';
import {travel} from './camera.js';
import {say} from './toast.js';
import {tryCode} from './forms/create.js';
import {close} from './forms/dialog.js';
import {why} from './forms/errors.js';

export const hashOf=()=>location.hash.match(/^#c-([a-z0-9-]+)$/)?.[1]||null;
// A tapped notification can also say where in the challenge: #c-id/chat, or #c-id/t- and an update in trial.
export function opened(){
  const m=location.hash.match(/^(#c-[a-z0-9-]+)\/(?:(chat)|t-([a-z0-9-]+))$/);if(m)history.replaceState(null,'',m[1]);
  const n=hashOf(),moved=n!==S.cur;if(moved){S.cur=n;S.tab='board';S.trial=null;S.flt='all'}
  if(m){S.tab=m[2]?'chat':'feed';S.trial=m[3]||null;S.end=!!m[2]}return{moved,deep:!!m};
}
export const toEnd=()=>{if(S.end&&S.loaded&&S.cur){S.end=false;view.scrollTop=1e9}};
export function hear(h){if(dlg.open)close();go(h)}
export function go(h){location.hash=h;route()}
function route(){const{moved,deep}=opened();if(moved||deep){$('#msg').value='';$('#cerr').textContent=''}render();if((moved||deep)&&S.cur)view.scrollTop=0;if(moved)travel(S.cur?'app':'home');toEnd();offer()}
// Someone opened an invite link: take them home and show the challenge's rules.
export async function invited(){
  const code=location.hash.match(/^#j-([A-Za-z0-9]+)$/)?.[1];if(!code)return;
  history.replaceState(null,'',location.pathname+location.search);travel('home',true);
  try{const no=await tryCode(code);if(no)say(no)}catch(e){console.error(e);say(why(e))}
}
addEventListener('hashchange',()=>{if(/^#j-/.test(location.hash)){S.cur=null;S.trial=null;render();invited()}else route()});
