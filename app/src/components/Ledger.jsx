import { useEffect, useState } from 'react';
import { LEDGER_CATS, fmt, monthItems, monthSummary, monthlyTable, todayStr } from '../lib/pricing';

export default function Ledger({ active, ledger, opening, update }) {
  const [type, setType] = useState('out');
  const [date, setDate] = useState(todayStr);
  const [cat, setCat] = useState(LEDGER_CATS.out[0]);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [status, setStatus] = useState('');
  const [month, setMonth] = useState(() => todayStr().slice(0, 7));
  const [openText, setOpenText] = useState(opening ? String(opening) : '');
  const [importStatus, setImportStatus] = useState('');
  const [pending, setPending] = useState(-1);

  useEffect(() => { if (active) setPending(-1); }, [active]);
  // עדכון שהגיע מהענן
  useEffect(() => {
    setOpenText(t => ((parseFloat(t) || 0) === opening ? t : (opening ? String(opening) : '')));
  }, [opening]);

  const changeType = t => { setType(t); setCat(LEDGER_CATS[t][0]); };

  const add = () => {
    const amt = parseFloat(amount);
    if (!date || !(amt > 0)) { setStatus('צריך תאריך וסכום גדול מאפס'); return; }
    update('ledger', list => [...list, { type, date, amount: amt, cat, desc: desc.trim() }]);
    setAmount('');
    setDesc('');
    setStatus('נשמר');
  };
  const remove = i => {
    if (pending !== i) { setPending(i); return; }
    update('ledger', list => list.filter((_, x) => x !== i));
    setPending(-1);
  };
  const changeOpening = v => {
    setOpenText(v);
    update('opening', parseFloat(v) || 0);
  };

  const onImport = e => {
    const input = e.target;
    const f = input.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const rows = Array.isArray(data) ? data : data.records;
        if (!Array.isArray(rows)) throw new Error('not array');
        if (!Array.isArray(data) && data.openingBalance !== undefined) {
          const ob = parseFloat(data.openingBalance) || 0;
          update('opening', ob);
          setOpenText(ob ? String(ob) : '');
        }
        let added = 0;
        update('ledger', list => {
          const key = r => [r.type, r.date, r.amount, r.desc].join('|');
          const seen = new Set(list.map(key));
          const next = list.slice();
          rows.forEach(r => {
            const amt = parseFloat(r && r.amount);
            if (!r || !['in', 'out'].includes(r.type) || !r.date || !(amt > 0)) return;
            const rec = { type: r.type, date: r.date, amount: amt, cat: r.cat || 'אחר', desc: (r.desc || '').trim() };
            if (seen.has(key(rec))) return;
            seen.add(key(rec));
            next.push(rec);
            added++;
          });
          return next;
        });
        setImportStatus(`נוספו ${added} רשומות. בוחרים חודש בסיכום כדי לראות אותן.`);
      } catch (err) {
        setImportStatus('הקובץ לא תקין');
      }
    };
    reader.readAsText(f);
    input.value = '';
  };

  const sum = monthSummary(ledger, opening, month);
  const items = monthItems(ledger, opening, month);
  const table = monthlyTable(ledger, opening);
  const catRows = Object.entries(sum.cats);

  return (
    <div>
      <div className="card">
        <h2>רישום חדש</h2>
        <div className="row">
          <div>
            <label htmlFor="l-type">סוג</label>
            <select id="l-type" value={type} onChange={e => changeType(e.target.value)}>
              <option value="in">הכנסה</option><option value="out">הוצאה</option>
            </select>
          </div>
          <div><label htmlFor="l-date">תאריך</label><input id="l-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        </div>
        <div className="row">
          <div>
            <label htmlFor="l-cat">קטגוריה</label>
            <select id="l-cat" value={cat} onChange={e => setCat(e.target.value)}>
              {LEDGER_CATS[type].map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div><label htmlFor="l-amount">סכום (₪)</label><input id="l-amount" type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></div>
        </div>
        <label htmlFor="l-desc">תיאור</label>
        <input id="l-desc" value={desc} onChange={e => setDesc(e.target.value)} />
        <div className="btns"><button className="btn" onClick={add}>שמירה</button></div>
        <div className="status" id="l-status">{status}</div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>סיכום לחודש</h2>
        <label htmlFor="l-month">חודש</label>
        <input id="l-month" type="month" value={month} onChange={e => setMonth(e.target.value)} />
        <label htmlFor="l-open" style={{ marginTop: 10 }}>יתרת פתיחה (₪), היתרה בתחילת הפעילות</label>
        <input id="l-open" type="number" step="0.01" value={openText} onChange={e => changeOpening(e.target.value)} />
        <table className="calc-table" style={{ marginTop: 10 }}>
          <tbody>
            <tr><td>הכנסות</td><td id="s-in">{fmt(sum.inc)}</td></tr>
            <tr><td>הוצאות</td><td id="s-out">{fmt(sum.bizOut)}</td></tr>
            <tr><td>רווח (הכנסות פחות הוצאות)</td><td id="s-profit">{fmt(sum.profit)}</td></tr>
            <tr><td>מעשר</td><td id="s-tithe">{fmt(sum.tithe)}</td></tr>
            <tr><td>משיכת בעלים</td><td id="s-draw">{fmt(sum.draw)}</td></tr>
            <tr><td>יתרת החודש (אחרי מעשר)</td><td id="s-balance">{fmt(sum.balance)}</td></tr>
            <tr className="tot"><td>יתרה מצטברת בסוף החודש</td><td id="s-cum">{fmt(sum.cumEnd)}</td></tr>
          </tbody>
        </table>
        <div className="lbl" style={{ marginTop: 12 }}>הוצאות לפי קטגוריה</div>
        <table className="calc-table" id="s-cats">
          <tbody>
            {catRows.length
              ? catRows.map(([c, v]) => <tr key={c}><td>{c}</td><td>{fmt(v)}</td></tr>)
              : <tr><td className="empty">אין הוצאות בחודש הזה</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>סיכום יתרה לפי חודשים</h2>
        <div className="scroll">
          <table className="calc-table" id="s-months">
            {table.length ? (
              <>
                <thead>
                  <tr><th>חודש</th><th className="num">הכנסות</th><th className="num">הוצאות</th><th className="num">מעשר</th><th className="num">משיכת בעלים</th><th className="num">יתרת חודש</th><th className="num">יתרה מצטברת</th></tr>
                </thead>
                <tbody>
                  {table.map(r => (
                    <tr key={r.m}>
                      <td>{r.m.split('-').reverse().join('/')}</td>
                      <td className="num" data-l="הכנסות">{fmt(r.inc)}</td>
                      <td className="num" data-l="הוצאות">{fmt(r.out)}</td>
                      <td className="num" data-l="מעשר">{fmt(r.tithe)}</td>
                      <td className="num" data-l="משיכת בעלים">{fmt(r.draw)}</td>
                      <td className="num" data-l="יתרת חודש">{fmt(r.bal)}</td>
                      <td className="num" data-l="יתרה מצטברת"><strong>{fmt(r.running)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </>
            ) : (
              <tbody><tr><td className="empty">אין רשומות</td></tr></tbody>
            )}
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>ייבוא רשומות</h2>
        <p className="hint">בוחרים קובץ JSON עם רשומות. רשומות שכבר קיימות (אותו סוג, תאריך, סכום ותיאור) לא יוכפלו.</p>
        <input type="file" id="l-file" accept="application/json,.json" onChange={onImport} />
        <div className="status" id="l-import-status">{importStatus}</div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>רשומות החודש</h2>
        <div id="l-list" className="llist">
          {items.map(r => {
            const isIn = r.type === 'in';
            const ask = pending === r.i;
            return (
              <div className="li" key={r.i}>
                <div className="li-main">
                  <div className="li-title">{r.desc || r.cat}</div>
                  <div className="li-sub">{r.cat} · {r.date.split('-').reverse().join('/')}</div>
                </div>
                <div className="li-bal" dir="ltr">{fmt(r.bal)}</div>
                <div className={'li-amt ' + (isIn ? 'in' : 'out')} dir="ltr">{isIn ? '+' : '-'}{fmt(r.amount)}</div>
                <button className={'li-x' + (ask ? ' ask' : '')} onClick={() => remove(r.i)} aria-label="מחיקה">{ask ? 'בטוח?' : '×'}</button>
              </div>
            );
          })}
        </div>
        {items.length === 0 && <div id="l-empty" className="empty">אין רשומות לחודש הזה.</div>}
      </div>
    </div>
  );
}
