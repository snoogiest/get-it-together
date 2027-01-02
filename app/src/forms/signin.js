// The sign-in pop-ups. Adding a way to sign in keeps a guest's account; signing in opens one made earlier.
import {$,dlg,esc,loader} from '../dom.js';
import {S} from '../state.js';
import {cameBack,keepWith,keepWithCode,sendCode,signInWith,signInWithCode,signOut} from '../data.js';
import {say} from '../toast.js';
import {mine} from '../rules.js';
import {pushOff} from '../push.js';
import {bad,foot,val} from './fields.js';
import {why} from './errors.js';
import {close,open} from './dialog.js';

const NAME={apple:'Apple',google:'Google',email:'email'};
// Apple's and Google's own marks, which their rules ask for.
const MARK={
  apple:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>',
  google:'<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/><path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"/><path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z"/><path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"/></svg>',
  email:''};
const ways=()=>`<div class="ways">${S.ways.map(w=>`<button type="button" data-act="way" data-way="${w}">${MARK[w]}<span>Continue with ${NAME[w]}</span></button>`).join('')}</div>`;
export const canKeep=()=>!!S.ways.length&&S.who?.guest!==false;
// adding: this guest is keeping their account, rather than signing in to another one.
export function signInPanel(f){
  const moves=!f.adding&&S.who?.guest&&(S.ch.some(mine)||S.req.some(r=>r.mid===S.me));
  if(f.k==='ways')return`<h2 id="dt">${f.adding?'Keep your account':'Sign in'}</h2><p style="margin-top:14px">${f.adding?"Right now it's only on this device. Add a way to sign in, so you can get back to your challenges on any phone.":'Use the same way you signed in before.'}</p>${ways()}${moves?'<p class="small" style="margin-top:20px">Challenges on this device will move to that account.</p>':''}<p class="err" id="ferr" role="alert">${esc(f.note)}</p><div class="row" style="margin-top:18px"><button type="button" data-act="close">${f.adding?'Not now':'Cancel'}</button></div>`;
  if(f.k==='email')return`<h2 id="dt">${f.adding?'Keep your account':'Sign in'}</h2><p style="margin-top:14px">We'll email you a code. There's no password to remember.</p><label>Email<input id="f-email" type="email" required maxlength="200" autocomplete="email" value="${esc(f.email)}"></label>${foot('Send code')}`;
  return`<h2 id="dt">Check your email</h2><p style="margin-top:14px">We sent a 6-digit code to ${esc(f.email)}.</p><label>Code<input id="f-code" class="digits" required inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label><p class="err" id="ferr" role="alert"></p><div class="row" style="margin-top:14px"><button class="go" type="submit">Confirm</button><button type="button" data-act="way" data-way="email">Back</button></div><p style="margin-top:18px"><button type="button" class="txt small" data-act="resend">Send a new code</button></p>`;
}
// The line in the account pop-up about how this person signs in.
export function signedIn(){
  if(!S.ways.length)return'';
  if(S.who?.guest!==false)return`<p class="small" style="margin-top:18px">This account is only on this device. <button type="button" class="txt small" data-act="keep">Keep your account</button></p>`;
  return`<p class="small" style="margin-top:18px">You sign in with ${esc(S.who.way==='email'||!S.who.way?S.who.email:NAME[S.who.way]+(S.who.email?` (${S.who.email})`:''))}. <button type="button" class="txt small" data-act="sign-out">Sign out</button></p>`;
}
const kept=()=>{close();say('Your account is safe. You can sign in on any phone.')};
const taken=(way,email)=>open({k:way==='email'?'email':'ways',adding:false,email,note:way==='email'?'':`That ${NAME[way]} account is already in use here. Sign in to it instead.`});
const isTaken=e=>e?.code==='email_exists'||e?.code==='identity_already_exists';
export async function submitSignIn(f){
  if(f.k==='email'){
    const email=val('f-email').toLowerCase();if(!email)bad('Enter your email.');
    try{await sendCode(email,f.adding)}catch(e){if(!isTaken(e))throw e;taken('email',email);say('That email already has an account. Sign in to it instead.');return}
    open({...f,k:'code',email});
  }else{
    const code=val('f-code').replace(/\s/g,'');if(!/^\d{6}$/.test(code))bad('Enter the 6 digits from the email.');
    if(f.adding){await keepWithCode(f.email,code);kept()}else await signInWithCode(f.email,code);
  }
}
export async function signInClick(a,b){
  const f=S.form;
  if(a==='keep')return open({k:'ways',adding:true});
  if(a==='sign-in')return open({k:'ways',adding:false});
  if(a==='way'&&b.dataset.way==='email')return open({k:'email',adding:f.adding,email:f.email});
  if(S.busy)return;S.busy=true;const p=$('#ferr'),all=dlg.querySelectorAll('button');if(p)p.innerHTML=loader();all.forEach(x=>x.disabled=true);
  try{
    if(a==='way'){if(f.adding){await keepWith(b.dataset.way);kept()}else await signInWith(b.dataset.way)}
    else if(a==='resend'){await sendCode(f.email,f.adding);say('New code sent.')}
    else if(a==='sign-out'){await pushOff().catch(console.error);await signOut()};
  }catch(e){console.error(e);if(a==='way'&&isTaken(e))taken(b.dataset.way);else if(p)p.textContent=why(e)}
  finally{S.busy=false;all.forEach(x=>x.disabled=false);if(p?.querySelector('.loader'))p.textContent=''}
}
// After Apple or Google: say how it went.
export function welcomeBack(t){
  if(!t)return;
  if(t.error==='identity_already_exists')taken(t.way);
  else if(t.error)say(t.error==='access_denied'?'Sign-in was cancelled.':"That sign-in didn't work. Try again.");
  else if(t.adding)kept();else say("You're signed in.");
}
export {cameBack};
