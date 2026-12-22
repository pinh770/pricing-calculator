import { useEffect, useMemo, useState } from 'react';
import { calcBundle, fmt } from '../lib/pricing';

const newBuilder = (profit = '40', mark = false) => ({ bname: '', rows: [['', '']], pack: '', mark, profit });

export default function Products({ active, products, packs, bundles, update, round, memOnly, onEditProduct, goCalc }) {
  const [pendingDelete, setPendingDelete] = useState(-1);
  const [pendingBDelete, setPendingBDelete] = useState(-1);
  const [b, setB] = useState(() => newBuilder());
  const [bstatus, setBstatus] = useState('');
  const [bEditing, setBEditing] = useState(null); // שם המארז שנטען לעריכה

  useEffect(() => {
    if (active) { setPendingDelete(-1); setPendingBDelete(-1); }
  }, [active]);

  const bc = useMemo(() => calcBundle({ ...b, round }, products, packs), [b, round, products, packs]);

  const deleteProduct = i => {
    if (pendingDelete !== i) { setPendingDelete(i); return; }
    update('products', list => list.filter((_, x) => x !== i));
    setPendingDelete(-1);
  };
  const deleteBundle = i => {
    if (pendingBDelete !== i) { setPendingBDelete(i); return; }
    update('bundles', list => list.filter((_, x) => x !== i));
    setPendingBDelete(-1);
  };

  const setRow = (i, j, v) => setB(s => ({ ...s, rows: s.rows.map((r, x) => (x === i ? r.map((c, y) => (y === j ? v : c)) : r)) }));
  const addRow = () => setB(s => ({ ...s, rows: [...s.rows, ['', '']] }));
  const delRow = i => setB(s => ({ ...s, rows: s.rows.filter((_, x) => x !== i) }));

  const saveBundle = () => {
    if (!bc.result) return;
    const name = (b.bname || '').trim() || 'ללא שם';
    const state = { bname: b.bname, rows: b.rows, pack: b.pack, mark: b.mark, profit: b.profit };
    const item = { name, state, res: bc.result };
    const oldIdx = bEditing !== null ? bundles.findIndex(x => x.name === bEditing) : -1;
    const sameIdx = bundles.findIndex(x => x.name === name);
    if (oldIdx >= 0 && sameIdx >= 0 && sameIdx !== oldIdx) {
      setBstatus(`כבר קיים מארז בשם ${name}. בחרו שם אחר.`);
      return;
    }
    const idx = oldIdx >= 0 ? oldIdx : sameIdx;
    const verb = idx >= 0 ? 'עודכן' : 'נוסף';
    update('bundles', list => {
      const next = list.slice();
      if (idx >= 0) next[idx] = item; else next.push(item);
      return next;
    });
    setB(newBuilder(b.profit, b.mark));
    setBEditing(null);
    setBstatus(`${verb}: ${name} (מחיר מכירה ${fmt(bc.result.price)})`);
  };
  const bundleKey = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (bc.result) saveBundle();
    else setBstatus('בחרו מוצר וכמות לפני השמירה');
  };
  const editBundle = i => {
    const s = bundles[i].state;
    setB({
      bname: s.bname || '',
      rows: (s.rows || []).map(r => [r[0], r[1]]),
      pack: s.pack || '',
      mark: !!s.mark,
      profit: s.profit !== undefined ? s.profit : 40,
    });
    setBEditing(bundles[i].name);
    setBstatus(`נטען לעריכה: ${bundles[i].name}.`);
  };
  const clearBundle = () => { setB(newBuilder()); setBEditing(null); setBstatus(''); };

  return (
    <div>
      <div className="card tblc">
        <h2>המוצרים ששמרתם</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>מוצר</th><th className="num">עלות ייצור ליחידה</th><th></th></tr>
            </thead>
            <tbody id="plist">
              {products.map((p, i) => (
                <tr key={i}>
                  <td className="name">{p.name}</td>
                  <td className="num">{fmt(p.res.unitCost)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn ghost small" onClick={() => onEditProduct(i)}>עריכה</button>{' '}
                    <button className="btn danger small" onClick={() => deleteProduct(i)}>{pendingDelete === i ? 'לחצו שוב לאישור' : 'מחיקה'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {products.length === 0 && (
          <div className="empty">עדיין לא שמרתם מוצרים. מזינים נתונים בלשונית המחשבון ולוחצים על "שמירת המוצר ברשימה".</div>
        )}
        <p className="hint">
          {memOnly
            ? 'שימו לב: הדפדפן לא מאפשר שמירה קבועה, ולכן הרשימה תיעלם בסגירת הדף.'
            : 'הרשימה נשמרת בדפדפן הזה. כשמתחברים לסנכרון (בתפריט), היא מסתנכרנת גם למכשירים אחרים.'}
        </p>
        <div className="btns">
          <button className="btn ghost" onClick={goCalc}>חזרה למחשבון</button>
        </div>
      </div>

      <div className="card tblc" style={{ marginTop: 16 }}>
        <h2>המארזים ששמרתם</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>מארז</th><th className="num">עלות המארז</th><th className="num">מחיר מכירה</th><th></th></tr>
            </thead>
            <tbody id="blist">
              {bundles.map((x, i) => (
                <tr key={i}>
                  <td className="name">{x.name}</td>
                  <td className="num">{fmt(x.res.cost)}</td>
                  <td className="num"><strong>{fmt(x.res.price)}</strong></td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn ghost small" onClick={() => editBundle(i)}>עריכה</button>{' '}
                    <button className="btn danger small" onClick={() => deleteBundle(i)}>{pendingBDelete === i ? 'לחצו שוב לאישור' : 'מחיקה'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {bundles.length === 0 && <div className="empty">עדיין לא שמרתם מארזים.</div>}
      </div>

      <div style={{ marginTop: 16 }}>
        <div className="card">
          <h2>הרכבת מארז</h2>
          <label htmlFor="bname">שם המארז</label>
          <input id="bname" value={b.bname} onChange={e => setB(s => ({ ...s, bname: e.target.value }))} onKeyDown={bundleKey} enterKeyHint="done" />

          <div className="sect">מוצרים במארז</div>
          <div className="brow" style={{ fontSize: '.78rem', color: 'var(--muted)', margin: '8px 0 6px' }}>
            <div>מוצר מהרשימה</div><div>כמות במארז</div><div>עלות ליחידה</div><div></div>
          </div>
          <div id="brows">
            {b.rows.map((r, i) => (
              <div className="brow" key={i}>
                <select value={r[0]} onChange={e => setRow(i, 0, e.target.value)}>
                  <option value="">בחרו מוצר</option>
                  {products.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select>
                <input type="number" inputMode="numeric" min="0" step="1" value={r[1]} onChange={e => setRow(i, 1, e.target.value)} onKeyDown={bundleKey} enterKeyHint="done" />
                <span className="pcost">{bc.unitCosts[i] !== null && bc.unitCosts[i] !== undefined ? fmt(bc.unitCosts[i]) : '-'}</span>
                <button className="del" title="מחיקה" onClick={() => delRow(i)}>✕</button>
              </div>
            ))}
          </div>
          <div className="btns">
            <button className="btn ghost" onClick={addRow}>+ הוספת מוצר למארז</button>
          </div>
          <p className="hint">בוחרים מוצר מהרשימה ומזינים כמה יחידות ממנו נכנסות למארז. העלות ליחידה נלקחת מהמוצר השמור.</p>

          <div className="sect">אריזה</div>
          <div className="row" style={{ marginTop: 8 }}>
            <div>
              <label htmlFor="bpack">אריזה מהרשימה</label>
              <select id="bpack" value={b.pack} onChange={e => setB(s => ({ ...s, pack: e.target.value }))}>
                <option value="">-</option>
                {packs.map((p, i) => <option key={i} value={i}>{p.name} ({p.price} ₪)</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="bprofit">רווח רצוי (%)</label>
              <input id="bprofit" type="number" min="0" step="1" value={b.profit} onChange={e => setB(s => ({ ...s, profit: e.target.value }))} />
            </div>
          </div>
          <label className="check">
            <input type="checkbox" id="bpackmark" checked={b.mark} onChange={e => setB(s => ({ ...s, mark: e.target.checked }))} /> להוסיף רווח גם על האריזה
          </label>
          <p className="hint">בלי הסימון, האריזה נמכרת לפי עלות בלבד. עם הסימון, גם עליה מוסף אותו אחוז רווח.</p>
        </div>

        <div className="card">
          <h2>תוצאות המארז</h2>
          <table className="calc-table">
            <tbody>
              <tr><td>עלות המוצרים במארז</td><td id="b-items">{fmt(bc.itemsCost)}</td></tr>
              <tr><td>אריזה</td><td id="b-pack">{fmt(bc.pkg)}</td></tr>
              <tr className="tot"><td>עלות המארז</td><td id="b-cost">{fmt(bc.cost)}</td></tr>
            </tbody>
          </table>
          <div className="lbl" style={{ marginTop: 12 }}>מחיר מכירה למארז</div>
          <div className="big" id="b-price">{fmt(bc.price)}</div>
          <div className="btns">
            <button className="btn" id="bsavebtn" onClick={saveBundle} disabled={!bc.result}>שמירת המארז</button>
            <button className="btn danger" onClick={clearBundle}>ניקוי מארז</button>
          </div>
          <div className="status" id="bstatus">{bstatus}</div>
        </div>
      </div>
    </div>
  );
}
