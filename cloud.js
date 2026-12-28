// অনলাইন ব্যাকআপ (ঐচ্ছিক)। বাটনে চাপলে তবেই Firebase লোড হয়, তাই অফলাইন হিসাবে প্রভাব পড়ে না।
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
const CONFIG = {
  apiKey: 'AIzaSyCg4Faaeng2FBAT-4bsdpd9_AYv1W6Jee4', authDomain: 'tea-shop-hisab.firebaseapp.com',
  projectId: 'tea-shop-hisab', storageBucket: 'tea-shop-hisab.firebasestorage.app',
  messagingSenderId: '848143706934', appId: '1:848143706934:web:1a64c6d0763559c0b36197'
};
let fb;
async function firebase() {
  if (fb) return fb;
  const [a, au, fs] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(FB + 'firebase-' + n + '.js')));
  const app = a.initializeApp(CONFIG), auth = au.getAuth(app);
  await auth.authStateReady();
  return fb = { au, fs, auth, db: fs.getFirestore(app) };
}
const ref = (...p) => fb.fs.doc(fb.db, 'users', fb.auth.currentUser.uid, 'backup', ...p);
const meta = async () => (await fb.fs.getDocFromServer(ref('meta'))).data();
const count = d => d.sales.length + d.expenses.length + d.customers.length + d.payments.length;
function panel(msg = '') {
  const d = $('dialog'), u = fb.auth.currentUser;
  d.onchange = null;
  d.innerHTML = `<h2>অনলাইন ব্যাকআপ</h2><p id="msg">${esc(msg)}</p>` + (u
    ? `<p>${esc(u.email)}</p>${btn('c-up', 'অনলাইনে জমা রাখুন', 'wide')}${btn('c-down', 'অনলাইন থেকে ফেরান', 'wide plain')}${btn('c-out', 'লগআউট', 'wide danger')}`
    : `${field('ইমেইল', 'email', '', 'type="email"')}${field('পাসওয়ার্ড', 'pass', '', 'type="password"')}${btn('c-in', 'লগইন', 'wide')}`) + btn('close', 'বন্ধ করুন', 'wide plain');
  if (!d.open) d.showModal();
}
async function upload() {
  await load();
  if (!count(D)) return panel('এই ফোনে কোনো হিসাব নেই, তাই অনলাইনের ব্যাকআপ বদলানো হয়নি।');
  const old = await meta();
  if (old && !confirm(`অনলাইনে ${day(old.date)} তারিখের ব্যাকআপ আছে (${bn(old.count)}টি তথ্য)। এই ফোনের ${bn(count(D))}টি তথ্য দিয়ে সেটি বদলাবেন?`)) return;
  const text = JSON.stringify(D), size = 200000, n = Math.ceil(text.length / size);
  const batch = fb.fs.writeBatch(fb.db);
  for (let i = 0; i < n; i++) batch.set(ref('part' + i), { text: text.slice(i * size, (i + 1) * size) });
  batch.set(ref('meta'), { n, count: count(D), date: today() });
  await batch.commit();
  panel('অনলাইনে জমা হয়েছে।');
}
async function restore() {
  const m = await meta();
  if (!m) return panel('অনলাইনে কোনো ব্যাকআপ নেই।');
  let text = '';
  for (let i = 0; i < m.n; i++) text += (await fb.fs.getDocFromServer(ref('part' + i))).data().text;
  const data = JSON.parse(text);
  if (!validate(data)) return panel('ব্যাকআপটি সঠিক নয়। ফোনের হিসাব আগের মতোই আছে।');
  if (!confirm(`এই ফোনের সব হিসাব মুছে ${day(m.date)} তারিখের ব্যাকআপ বসবে। চালিয়ে যাবেন?`)) return;
  await replaceAll(data); render(); panel('হিসাব ফেরানো হয়েছে।');
}
let working = false;
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (!['cloud', 'c-in', 'c-up', 'c-down', 'c-out'].includes(a) || working) return;
  if (!navigator.onLine) return alert('অনলাইন ব্যাকআপের জন্য ইন্টারনেট চালু করুন।');
  working = true;
  try {
    await firebase();
    if (a === 'cloud') panel();
    else if (a === 'c-in') {
      const email = $('#email').value.trim(), pass = $('#pass').value;
      $('#msg').textContent = 'অপেক্ষা করুন…';
      await fb.au.signInWithEmailAndPassword(fb.auth, email, pass); panel();
    }
    else if (a === 'c-out') { await fb.au.signOut(fb.auth); panel(); }
    else { $('#msg').textContent = 'অপেক্ষা করুন…'; await (a === 'c-up' ? upload() : restore()); }
  } catch (err) {
    const m = { 'auth/invalid-credential': 'ইমেইল বা পাসওয়ার্ড ভুল।', 'permission-denied': 'অনুমতি নেই। Firestore Rules ঠিক করুন।' }[err.code] || 'কাজটি হয়নি। ইন্টারনেট দেখে অ্যাপ বন্ধ করে আবার খুলুন। ' + (err.code || '');
    $('dialog').open ? $('#msg').textContent = m : alert(m);
  }
  working = false;
});
