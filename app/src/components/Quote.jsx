import { useEffect, useState } from 'react';
import { fmt, todayStr } from '../lib/pricing';

export default function Quote({ active, products, bundles }) {
  const [customer, setCustomer] = useState('');
  const [date, setDate] = useState(todayStr);
  const [bizName, setBizName] = useState('Healthy & Tasty');
  const [phone, setPhone] = useState('');
  const [rows, setRows] = useState([['', 1]]);

  useEffect(() => {
    if (active) setRows(r => (r.length ? r : [['', 1]]));
  }, [active]);

  const options = products.map(p => ({ key: 'p:' + p.name, label: p.name }))
    .concat(bundles.map(b => ({ key: 'b:' + b.name, label: 'מארז: ' + b.name })));

  const item = key => {
    if (key.startsWith('p:')) {
      const p = products.find(x => x.name === key.slice(2));
      return p ? { label: p.name, price: parseFloat(p.res.final) || 0 } : null;
    }
    if (key.startsWith('b:')) {
      const b = bundles.find(x => x.name === key.slice(2));
      return b ? { label: 'מארז: ' + b.name, price: parseFloat(b.res.price) || 0 } : null;
    }
    return null;
  };

  const setRow = (i, j, v) => setRows(rs => rs.map((r, x) => (x === i ? r.map((c, y) => (y === j ? v : c)) : r)));
  const withItems = rows.map(([key, q]) => ({ it: item(key), qty: parseFloat(q) || 0 }));
  const lines = withItems.filter(x => x.it && x.qty > 0);
  const total = lines.reduce((s, x) => s + x.it.price * x.qty, 0);

  let dateTxt = '';
  if (date) {
    const [y, m, d] = date.split('-');
    dateTxt = `${d}/${m}/${y}`;
  }

  return (
    <div>
      <div className="card noprint">
        <h2>פרטי ההצעה</h2>
        <div className="row">
          <div><label htmlFor="q-customer">שם הלקוח</label><input id="q-customer" value={customer} onChange={e => setCustomer(e.target.value)} /></div>
          <div><label htmlFor="q-date">תאריך</label><input id="q-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        </div>
        <div className="row">
          <div><label htmlFor="q-name">שם העסק</label><input id="q-name" value={bizName} onChange={e => setBizName(e.target.value)} /></div>
          <div><label htmlFor="q-phone">טלפון</label><input id="q-phone" value={phone} onChange={e => setPhone(e.target.value)} /></div>
        </div>
        <div className="sect">פריטים</div>
        <div id="qrows" style={{ marginTop: 8 }}>
          {rows.map((r, i) => (
            <div className="brow" key={i}>
              <select value={r[0]} onChange={e => setRow(i, 0, e.target.value)}>
                <option value="">בחרו פריט</option>
                {options.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
              <input type="number" min="0" step="1" value={r[1]} onChange={e => setRow(i, 1, e.target.value)} />
              <span className="pcost">{withItems[i].it ? fmt(withItems[i].it.price) : '-'}</span>
              <button className="del" title="מחיקה" onClick={() => setRows(rs => rs.filter((_, x) => x !== i))}>✕</button>
            </div>
          ))}
        </div>
        <div className="btns">
          <button className="btn ghost" onClick={() => setRows(rs => [...rs, ['', 1]])}>+ הוספת פריט</button>
          <button className="btn" onClick={() => window.print()}>הדפסה / שמירה כ-PDF</button>
        </div>
        <p className="hint">המחירים נלקחים מהמוצרים והמארזים השמורים. ההצעה לא נשמרת בהיסטוריה, רק מודפסת.</p>
      </div>

      <div className="card" id="quote-print" style={{ marginTop: 16 }}>
        <div className="qhead">
          <div>
            <strong>{bizName}</strong>
            {phone && <div>{phone}</div>}
            <div>עוסק פטור</div>
          </div>
          <div style={{ textAlign: 'left' }}>
            <div className="qtitle">הצעת מחיר</div>
            {dateTxt && <div>תאריך: {dateTxt}</div>}
          </div>
        </div>
        {customer && <div>לכבוד: <strong>{customer}</strong></div>}
        <table className="calc-table qtable">
          <thead>
            <tr><th>פריט</th><th className="num">כמות</th><th className="num">מחיר ליחידה</th><th className="num">סה״כ</th></tr>
          </thead>
          <tbody>
            {lines.length
              ? lines.map((x, i) => (
                <tr key={i}>
                  <td>{x.it.label}</td>
                  <td className="num">{x.qty}</td>
                  <td className="num">{fmt(x.it.price)}</td>
                  <td className="num">{fmt(x.it.price * x.qty)}</td>
                </tr>
              ))
              : <tr><td colSpan="4" className="empty">אין פריטים</td></tr>}
          </tbody>
        </table>
        <table className="calc-table" style={{ marginTop: 8 }}>
          <tbody>
            <tr className="tot"><td>סה״כ לתשלום</td><td>{fmt(total)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
