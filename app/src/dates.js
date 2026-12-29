// Dates, numbers and wording for them.
export const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const pad=n=>String(n).padStart(2,'0');
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// The date in a challenge's time zone at a given moment, or on this device when no challenge is given.
export const today=(c,at=Date.now())=>c?.tz?new Date(at).toLocaleDateString('en-CA',{timeZone:c.tz,year:'numeric',month:'2-digit',day:'2-digit'}):ymd(new Date(at));
// The moment a date begins in a challenge's time zone.
const begun=new Map();
export function begins(c,date){
  const k=c.tz+date;if(begun.has(k))return begun.get(k);
  const want=Date.parse(date+'T00:00:00Z'),wall=t=>Date.parse(new Date(t).toLocaleString('sv-SE',{timeZone:c.tz}).replace(' ','T')+'Z');
  let t=want;for(let i=0;i<2;i++)t+=want-wall(t);begun.set(k,t);return t;
}
// A calendar day to count with. For the moment it begins, use begins().
export const day=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)};
export const nice=s=>day(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
export const fmt=(c,n)=>{n=Number(n)||0;const t=n.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:c.kind==='money'&&n%1?2:0});return c.kind==='money'?'$'+t:t+' '+(c.kind==='check'?(n===1?'day':'days'):c.unit||'')};
export const ends=c=>begins(c,ymd(shift(day(c.end),1)));
export const shift=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
export const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
