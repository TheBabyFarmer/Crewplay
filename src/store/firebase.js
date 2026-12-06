// Live mode: talks to Firebase Realtime Database.
export async function fbStore(cfg){
  const A = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
  const D = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');
  const db = D.getDatabase(A.initializeApp(cfg));
  const R = p => D.ref(db, p);
  return {
    demo:false,
    async get(p){ return (await D.get(R(p))).val(); },
    set:(p,v) => D.set(R(p),v),
    push:(p,v) => D.push(R(p),v),
    sub(code, cb){ return D.onValue(R('crews/'+code), s => cb(s.val())); },
  };
}
