// The short message at the top of the screen.
import {$} from './dom.js';

let tt;export const say=t=>{const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,4500)};
