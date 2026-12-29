// The storage and picture services. This is the only place that knows where data lives.
import {store} from './state.js';

export let db,assets;export const setDb=v=>{db=v},setAssets=v=>{assets=v};
// Without a sign-in, challenges are kept in this browser through the same calls.
export function localDb(){
  let d={};try{d=JSON.parse(store.get('rr-local'))||{}}catch{}
  const subs=[],snap=c=>({docs:Object.entries(d).filter(([k])=>k.startsWith(c+'/')).map(([k,v])=>({id:k.slice(c.length+1),data:()=>v})),metadata:{fromCache:false}});
  const save=p=>{store.set('rr-local',JSON.stringify(d));const c=p.split('/')[0];subs.filter(x=>x[0]===c).forEach(x=>x[1](snap(c)))};
  return{doc:p=>({set:async v=>{d[p]=v;save(p)},update:async v=>{d[p]={...d[p],...v};save(p)},delete:async()=>{delete d[p];save(p)}}),collection:c=>({onSnapshot:f=>{subs.push([c,f]);setTimeout(()=>f(snap(c)))}})};
}
