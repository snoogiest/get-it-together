// Everything the app currently knows. The lists are filled by main.js; cur is the open challenge, form the open pop-up,
// ask: offer an account next, wipe: clear the create form once it is out of sight.
export const S={cur:null,form:null,busy:false,ask:false,wipe:false,ch:[],mem:[],ent:[],tri:[],vot:[],msg:[],tst:[],acc:[],prf:[],as:null,real:null,flt:'all',trial:null,ready:{},me:null,uid:null,owner:false,local:false,tab:'board',err:''};
export const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>(b%36).toString(36)).join('');
export const raw={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
// Each test profile keeps its own remembered name and read markers.
export const store={get:k=>raw.get((S.as?S.as.id+':':'')+k),set:(k,v)=>raw.set((S.as?S.as.id+':':'')+k,v)};
