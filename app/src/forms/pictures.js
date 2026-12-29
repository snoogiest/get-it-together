// Choosing, shrinking and storing pictures.
import {$} from '../dom.js';
import {assets} from '../data.js';
import {picUrl} from '../people.js';
import {bad} from './fields.js';

// Pictures: shrunk here, stored once, and referred to by id. Square ones are cropped from the middle.
export const picField=(id,label,old,hint)=>assets?`<label>${label}<input id="${id}" type="file" accept="image/*"></label>${hint?`<p class="small" style="margin-top:6px">${hint}</p>`:''}${picUrl(old)?`<label style="margin-top:10px"><input id="${id}-x" type="checkbox">Remove the current one</label>`:''}`:'';
export async function newPic(id,old,max,square){
  const f=$('#'+id)?.files?.[0];if(f)return(await assets.upload(await shrink(f,max,square),{type:'image/jpeg'})).id;
  return $('#'+id+'-x')?.checked?'':old||'';
}
export const tidy=(old,now)=>{if(old&&old!==now)assets?.delete(old).catch(()=>{})};
export async function shrink(f,max=1400,square){
  const u=URL.createObjectURL(f);
  try{const i=new Image();i.src=u;await i.decode();const W=i.naturalWidth,H=i.naturalHeight,m=Math.min(W,H),sw=square?m:W,sh=square?m:H,k=Math.min(1,max/Math.max(sw,sh)),v=document.createElement('canvas');v.width=Math.round(sw*k);v.height=Math.round(sh*k);const x=v.getContext('2d');x.fillStyle='#f1f2f2';x.fillRect(0,0,v.width,v.height);x.drawImage(i,(W-sw)/2,(H-sh)/2,sw,sh,0,0,v.width,v.height);return await new Promise(r=>v.toBlob(r,'image/jpeg',.82))}
  catch{bad("That photo couldn't be read. Try a JPEG or PNG.")}finally{URL.revokeObjectURL(u)}
}
