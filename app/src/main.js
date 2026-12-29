// Starts the app: connects storage, then keeps the screen up to date.
import {S} from './state.js';
import {connect,refresh} from './data.js';
import {today} from './dates.js';
import {applyLook} from './look.js';
import {render,tick} from './render.js';
import {reach,travel} from './camera.js';
import {news,heard} from './notices.js';
import {hashOf,invited} from './router.js';
// These two only listen for clicks and typing.
import './clicks.js';
import './composer.js';

async function start(){
  applyLook();
  S.cur=hashOf();if(S.cur)travel('app',true);else reach();
  render();
  const slow=setTimeout(()=>{S.err="Can't reach your challenges yet. Still trying.";render()},12000);
  for(;;){
    try{await connect(()=>{news();heard();render()});await refresh();break}
    catch(e){console.error(e);await new Promise(r=>setTimeout(r,5000))}
  }
  clearTimeout(slow);invited();
}
let clockWas=Date.now(),dayWas=today();
setInterval(()=>{const n=Date.now(),o=clockWas;clockWas=n;if(S.tri.some(t=>t.due>o&&t.due<=n)||dayWas!==today()){dayWas=today();render()}else tick()},1000);
start();
