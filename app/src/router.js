// The address decides which challenge is open.
import {$,view} from './dom.js';
import {S} from './state.js';
import {render} from './render.js';
import {travel} from './camera.js';

export function go(h){location.hash=h;route()}
function route(){const m=location.hash.match(/^#c-([a-z0-9]+)$/),n=m?m[1]:null;if(n!==S.cur){S.cur=n;S.tab='board';S.trial=null;S.flt='all';$('#msg').value='';render();if(n)view.scrollTop=0;travel(n?'app':'home')}else render()}
addEventListener('hashchange',route);
