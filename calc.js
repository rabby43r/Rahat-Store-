// সব টাকা পয়সায় (পূর্ণ সংখ্যা) রাখা হয়, যাতে দশমিকে ভুল না হয়
const sum = a => a.reduce((t, x) => t + x.amt, 0);
// period: 'YYYY', 'YYYY-MM' বা 'YYYY-MM-DD'
function totals(d, period) {
  const s = d.sales.filter(x => x.date.startsWith(period));
  const cash = sum(s.filter(x => x.type === 'cash')), due = sum(s.filter(x => x.type === 'due'));
  const exp = sum(d.expenses.filter(x => x.date.startsWith(period)));
  const paid = sum(d.payments.filter(x => x.date.startsWith(period)));
  return { cash, due, sale: cash + due, exp, profit: cash + due - exp, paid };
}
function balance(d, cid) {
  const c = d.customers.find(x => x.id === cid);
  return (c ? c.opening || 0 : 0) + sum(d.sales.filter(x => x.cid === cid && x.type === 'due')) - sum(d.payments.filter(x => x.cid === cid));
}
const totalDue = d => d.customers.reduce((t, c) => t + balance(d, c.id), 0);
function toPaisa(v) {
  const s = String(v).replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[,\s৳]/g, '');
  return /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : NaN;
}
// ব্যাকআপ যাচাই
function validate(d) {
  const str = v => typeof v === 'string';
  const date = v => str(v) && /^\d{4}-\d\d-\d\d$/.test(v);
  const amt = v => Number.isInteger(v) && v > 0;
  if (!d || !['sales', 'expenses', 'customers', 'payments'].every(k => Array.isArray(d[k]) && d[k].every(x => x && str(x.id)) && new Set(d[k].map(x => x.id)).size === d[k].length)) return false;
  const ids = new Set(d.customers.map(c => c.id));
  return d.customers.every(c => str(c.name) && Number.isInteger(c.opening || 0) && (c.opening || 0) >= 0)
    && d.sales.every(x => date(x.date) && amt(x.amt) && (x.type === 'cash' || (x.type === 'due' && ids.has(x.cid))))
    && d.expenses.every(x => date(x.date) && amt(x.amt) && str(x.name))
    && d.payments.every(x => date(x.date) && amt(x.amt) && ids.has(x.cid))
    && d.customers.every(c => balance(d, c.id) >= 0);
}
if (typeof module !== 'undefined') module.exports = { totals, balance, totalDue, toPaisa, validate };
