import { useEffect, useRef, useState } from 'react';
import { UNITS, ROUND_OPTIONS, fmt } from '../lib/pricing';

export default function Calculator({ form, setForm, calc, remember, setRemember, status, onSave, onClear, addIngRow }) {
  const [copied, setCopied] = useState('');
  const [clearArmed, setClearArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setIng = (i, j, v) =>
    setForm(f => ({ ...f, ings: f.ings.map((r, x) => (x === i ? r.map((c, y) => (y === j ? v : c)) : r)) }));
  const delIng = i => setForm(f => ({ ...f, ings: f.ings.filter((_, x) => x !== i) }));

  const clickClear = () => {
    if (!clearArmed) {
      setClearArmed(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setClearArmed(false), 4000);
      return;
    }
    clearTimeout(timer.current);
    setClearArmed(false);
    onClear();
  };

  const copyResult = () => {
    const lines = [
      `מחשבון תמחור: ${form.pname}`,
      `מחיר מכירה ליחידה: ${fmt(calc.unitPrice)}`,
      `עלות ייצור ליחידה: ${fmt(calc.unitCost)}`,
    ].join('\n');
    const done = () => setCopied('הועתק');
    const fail = () => setCopied('לא ניתן להעתיק. סמנו את הטקסט ידנית.');
    try { navigator.clipboard.writeText(lines).then(done, fail); } catch (e) { fail(); }
  };

  return (
    <div>
      <div className="grid">
        <div>
          <div className="card">
            <h2>1. פרטי המוצר</h2>
            <label htmlFor="pname">שם המוצר</label>
            <input id="pname" value={form.pname} onChange={e => set('pname', e.target.value)} />
            <div className="row" style={{ marginTop: 10 }}>
              <div>
                <label htmlFor="yield">כמות יחידות שיוצאות מהמנה</label>
                <input id="yield" type="number" min="1" step="any" value={form.yield} onChange={e => set('yield', e.target.value)} />
              </div>
              <div>
                <label htmlFor="waste">יחידות פחת במנה (נשברו, נפסלו)</label>
                <input id="waste" type="number" min="0" step="1" value={form.waste} onChange={e => set('waste', e.target.value)} />
              </div>
            </div>
          </div>

          <div className="card">
            <h2>2. מרכיבים למנה</h2>
            <div className="ingwrap">
              <div className="ing head">
                <div>מרכיב</div><div>כמות שימוש</div><div>יחידה</div><div>מחיר האריזה (₪)</div><div>כמות באריזה</div><div></div>
              </div>
              <div id="ings">
                {form.ings.map((r, i) => (
                  <div className="ing" key={i}>
                    <input value={r[0]} onChange={e => setIng(i, 0, e.target.value)} />
                    <input type="number" min="0" step="0.01" value={r[1]} onChange={e => setIng(i, 1, e.target.value)} />
                    <select value={r[2]} onChange={e => setIng(i, 2, e.target.value)}>
                      {UNITS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                    <input type="number" min="0" step="0.01" value={r[3]} onChange={e => setIng(i, 3, e.target.value)} />
                    <input type="number" min="0" step="0.01" value={r[4]} onChange={e => setIng(i, 4, e.target.value)} />
                    <button className="del" title="מחיקה" onClick={() => delIng(i)}>✕</button>
                  </div>
                ))}
              </div>
            </div>
            <div className="btns">
              <button className="btn ghost" onClick={addIngRow}>+ הוספת מרכיב</button>
            </div>
            <p className="hint">המחשב מחשב את העלות לפי כמות השימוש חלקי כמות האריזה, כפול מחיר האריזה. דוגמאות:</p>
            <p className="hint">• דבש: 60 גרם מתוך אריזה של 500 גרם שעלתה 45 ₪, כלומר 5.40 ₪.</p>
            <p className="hint">• ביצים: 2 יחידות מתוך אריזה של 12 שעלתה 20 ₪, כלומר 3.33 ₪.</p>
            <p className="hint">• מים או חלב בליטרים: בוחרים מ״ל ומזינים את גודל הבקבוק במ״ל.</p>
          </div>

          <div className="card">
            <h2>3. עבודה, חשמל ומים</h2>
            <div className="row">
              <div>
                <label htmlFor="mins">זמן עבודה למנה (דקות)</label>
                <input id="mins" type="number" min="0" step="1" value={form.mins} onChange={e => set('mins', e.target.value)} />
              </div>
              <div>
                <label htmlFor="wage">שכר שעתי (₪)</label>
                <input id="wage" type="number" min="0" step="1" value={form.wage} onChange={e => set('wage', e.target.value)} />
              </div>
            </div>
            <div className="row">
              <div>
                <label htmlFor="overhead">חשמל ומים (% מעלות החומרים והעבודה)</label>
                <input id="overhead" type="number" min="0" step="1" value={form.overhead} onChange={e => set('overhead', e.target.value)} />
              </div>
              <div>
                <label htmlFor="margin">רווח רצוי (% שמוסף על העלות)</label>
                <input id="margin" type="number" min="0" step="1" value={form.margin} onChange={e => set('margin', e.target.value)} />
              </div>
            </div>
            <div className="row">
              <div>
                <label htmlFor="round">עיגול המחיר</label>
                <select id="round" value={form.round} onChange={e => set('round', e.target.value)}>
                  {ROUND_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </div>
            </div>
            <label className="check">
              <input type="checkbox" id="remember" checked={remember} onChange={e => setRemember(e.target.checked)} /> זכרו את ההגדרות הכלליות (שכר, חשמל ומים, רווח, עיגול) בדפדפן הזה
            </label>
          </div>
        </div>

        <div>
          <div className="card" style={{ position: 'sticky', top: 10 }}>
            <h2>תוצאות</h2>
            <div className="lbl">מחיר מכירה ליחידה</div>
            <div className="big" id="final">{fmt(calc.unitPrice)}</div>
            <div className="warn" id="warn"></div>

            <table className="calc-table" style={{ marginTop: 12 }}>
              <tbody>
                <tr><td>חומרים ליחידה (כולל פחת)</td><td id="r-ing">{fmt(calc.perUnit.ing)}</td></tr>
                <tr><td>עבודה ליחידה</td><td id="r-labor">{fmt(calc.perUnit.labor)}</td></tr>
                <tr><td>חשמל ומים ליחידה</td><td id="r-fixed">{fmt(calc.perUnit.fixed)}</td></tr>
                <tr className="tot"><td>עלות ייצור ליחידה</td><td id="r-cost">{fmt(calc.unitCost)}</td></tr>
                <tr><td>עלות למנה שלמה</td><td id="r-batch">{fmt(calc.batchCost)}</td></tr>
              </tbody>
            </table>
            <p className="hint">המחיר הוא עלות ייצור ליחידה כפול (1 + אחוז הרווח). לדוגמה: עלות 10 ₪ ורווח 40% נותנים מחיר 14 ₪.</p>

            <div className="btns">
              <button className="btn" id="savebtn" disabled={!calc.result} onClick={onSave}>שמירת המוצר ברשימה</button>
              <button className="btn ghost" onClick={copyResult}>העתקת סיכום</button>
              <button className="btn danger" id="clearbtn" onClick={clickClear}>{clearArmed ? 'לחצו שוב לאישור ניקוי' : 'ניקוי נתונים'}</button>
            </div>
            <div className="status" id="savestatus">{status}</div>
            <p className="hint" id="copied">{copied}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
