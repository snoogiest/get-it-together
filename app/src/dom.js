// The fixed parts of the page, and small helpers for writing HTML. esc() must wrap all text that people type.
export const $=s=>document.querySelector(s),app=$('#app'),view=$('#view'),homeEl=$('#home'),world=$('#world'),introEl=$('#intro'),dlg=$('#dlg');
export const WOLVES='<i class="w1"></i><i class="w2"></i><i class="w3"></i>',HOMEBTN=`<button class="homebtn" data-act="home" aria-label="Back to home"><svg class="back" viewBox="0 0 16 12" aria-hidden="true"><path d="M6 1 1 6l5 5M1 6h14"/></svg><span class="wolves">${WOLVES}</span></button>`;
// The same logo, running, wherever the app is waiting.
export const loader=big=>`<span class="loader ${big?'big':''}"><span class="wolves run" aria-hidden="true">${WOLVES}</span><span class="sr">Loading</span></span>`;
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
