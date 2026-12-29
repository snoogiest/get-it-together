// Stands in for the Claude artifact runtime so web/index.html runs unchanged on your computer.
// Data lives in this browser's localStorage and syncs between tabs. Add ?u=ana to the address to be someone else.
(() => {
  const KEY = 'git-mock-db';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } };
  let data = read();
  const subs = [];
  const snap = c => ({
    docs: Object.entries(data).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.slice(c.length + 1), exists: true, data: () => structuredClone(v) })),
    metadata: { fromCache: false },
  });
  const fire = c => subs.filter(s => !c || s[0] === c).forEach(s => s[1](snap(s[0])));
  const save = p => { localStorage.setItem(KEY, JSON.stringify(data)); fire(p.split('/')[0]) };
  addEventListener('storage', e => { if (e.key === KEY) { data = read(); fire() } });
  const db = {
    doc: p => ({
      set: async v => { data[p] = structuredClone(v); save(p) },
      update: async v => { data[p] = { ...data[p], ...v }; save(p) },
      delete: async () => { delete data[p]; save(p) },
    }),
    collection: c => ({ onSnapshot: f => { subs.push([c, f]); setTimeout(() => f(snap(c))) } }),
  };
  const who = new URLSearchParams(location.search).get('u') || 'mike';
  const user = { id: async () => 'u_' + who, isOwner: async () => who === 'mike' };
  const assets = {
    upload: async blob => (await fetch('/_blob', { method: 'POST', body: blob })).json(),
    delete: async id => { await fetch('/_blob/' + id, { method: 'DELETE' }) },
  };
  window.claude = { use: async n => ({ db, user, assets })[n] ?? null };
})();
