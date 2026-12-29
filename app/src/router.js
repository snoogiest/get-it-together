// The address decides what is open: #c- and an id is a challenge, #j- and a code is an invite link.
import {$,view} from './dom.js';
import {S} from './state.js';
import {render} from './render.js';
import {travel} from './camera.js';
import {say} from './toast.js';
import {tryCode} from './forms/create.js';
import {why} from './forms/errors.js';

export const hashOf=()=>location.hash.match(/^#c-([a-z0-9-]+)$/)?.[1]||null;
export function go(h){location.hash=h;route()}
function route(){const n=hashOf();if(n!==S.cur){S.cur=n;S.tab='board';S.trial=null;S.flt='all';$('#msg').value='';render();if(n)view.scrollTop=0;travel(n?'app':'home')}else render()}
// Someone opened an invite link: take them home and show the challenge's rules.
export async function invited(){
  const code=location.hash.match(/^#j-([A-Za-z0-9]+)$/)?.[1];if(!code)return;
  history.replaceState(null,'',location.pathname+location.search);travel('home',true);
  try{const no=await tryCode(code);if(no)say(no)}catch(e){console.error(e);say(why(e))}
}
addEventListener('hashchange',()=>{if(/^#j-/.test(location.hash)){S.cur=null;S.trial=null;render();invited()}else route()});
