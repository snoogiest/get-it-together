// Everything the app currently knows. The lists are filled by data.js. me is this person's id, or empty before they are a guest.
// who: {guest, email, way} for the person signed in, ways: how people can sign in.
// push: how notifications stand on this device (see push.js). end: show the newest message once loaded.
// cur is the open challenge, form the open pop-up, ask: offer an account next, wipe: clear the create form once it is out of sight.
export const S={cur:null,form:null,busy:false,ask:false,wipe:false,ch:[],mem:[],req:[],ent:[],tri:[],vot:[],msg:[],mut:[],acc:[],prf:[],url:{},flt:'all',trial:null,push:'',install:false,end:false,loaded:false,me:'',who:null,ways:[],tab:'board',err:''};
// Small things remembered on this device only.
export const store={drop(k){try{localStorage.removeItem(k)}catch{}},get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
