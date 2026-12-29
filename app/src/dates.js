// Dates, numbers and wording for them.
export const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const pad=n=>String(n).padStart(2,'0');
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const today=()=>ymd(new Date());
export const day=(s,end)=>{const[a,b,c]=String(s).split('-').map(Number);return end?new Date(a,b-1,c+1):new Date(a,b-1,c)};
export const nice=s=>day(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
export const fmt=(c,n)=>{n=Number(n)||0;const t=n.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:c.kind==='money'&&n%1?2:0});return c.kind==='money'?'$'+t:t+' '+(c.kind==='check'?(n===1?'day':'days'):c.unit||'')};
export const shift=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
export const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
