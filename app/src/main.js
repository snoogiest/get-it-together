// Starts the app: connects storage, then keeps the screen up to date.
import {S} from './state.js';
import {connect,refresh} from './data.js';
import {today} from './dates.js';
import {applyLook} from './look.js';
import {render,tick} from './render.js';
import {reach,travel} from './camera.js';
import {news,heard} from './notices.js';
import {startPush} from './push.js';
import {hashOf,invited,opened,toEnd} from './router.js';
import {cameBack,welcomeBack} from './forms/signin.js';
// These two only listen for clicks and typing.
import './clicks.js';
import './install.js';
import './composer.js';

async function start(){
  applyLook();
  opened();if(S.cur)travel('app',true);else reach();
  render();
  let back=null;const slow=setTimeout(()=>{S.err="Can't reach your challenges yet. Still trying.";render()},12000);
  for(;;){
    try{await connect(()=>{news();heard();render();toEnd()});
      // Apple and Google bring people back to the front page, so return them to where they were.
      if(!back&&(back=cameBack())){if(back.hash)history.replaceState(null,'',location.pathname+back.hash);S.cur=hashOf();travel(S.cur?'app':'home',true)}
      await refresh();break}
    catch(e){console.error(e);await new Promise(r=>setTimeout(r,5000))}
  }
  clearTimeout(slow);invited();welcomeBack(back);startPush().then(render).catch(console.error);
}
let clockWas=Date.now(),dayWas=today();
setInterval(()=>{const n=Date.now(),o=clockWas;clockWas=n;if(S.tri.some(t=>t.due>o&&t.due<=n)||S.mut.some(m=>m.until>o&&m.until<=n)||dayWas!==today()){dayWas=today();render()}else tick()},1000);
start();
