// Shows notifications while the app is closed. It keeps no copies of the app, so people always get the newest version.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const windows=()=>self.clients.matchAll({type:'window',includeUncontrolled:true});
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const d=e.data.json();
  // With the app open in front of you, it shows chat itself. Apple insists that every notification is shown.
  if(d.kind==='chat'&&/Chrome|Firefox/.test(navigator.userAgent)&&(await windows()).some(w=>w.focused))return;
  await self.registration.showNotification(d.title,{body:d.body,tag:d.tag,icon:'icon-192.png',badge:'badge.png',data:{hash:d.hash}});
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();const hash=e.notification.data?.hash||'';
  e.waitUntil((async()=>{
    const w=(await windows()).find(w=>w.url.startsWith(self.registration.scope));
    if(w){w.postMessage({go:hash});return w.focus()}
    return self.clients.openWindow(self.registration.scope+hash);
  })());
});
