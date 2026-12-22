import { useRef, useState } from 'react';

export default function Packaging({ packs, update }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [status, setStatus] = useState('');
  const nameRef = useRef(null);
  const priceRef = useRef(null);

  const save = () => {
    const n = name.trim();
    const p = price.trim();
    if (!n) { setStatus('כתבו שם לאריזה'); nameRef.current.focus(); return; }
    if (p === '' || isNaN(parseFloat(p))) { setStatus('כתבו עלות לאריזה'); priceRef.current.focus(); return; }
    const idx = packs.findIndex(x => x.name === n);
    const verb = idx >= 0 ? 'עודכנה' : 'נוספה';
    update('packs', list => {
      const next = list.slice();
      if (idx >= 0) next[idx] = { ...next[idx], price: p }; else next.push({ name: n, price: p });
      return next;
    });
    setName('');
    setPrice('');
    nameRef.current.focus();
    setStatus(`${verb}: ${n} (${p} ₪)`);
  };

  const newKey = (e, which) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (which === 'name' && !price.trim()) priceRef.current.focus();
    else save();
  };
  const rowKey = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.target.blur();
    setStatus('השינוי נשמר');
  };
  const edit = (i, k, v) => update('packs', list => list.map((p, x) => (x === i ? { ...p, [k]: v } : p)));
  const remove = i => update('packs', list => list.filter((_, x) => x !== i));

  return (
    <div>
      <div className="card">
        <h2>אריזות</h2>
        <div className="prow phead pnew"><div>שם האריזה</div><div>עלות (₪)</div></div>
        <div className="prow pnew">
          <input id="pk-name" ref={nameRef} value={name} onChange={e => setName(e.target.value)} enterKeyHint="next" onKeyDown={e => newKey(e, 'name')} />
          <input id="pk-price" ref={priceRef} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} enterKeyHint="done" onKeyDown={e => newKey(e, 'price')} style={{ textAlign: 'center' }} />
        </div>
        <div className="btns">
          <button className="btn" onClick={save}>שמירת האריזה</button>
        </div>
        <div className="status" id="pk-status">{status}</div>
        <div className="prow phead" style={{ marginTop: 14 }}><div>האריזות השמורות</div><div></div><div></div></div>
        <div id="packlist">
          {packs.length === 0 && <div className="empty">אין אריזות</div>}
          {packs.map((p, i) => (
            <div className="prow" key={i}>
              <input value={p.name} onChange={e => edit(i, 'name', e.target.value)} onKeyDown={rowKey} />
              <input type="number" inputMode="decimal" min="0" step="0.01" value={p.price} onChange={e => edit(i, 'price', e.target.value)} onKeyDown={rowKey} style={{ textAlign: 'center' }} />
              <button className="del" onClick={() => remove(i)}>✕</button>
            </div>
          ))}
        </div>
        <p className="hint">מחיר האריזה מזינים לכל מארז. האריזות האלה מופיעות בלשונית "מארזים" לבחירה.</p>
      </div>
    </div>
  );
}
