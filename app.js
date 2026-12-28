const STORES = ['sales', 'expenses', 'customers', 'payments'];
const M = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
let db, D, page = 'home', cust = null, mode = 'month', sel = today(), q = '';
function today() { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); }
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const bn = n => n.toLocaleString('bn-BD', { useGrouping: false });
const tk = p => (p < 0 ? '−' : '') + '৳' + (Math.abs(p) / 100).toLocaleString('bn-BD', { maximumFractionDigits: 2 });
const day = s => { const [y, m, d] = s.split('-').map(Number); return `${bn(d)} ${M[m - 1]} ${bn(y)}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const name = id => D.customers.find(c => c.id === id)?.name || '';

const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('teashop', 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function load() {
  const t = db.transaction(STORES), out = {};
  STORES.forEach(s => t.objectStore(s).getAll().onsuccess = e => out[s] = e.target.result);
  await done(t); D = out;
}
// পরিবর্তনের পরে কোনো কাস্টমারের বাকি ঋণাত্মক হলে সেভ হবে না
async function change(store, rec, remove) {
  await load();
  const next = { ...D, [store]: D[store].filter(x => x.id !== rec.id).concat(remove ? [] : [rec]) };
  if (next.customers.some(c => balance(next, c.id) < 0)) { alert('এটি করা যাবে না: জমার টাকা বাকির চেয়ে বেশি হয়ে যাবে।'); return false; }
  const t = db.transaction(store, 'readwrite');
  remove ? t.objectStore(store).delete(rec.id) : t.objectStore(store).put(rec);
  await done(t); await load(); return true;
}

const stat = (l, v, c = '', big = '') => `<div class="stat ${big}"><span>${l}</span><b class="${c}">${tk(v)}</b></div>`;
const pc = v => v < 0 ? 'red' : 'green';
const btn = (a, label, cls = '', id = '') => `<button class="btn ${cls}" data-a="${a}" data-id="${esc(id)}">${label}</button>`;
function row(store, x) {
  const title = { sales: x.type === 'cash' ? 'নগদ বিক্রি' : 'বাকি বিক্রি: ' + name(x.cid), expenses: x.name, payments: 'বাকি জমা: ' + name(x.cid) }[store];
  const cls = store === 'expenses' || x.type === 'due' ? 'red' : 'green';
  return `<li><div><strong>${esc(title)}</strong><small>${day(x.date)}${x.note ? ', ' + esc(x.note) : ''}</small></div><b class="${cls}">${tk(x.amt)}</b>
  <div class="acts">${btn('edit-' + store, 'পরিবর্তন', 'small', x.id)}${btn('del-' + store, 'মুছুন', 'small danger', x.id)}</div></li>`;
}
const list = items => items.length ? `<ul>${items.sort((a, b) => b[1].date.localeCompare(a[1].date) || b[1].id.localeCompare(a[1].id)).map(i => row(...i)).join('')}</ul>` : '<p class="empty">এখনো কোনো হিসাব নেই। উপরের বাটন থেকে যোগ করুন।</p>';
const entries = p => STORES.filter(s => s !== 'customers').flatMap(s => D[s].filter(x => x.date.startsWith(p)).map(x => [s, x]));
const summary = t => `<div class="grid">${stat('মোট বিক্রি', t.sale)}${stat('নগদ বিক্রি', t.cash)}${stat('বাকি বিক্রি', t.due, 'red')}${stat('মোট খরচ', t.exp, 'red')}${stat(t.profit < 0 ? 'ক্ষতি' : 'লাভ', t.profit, pc(t.profit))}${stat('বাকি আদায়', t.paid)}</div>`;

const views = {
  home() {
    const t = totals(D, today()), m = totals(D, today().slice(0, 7));
    return `<p class="date">আজ ${day(today())}</p>
    ${stat(t.profit < 0 ? 'আজকের ক্ষতি' : 'আজকের লাভ', t.profit, pc(t.profit), 'hero')}
    <div class="grid">${stat('আজকের বিক্রি', t.sale)}${stat('আজকের খরচ', t.exp, 'red')}${stat('আজকের নগদ বিক্রি', t.cash)}${stat('আজকের বাকি বিক্রি', t.due, 'red')}</div>
    <div class="two">${btn('add-sales', '+ বিক্রি যোগ')}${btn('add-expenses', '+ খরচ যোগ', 'red-bg')}</div>
    <h2>এই মাসে</h2><div class="grid">${stat('মাসিক বিক্রি', m.sale)}${stat('মাসিক খরচ', m.exp, 'red')}${stat(m.profit < 0 ? 'মাসিক ক্ষতি' : 'মাসিক লাভ', m.profit, pc(m.profit))}${stat('মোট বকেয়া', totalDue(D), 'red')}</div>
    <h2>ডেটা সুরক্ষা</h2><p class="warn">সব হিসাব শুধু এই ফোনে আছে। ব্রাউজারের ডেটা মুছলে বা ফোন হারালে হিসাবও হারাবে। প্রতি সপ্তাহে ব্যাকআপ নিয়ে অন্য জায়গায় রাখুন।<br><b>শেষ ব্যাকআপ: ${localStorage.lastBackup ? day(localStorage.lastBackup) : 'কখনো নেওয়া হয়নি'}</b></p>
    <div class="two">${btn('export', 'ব্যাকআপ নিন')}${btn('import', 'ব্যাকআপ ফেরান', 'plain')}</div>${btn('cloud', 'অনলাইন ব্যাকআপ (Firebase)', 'wide plain')}${btn('wipe', 'সব ডেটা মুছুন', 'danger wide')}`;
  },
  sales: () => `<h2>বিক্রির হিসাব</h2>${btn('add-sales', '+ বিক্রি যোগ', 'wide')}${list(D.sales.map(x => ['sales', x]))}`,
  expenses: () => `<h2>খরচের হিসাব</h2>${btn('add-expenses', '+ খরচ যোগ', 'wide red-bg')}${list(D.expenses.map(x => ['expenses', x]))}`,
  dues() {
    const c = D.customers.find(x => x.id === cust);
    if (c) {
      const b = balance(D, c.id);
      return `${btn('back', '‹ সব কাস্টমার', 'plain')}<h2>${esc(c.name)}</h2><p>${esc(c.phone)}</p>${stat('এখন বাকি', b, b ? 'red' : 'green', 'hero')}
      <div class="two">${btn('due', '+ বাকি দিন', 'red-bg', c.id)}${b ? btn('add-payments', 'টাকা জমা নিন', '', c.id) : ''}</div>
      ${b ? btn('full', 'সম্পূর্ণ টাকা জমা ' + tk(b), 'wide plain', c.id) : ''}
      <div class="two">${btn('edit-customers', 'তথ্য পরিবর্তন', 'plain', c.id)}${btn('del-customers', 'কাস্টমার মুছুন', 'danger', c.id)}</div>
      <h2>লেনদেনের ইতিহাস</h2>${c.opening ? `<p class="warn">আগের পুরোনো বাকি: ${tk(c.opening)}</p>` : ''}${list(entries('').filter(i => i[1].cid === c.id))}`;
    }
    return `<h2>বাকি খাতা</h2>${stat('মোট বকেয়া', totalDue(D), 'red', 'hero')}${btn('add-customers', '+ নতুন কাস্টমার', 'wide')}
    <input id="q" placeholder="নাম বা মোবাইল দিয়ে খুঁজুন" value="${esc(q)}"><ul>${D.customers.map(x => `<li class="cust" data-a="open" data-id="${esc(x.id)}" data-s="${esc((x.name + ' ' + x.phone).toLowerCase())}" role="button" tabindex="0"><div><strong>${esc(x.name)}</strong><small>${esc(x.phone)}</small></div><b class="${balance(D, x.id) ? 'red' : 'green'}">${tk(balance(D, x.id))}</b></li>`).join('')}</ul>`;
  },
  report() {
    const [y, m] = sel.split('-').map(Number), per = sel.slice(0, { day: 10, month: 7, year: 4 }[mode]);
    let h = `<h2>রিপোর্ট</h2><div class="tabs">${[['day', 'দৈনিক'], ['month', 'মাসিক'], ['year', 'বার্ষিক']].map(([k, l]) => btn('mode', l, mode === k ? '' : 'plain', k)).join('')}</div>
    <div class="nav">${btn('step', '‹', 'plain', -1)}<strong>${mode === 'day' ? day(sel) : mode === 'month' ? M[m - 1] + ' ' + bn(y) : bn(y)}</strong>${btn('step', '›', 'plain', 1)}</div>
    <label>তারিখ বাছুন<input type="date" id="pick" value="${sel}"></label>`;
    if (mode !== 'year') {
      const first = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate();
      h += `<div class="cal">${['রবি','সোম','মঙ্গল','বুধ','বৃহঃ','শুক্র','শনি'].map(d => `<i>${d}</i>`).join('')}${'<i></i>'.repeat(first)}`;
      for (let d = 1; d <= n; d++) {
        const k = `${sel.slice(0, 7)}-${String(d).padStart(2, '0')}`, t = totals(D, k);
        h += `<button data-a="date" data-id="${k}" class="${k === sel ? 'on' : ''}">${bn(d)}<em class="${t.sale || t.exp ? pc(t.profit) : ''}">${t.sale || t.exp ? '●' : ''}</em></button>`;
      }
      h += '</div>';
    }
    h += summary(totals(D, per));
    const keys = mode === 'year' ? M.map((l, i) => [`${y}-${String(i + 1).padStart(2, '0')}`, l]) : mode === 'month' ? [...new Set(entries(per).map(i => i[1].date))].sort().map(k => [k, day(k)]) : [];
    if (keys.length) h += `<div class="scroll"><table><tr><th>সময়</th><th>বিক্রি</th><th>খরচ</th><th>লাভ</th></tr>${keys.map(([k, l]) => { const t = totals(D, k); return `<tr><td>${l}</td><td>${tk(t.sale)}</td><td class="red">${tk(t.exp)}</td><td class="${pc(t.profit)}">${tk(t.profit)}</td></tr>`; }).join('')}</table></div>`;
    h += `<div class="two">${btn('csv', 'CSV ডাউনলোড')}${btn('print', 'PDF / প্রিন্ট', 'plain')}</div>`;
    if (mode === 'day') h += list(entries(per));
    return h;
  }
};
function render() {
  $('main').innerHTML = views[page]();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.id === page));
  filter();
}
const filter = () => document.querySelectorAll('li.cust').forEach(li => li.hidden = !li.dataset.s.includes(q.toLowerCase()));

const field = (label, id, val = '', extra = '') => `<label>${label}<input id="${id}" value="${esc(val)}" ${extra}></label>`;
function form(store, old, preset = {}) {
  const x = old || { date: today(), type: 'cash', ...preset };
  const money = (l, id, v) => field(l, id, v ? v / 100 : '', 'inputmode="decimal" autocomplete="off"');
  let h = '';
  if (store === 'customers') h = field('কাস্টমারের নাম', 'name', x.name) + field('মোবাইল (ঐচ্ছিক)', 'phone', x.phone, 'type="tel"') + money('আগের পুরোনো বাকি (ঐচ্ছিক, বিক্রিতে ধরা হবে না)', 'opening', x.opening);
  else {
    h = field('তারিখ', 'date', x.date, 'type="date" required') + money('টাকার পরিমাণ (৳)', 'amt', x.amt);
    if (store === 'sales') h += `<label>বিক্রির ধরন<select id="type"><option value="cash">নগদ বিক্রি</option><option value="due" ${x.type === 'due' ? 'selected' : ''}>বাকি বিক্রি</option></select></label>
      <div id="who"><label>কাস্টমার<select id="cid"><option value="">নতুন কাস্টমার</option>${D.customers.map(c => `<option value="${esc(c.id)}" ${c.id === x.cid ? 'selected' : ''}>${esc(c.name)} ${esc(c.phone)}</option>`).join('')}</select></label><div id="new">${field('নতুন কাস্টমারের নাম', 'cname')}${field('মোবাইল (ঐচ্ছিক)', 'cphone', '', 'type="tel"')}</div></div>`;
    if (store === 'expenses') h += field('পণ্যের নাম', 'name', x.name, 'list="items"') + `<datalist id="items">${['চা-পাতা','চিনি','দুধ','বিস্কুট','গ্যাস','বিদ্যুৎ','অন্যান্য খরচ'].map(i => `<option value="${i}">`).join('')}</datalist>`;
    h += field('বিবরণ (প্রয়োজন হলে)', 'note', x.note);
  }
  const d = $('dialog');
  d.innerHTML = `<form><h2>${{ sales: 'বিক্রি', expenses: 'খরচ', customers: 'কাস্টমার', payments: 'বাকি জমা' }[store]}</h2>${h}<p class="red" id="err"></p><div class="two"><button class="btn">সেভ করুন</button><button type="button" class="btn plain" data-a="close">বাতিল</button></div></form>`;
  const toggle = () => { if (store === 'sales') { $('#who').hidden = $('#type').value !== 'due'; $('#new').hidden = !!$('#cid').value; } };
  d.onchange = toggle; toggle();
  let busy = false;
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault(); if (busy) return;
    const v = id => ($('#' + id)?.value || '').trim(), err = m => $('#err').textContent = m;
    const rec = { ...x, id: old?.id || uid() };
    if (store === 'customers') {
      Object.assign(rec, { name: v('name'), phone: v('phone'), opening: v('opening') ? toPaisa(v('opening')) : 0 });
      if (!rec.name) return err('নাম লিখুন।');
      if (Number.isNaN(rec.opening)) return err('সঠিক টাকার পরিমাণ লিখুন।');
    } else {
      Object.assign(rec, { date: v('date'), amt: toPaisa(v('amt')), note: v('note') });
      if (!rec.date) return err('তারিখ দিন।');
      if (!(rec.amt > 0)) return err('সঠিক টাকার পরিমাণ লিখুন।');
      if (store === 'expenses') { rec.name = v('name'); if (!rec.name) return err('পণ্যের নাম লিখুন।'); }
      if (store === 'payments' && rec.amt > balance(D, rec.cid) + (old?.amt || 0)) return err('বাকির চেয়ে বেশি টাকা জমা নেওয়া যাবে না।');
      if (store === 'sales') {
        rec.type = v('type');
        if (rec.type === 'cash') delete rec.cid;
        else { rec.cid = v('cid'); if (!rec.cid && !v('cname')) return err('কাস্টমারের নাম লিখুন।'); }
      }
    }
    busy = true;
    try {
      if (rec.type === 'due' && !rec.cid) { rec.cid = uid(); await change('customers', { id: rec.cid, name: v('cname'), phone: v('cphone'), opening: 0 }); }
      if (await change(store, rec)) { d.close(); render(); }
    } catch { err('সেভ হয়নি। ফোনে জায়গা আছে কিনা দেখে আবার চেষ্টা করুন।'); }
    busy = false;
  };
  d.showModal();
}
function download(file, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = file; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function csv() {
  const per = sel.slice(0, { day: 10, month: 7, year: 4 }[mode]), t = totals(D, per);
  const cell = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['তারিখ', 'ধরন', 'নাম', 'বিবরণ', 'টাকা'], ...entries(per).sort((a, b) => a[1].date.localeCompare(b[1].date)).map(([s, x]) => [x.date, s === 'sales' ? (x.type === 'cash' ? 'নগদ বিক্রি' : 'বাকি বিক্রি') : s === 'expenses' ? 'খরচ' : 'বাকি আদায়', x.name || name(x.cid), x.note, x.amt / 100])];
  const end = [['মোট বিক্রি', t.sale], ['মোট খরচ', t.exp], ['লাভ', t.profit], ['বাকি আদায়', t.paid]].map(([l, v]) => ['', l, '', '', v / 100]);
  download(`hisab-${per}.csv`, '\ufeff' + rows.concat(end).map(r => r.map(v => typeof v === 'number' ? v : cell(v)).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, id = el.dataset.id, [verb, store] = a.split('-');
  if (a === 'go') { page = id; cust = null; }
  else if (a === 'close') return $('dialog').close();
  else if (a === 'open') cust = id;
  else if (a === 'back') cust = null;
  else if (verb === 'add') return form(store, null, store === 'payments' ? { cid: id } : {});
  else if (a === 'due') return form('sales', null, { type: 'due', cid: id });
  else if (a === 'full') return form('payments', null, { cid: id, amt: balance(D, id) });
  else if (verb === 'edit') return form(store, D[store].find(x => x.id === id));
  else if (verb === 'del') {
    if (store === 'customers' && (D.sales.some(x => x.cid === id) || D.payments.some(x => x.cid === id) || balance(D, id))) return alert('এই কাস্টমারের লেনদেন বা বাকি আছে, তাই মোছা যাবে না।');
    if (!confirm('আপনি কি নিশ্চিত? মুছে ফেললে আর ফেরত পাবেন না (ব্যাকআপ না থাকলে)।')) return;
    if (await change(store, D[store].find(x => x.id === id), true) && store === 'customers') cust = null;
  }
  else if (a === 'mode') mode = id;
  else if (a === 'date') { sel = id; mode = 'day'; }
  else if (a === 'step') {
    let [y, m, d] = sel.split('-').map(Number), n = Number(id);
    const x = mode === 'day' ? new Date(y, m - 1, d + n) : mode === 'month' ? new Date(y, m - 1 + n, 1) : new Date(y + n, 0, 1);
    sel = [x.getFullYear(), x.getMonth() + 1, x.getDate()].map(v => String(v).padStart(2, '0')).join('-');
  }
  else if (a === 'csv') return csv();
  else if (a === 'print') return window.print();
  else if (a === 'export') { download(`tea-shop-backup-${today()}.json`, JSON.stringify({ app: 'teashop', ...D }), 'application/json'); localStorage.lastBackup = today(); }
  else if (a === 'import') return $('#file').click();
  else if (a === 'wipe') {
    if (!confirm('সতর্কতা: ব্যাকআপ না থাকলে সব হিসাব চিরতরে হারাবে। আগে ব্যাকআপ নিয়েছেন?') || prompt('নিশ্চিত হলে লিখুন: মুছুন')?.trim().normalize() !== 'মুছুন'.normalize()) return;
    await replaceAll({ sales: [], expenses: [], customers: [], payments: [] });
  }
  render();
});
async function replaceAll(data) {
  const t = db.transaction(STORES, 'readwrite');
  STORES.forEach(s => { const o = t.objectStore(s); o.clear(); data[s].forEach(x => o.put(x)); });
  await done(t); await load();
}
document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; filter(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('li.cust')) e.target.click(); });
document.addEventListener('change', async e => {
  if (e.target.id === 'pick' && e.target.value) { sel = e.target.value; render(); }
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (data.app !== 'teashop' || !validate(data)) throw 0;
    if (confirm('এখনকার সব হিসাব মুছে ব্যাকআপের হিসাব বসবে। চালিয়ে যাবেন?')) { await replaceAll(data); render(); alert('ব্যাকআপ ফেরানো হয়েছে।'); }
  } catch { alert('ফাইলটি সঠিক ব্যাকআপ নয়। আপনার ডেটা আগের মতোই আছে।'); }
  e.target.value = '';
});
(async () => {
  try { db = await open(); await load(); render(); }
  catch { $('main').textContent = 'ডেটা খোলা যায়নি। Chrome ব্রাউজারে (Incognito ছাড়া) খুলুন।'; }
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js');
})();
