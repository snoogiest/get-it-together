import {$,app,dlg,homeEl,introEl,view,world} from './dom.js';
import {centre,centreHome} from './render.js';
import {resetNew} from './forms/create.js';
import {S} from './state.js';

export const calm=matchMedia('(prefers-reduced-motion:reduce)'),SPOT={start:[0,0],home:[0,1],app:[1,1]};
export let at='start',moving=false,trip=0;
const cam=(x,y)=>{world.style.setProperty('--x',x);world.style.setProperty('--y',y)};
export const reach=()=>{introEl.inert=at!=='start';homeEl.inert=at!=='home';app.inert=at!=='app'};
const clearIntro=()=>introEl.classList.remove('play');
function playIntro(d){clearIntro();void introEl.offsetWidth;introEl.style.setProperty('--d',d+'s');introEl.classList.add('play')}
export function travel(to,now){
  const n=++trip,from=at;at=to;moving=true;now=now||calm.matches;
  world.classList.toggle('glide',!now);cam(...SPOT[to]);reach();
  if(to==='start'&&from!=='start')playIntro(now?0:.6);
  setTimeout(()=>{
    if(n!==trip)return;moving=false;world.classList.remove('glide');
    if(at!=='app'&&!S.cur){view.innerHTML='';$('#bar').hidden=true;}
    if(at==='app'&&S.wipe){S.wipe=false;resetNew();homeEl.scrollTop=0}
    if(at!=='start')clearIntro();
    if(!dlg.open&&at!=='start'&&!(at==='app'?app:homeEl).contains(document.activeElement))(at==='app'?view:homeEl).focus({preventScroll:true});
  },now?0:1020);
}
new ResizeObserver(()=>centreHome()).observe($('#start .wrap'));new ResizeObserver(()=>{centreHome(true);if(S.cur)centre()}).observe($('#window'));new ResizeObserver(()=>{if(S.cur)centre()}).observe(view);
for(const e of[homeEl,view])e.addEventListener('scroll',()=>e.classList.toggle('scrolled',e.scrollTop>6),{passive:true});
// Start and home snap to each other: down leaves start, and up from the very top of home returns to it.
const free=()=>!moving&&!dlg.open&&at!=='app',top=()=>homeEl.scrollTop<=0;
let wheelAt=0,fromTop=false;
addEventListener('wheel',e=>{
  // A scroll that was already under way doesn't count, so coasting up to the top of home stops there.
  const t=performance.now();if(t-wheelAt>180)fromTop=!moving&&top();wheelAt=t;
  if(!free()||e.ctrlKey)return;
  if(at==='start'&&e.deltaY>3)travel('home');
  else if(at==='home'&&e.deltaY<-3&&fromTop&&top()&&!(e.target.closest?.('textarea')?.scrollTop>0))travel('start');
},{passive:true});
addEventListener('keydown',e=>{
  if(!free()||e.target.closest?.('input,select,textarea'))return;
  if(at==='start'&&(['ArrowDown','PageDown','End'].includes(e.key)||e.key===' '&&e.target===document.body)){e.preventDefault();travel('home')}
  else if(at==='home'&&top()&&['ArrowUp','PageUp'].includes(e.key)){e.preventDefault();travel('start')}
});
// Touch: the canvas follows the finger, then finishes the move or settles back.
let grab=null;
const win=$('#window');
win.addEventListener('touchstart',e=>{grab=free()&&e.touches.length===1&&(at==='start'||top())?{x:e.touches[0].clientX,y:e.touches[0].clientY,on:false}:null},{passive:true});
win.addEventListener('touchmove',e=>{
  if(!grab||moving)return;const dy=e.touches[0].clientY-grab.y,dx=e.touches[0].clientX-grab.x,want=at==='start'?-dy:dy;
  if(!grab.on){if(Math.abs(dy)<6&&Math.abs(dx)<6)return;if(want<=0||Math.abs(dx)>Math.abs(dy)){if(at==='home')grab=null;return}grab.on=true;if(at==='home')clearIntro()}
  if(e.cancelable)e.preventDefault();const p=Math.min(1,Math.max(0,want/win.clientHeight));cam(0,at==='start'?p:1-p);grab.d=want;
},{passive:false});
for(const t of['touchend','touchcancel'])win.addEventListener(t,()=>{
  const g=grab;grab=null;if(!g?.on||moving)return;
  if(g.d>45)travel(at==='start'?'home':'start');else travel(at);
});
