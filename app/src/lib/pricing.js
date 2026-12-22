// חישובי תמחור: פונקציות טהורות, בלי תלות ב-React.
// הפורמט של הנתונים זהה לגרסה הישנה, כדי שהנתונים יהיו משותפים לשתי הגרסאות.

export const fmt = n =>
  isFinite(n) ? (n + 0).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₪' : '0.00 ₪';

export const num = v => {
  const x = parseFloat(v);
  return isFinite(x) ? x : 0;
};

export const UNITS = [['g', 'גרם'], ['ml', 'מ״ל'], ['unit', 'יחידות']];

export const ROUND_OPTIONS = [
  ['none', 'ללא עיגול'],
  ['0.5', 'לחצי ש״ח הבא'],
  ['1', 'לש״ח השלם הבא'],
  ['5', 'ל-5 ש״ח הבא'],
];

export function roundUp(x, step) {
  if (step === 'none') return x;
  const s = parseFloat(step);
  return Math.ceil(x / s - 1e-9) * s;
}

// שורת מרכיב: [שם, כמות שימוש, יחידה, מחיר האריזה, כמות באריזה]
export const emptyIng = () => ['', '', 'g', '', ''];

export function ingredientCost(ings) {
  let total = 0;
  for (const [, q, , p, pk] of ings) {
    const qty = parseFloat(q) || 0;
    const price = parseFloat(p) || 0;
    const pack = parseFloat(pk) || 0;
    if (pack > 0) total += (qty / pack) * price;
  }
  return total;
}

// f = { yield, waste, mins, wage, overhead, margin, round, ings }
export function calcProduct(f) {
  const wasteUnits = Math.max(0, num(f.waste));
  const yieldN = Math.max(1, num(f.yield) - wasteUnits);
  const materials = ingredientCost(f.ings);
  const labor = (num(f.mins) / 60) * num(f.wage);
  const overhead = (materials + labor) * (num(f.overhead) / 100);
  const batchCost = materials + labor + overhead;
  const unitCost = batchCost / yieldN;
  const unitPrice = roundUp(unitCost * (1 + num(f.margin) / 100), f.round);
  const ok = isFinite(unitPrice) && unitPrice > 0;
  return {
    yieldN, materials, labor, overhead, batchCost, unitCost, unitPrice,
    perUnit: { ing: materials / yieldN, labor: labor / yieldN, fixed: overhead / yieldN },
    result: ok ? { unitCost, final: unitPrice } : null,
  };
}

// מוצרים ישנים נשמרו עם שורות בפורמטים שונים. מתאימים אותן לפורמט הנוכחי.
export function normalizeIngs(rows) {
  const isUnit = v => ['g', 'ml', 'unit'].includes(v);
  return (rows || []).map(r => {
    if (r.length === 3) return [r[0], r[1], 'g', r[2], 1000];
    if (isUnit(r[2])) return [r[0], r[1], r[2], r[3], r[4]];
    return [r[0], r[1], r[4] || 'g', r[2], r[3]];
  });
}

// b = { rows: [[productName, qty],...], pack: index|'' , profit, mark, round }
export function calcBundle(b, products, packaging) {
  let itemsCost = 0;
  const unitCosts = b.rows.map(([name, q]) => {
    const prod = products.find(p => p.name === name);
    const unit = prod ? (parseFloat(prod.res.unitCost) || 0) : 0;
    itemsCost += (parseFloat(q) || 0) * unit;
    return prod ? unit : null;
  });
  const pk = b.pack === '' || b.pack === undefined ? undefined : packaging[+b.pack];
  const pkg = pk ? (parseFloat(pk.price) || 0) : 0;
  const profit = num(b.profit) / 100;
  const cost = itemsCost + pkg;
  const price = roundUp(itemsCost * (1 + profit) + (b.mark ? pkg * (1 + profit) : pkg), b.round);
  const ok = isFinite(price) && price > 0;
  return { unitCosts, itemsCost, pkg, cost, price, result: ok ? { items: itemsCost, pack: pkg, cost, price } : null };
}

// ---------- הכנסות והוצאות ----------
export const LEDGER_CATS = {
  in: ['מכירות', 'הזמנה מיוחדת', 'אחר'],
  out: ['מוצרים רגילים', 'מוצרי בריאות', 'אריזות', 'שיווק ופרסום', 'ציוד', 'מעשר', 'משיכת בעלים', 'אחר'],
};

export const isTithe = r => r.type === 'out' && r.cat === 'מעשר';
export const isDraw = r => r.type === 'out' && r.cat === 'משיכת בעלים';
export const isNonBiz = r => isTithe(r) || isDraw(r);
const sum = list => list.reduce((s, r) => s + r.amount, 0);

export function monthSummary(ledger, openingBalance, month) {
  const items = ledger.map((r, i) => ({ ...r, i })).filter(r => r.date.slice(0, 7) === month);
  const inc = sum(items.filter(r => r.type === 'in'));
  const tithe = sum(items.filter(isTithe));
  const draw = sum(items.filter(isDraw));
  const bizOut = sum(items.filter(r => r.type === 'out' && !isNonBiz(r)));
  const cumEnd = openingBalance + ledger
    .filter(r => r.date.slice(0, 7) <= month)
    .reduce((s, r) => s + (r.type === 'in' ? r.amount : -r.amount), 0);
  const cats = {};
  items.filter(r => r.type === 'out' && !isNonBiz(r)).forEach(r => { cats[r.cat] = (cats[r.cat] || 0) + r.amount; });
  return { inc, bizOut, profit: inc - bizOut, tithe, draw, balance: inc - bizOut - tithe - draw, cumEnd, cats };
}

// רשומות החודש (חדשות למעלה) עם יתרה מצטברת אחרי כל רשומה
export function monthItems(ledger, openingBalance, month) {
  const balAt = {};
  let run = openingBalance;
  ledger.map((r, i) => ({ ...r, i }))
    .sort((a, b) => a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.i - b.i)
    .forEach(r => { run += r.type === 'in' ? r.amount : -r.amount; balAt[r.i] = Math.round(run * 100) / 100; });
  return ledger.map((r, i) => ({ ...r, i }))
    .filter(r => r.date.slice(0, 7) === month)
    .sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.i - a.i)
    .map(r => ({ ...r, bal: balAt[r.i] }));
}

export function monthlyTable(ledger, openingBalance) {
  const months = [...new Set(ledger.map(r => r.date.slice(0, 7)))].sort();
  let running = openingBalance;
  return months.map(m => {
    const list = ledger.filter(r => r.date.slice(0, 7) === m);
    const inc = sum(list.filter(r => r.type === 'in'));
    const tithe = sum(list.filter(isTithe));
    const draw = sum(list.filter(isDraw));
    const out = sum(list.filter(r => r.type === 'out' && !isNonBiz(r)));
    const bal = inc - out - tithe - draw;
    running += bal;
    return { m, inc, out, tithe, draw, bal, running };
  });
}

export const todayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
