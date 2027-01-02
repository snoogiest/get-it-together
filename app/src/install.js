// Installing the website as an app, where the browser offers it (Chrome on Android and computers). Chrome's menu also has a plain
// shortcut, which has a boxed icon and opens a new tab each time, so this button always does the right one.
import {S} from './state.js';

let ask=null;
addEventListener('beforeinstallprompt',e=>{ask=e;S.install=true});
addEventListener('appinstalled',()=>{ask=null;S.install=false});
export async function install(){if(!ask)return;ask.prompt();const{outcome}=await ask.userChoice;ask=null;S.install=false;return outcome==='accepted'}
