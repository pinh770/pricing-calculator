import { useEffect, useMemo, useState } from 'react';
import Calculator from './components/Calculator';
import Packaging from './components/Packaging';
import Products from './components/Products';
import Quote from './components/Quote';
import Ledger from './components/Ledger';
import { calcProduct, emptyIng, fmt, normalizeIngs } from './lib/pricing';
import { LS, useData } from './lib/storage';
import { useSync } from './lib/sync';

const TAB_NAMES = { calc: 'מחשבון', pack: 'אריזות', list: 'מוצרים ומחירים', quote: 'הצעת מחיר', ledger: 'הכנסות והוצאות' };
const MENU = ['calc', 'pack', 'list', 'quote', 'ledger'];
const GENERAL = ['wage', 'overhead', 'margin', 'round'];
const FIELDS = ['pname', 'yield', 'waste', 'mins', 'wage', 'overhead', 'margin', 'round'];

const defaultForm = () => ({
  pname: '', yield: '', waste: '', mins: '',
  wage: '85', overhead: '15', margin: '40', round: '0.5',
  ings: [emptyIng()],
});

function loadInitialForm() {
  const f = defaultForm();
  let remember = false;
  try {
    const raw = localStorage.getItem(LS.settings);
    if (raw) {
      const s = JSON.parse(raw);
      GENERAL.forEach(id => { if (s[id] !== undefined) f[id] = s[id]; });
      remember = true;
    }
  } catch (e) { /* ignore */ }
  return { form: f, remember };
}

const str = v => (v === undefined || v === null ? '' : String(v));

// מחיל מצב שמור של מוצר על הטופס (כמו applyState בגרסה הישנה)
function applyState(form, s) {
  const next = { ...form };
  FIELDS.forEach(id => { if (s[id] !== undefined) next[id] = s[id]; });
  next.ings = normalizeIngs(s.ings);
  return next;
}

export default function App() {
  const store = useData();
  const { data, update, memOnly } = store;
  const sync = useSync(store);

  const init = useMemo(loadInitialForm, []);
  const [form, setForm] = useState(init.form);
  const [remember, setRemember] = useState(init.remember);
  const [status, setStatus] = useState('');
  // שם המוצר שנטען לעריכה: שמירה מעדכנת אותו גם אם שינו את השם
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('calc');
  const [menu, setMenu] = useState(false);

  const calc = useMemo(() => calcProduct(form), [form]);

  // שמירת ההגדרות הכלליות בדפדפן (רק אם סומן "זכרו")
  useEffect(() => {
    try {
      if (!remember) { localStorage.removeItem(LS.settings); return; }
      const s = {};
      GENERAL.forEach(id => { s[id] = form[id]; });
      localStorage.setItem(LS.settings, JSON.stringify(s));
    } catch (e) { /* ignore */ }
  }, [remember, form.wage, form.overhead, form.margin, form.round]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetForm = f => ({ ...f, pname: '', yield: '', waste: '', mins: '', ings: [emptyIng()] });

  // f = הטופס לשמירה. keepForm=true משאיר את הטופס כמו שהוא (טעינה מקישור).
  const saveProduct = (f, keepForm) => {
    const c = calcProduct(f);
    if (!c.result) return;
    const state = {};
    FIELDS.forEach(id => { state[id] = f[id]; });
    state.ings = f.ings.map(r => [...r]);
    const name = (state.pname || '').trim() || 'ללא שם';
    const item = { name, state, res: c.result, savedAt: new Date().toISOString() };
    const oldIdx = !keepForm && editing !== null ? data.products.findIndex(p => p.name === editing) : -1;
    const sameIdx = data.products.findIndex(p => p.name === name);
    if (oldIdx >= 0 && sameIdx >= 0 && sameIdx !== oldIdx) {
      setStatus(`כבר קיים מוצר בשם ${name}. בחרו שם אחר.`);
      return;
    }
    const idx = oldIdx >= 0 ? oldIdx : sameIdx;
    const verb = idx >= 0 ? 'עודכן' : 'נוסף';
    update('products', list => {
      const next = list.slice();
      if (idx >= 0) next[idx] = item; else next.push(item);
      return next;
    });
    // שינוי שם: מעדכנים גם את המארזים שמשתמשים במוצר
    if (oldIdx >= 0 && editing !== name) {
      update('bundles', list => list.map(b => ({
        ...b,
        state: { ...b.state, rows: (b.state.rows || []).map(r => (r[0] === editing ? [name, r[1]] : r)) },
      })));
    }
    setEditing(null);
    const msg = `${verb}: ${name} (עלות ייצור ליחידה ${fmt(c.result.unitCost)}, מחיר מכירה ${fmt(c.result.final)})` +
      (memOnly ? ' - הדפדפן לא מאפשר שמירה, הרשימה תישמר רק עד סגירת הדף' : '');
    if (keepForm !== true) setForm(resetForm);
    setStatus(msg);
  };

  const editProduct = i => {
    const p = data.products[i];
    setForm(f => applyState(f, p.state));
    setEditing(p.name);
    setTab('calc');
    setStatus(`נטען לעריכה: ${p.name}. שמירה תעדכן את המוצר ברשימה.`);
  };

  const clearForm = () => {
    setEditing(null);
    setForm(resetForm);
    setStatus('נתוני המוצר נוקו. ההגדרות הכלליות והמוצרים השמורים לא השתנו.');
  };

  // טעינת מתכון מקישור: #recipe=<json>
  useEffect(() => {
    const m = location.hash.match(/^#recipe=(.+)$/);
    if (!m) return;
    try {
      const r = JSON.parse(decodeURIComponent(m[1]));
      const f = applyState(form, {
        pname: str(r.pname), yield: str(r.yield), waste: str(r.waste), mins: str(r.mins),
        ings: (r.ings || []).map(row => row.map(str)),
      });
      setForm(f);
      setTab('calc');
      saveProduct(f, true);
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* ignore */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const go = t => { setTab(t); setMenu(false); window.scrollTo(0, 0); };
  const view = t => (tab === t ? '' : 'hidden');

  return (
    <>
      <header className="topbar">
        <button className="menubtn" onClick={() => setMenu(true)} aria-label="תפריט">☰</button>
        <span id="curtitle">{TAB_NAMES[tab]}</span>
      </header>

      <nav id="sidemenu" className={'drawer' + (menu ? '' : ' hidden')}>
        <div className="scrim" onClick={() => setMenu(false)}></div>
        <div className="panel">
          <h3>תפריט</h3>
          {MENU.map(t => (
            <button key={t} className={'navitem' + (tab === t ? ' on' : '')} data-t={t} onClick={() => go(t)}>{TAB_NAMES[t]}</button>
          ))}
          <div className="syncbox">
            <div id="sync-status">סנכרון: {sync.status}</div>
            <button className="btn ghost" id="sync-btn" onClick={sync.toggle}>
              {sync.signedIn ? 'התנתקות מהסנכרון' : 'התחברות לסנכרון (גוגל)'}
            </button>
          </div>
        </div>
      </nav>

      <div className="wrap">
        <h1>מחשבון תמחור - מוצרי אפייה בריאים</h1>

        <div id="view-calc" className={view('calc')}>
          <Calculator
            form={form}
            setForm={setForm}
            calc={calc}
            remember={remember}
            setRemember={setRemember}
            status={status}
            onSave={() => saveProduct(form)}
            onClear={clearForm}
            addIngRow={() => setForm(f => ({ ...f, ings: [...f.ings, emptyIng()] }))}
          />
        </div>

        <div id="view-list" className={view('list')}>
          <Products
            active={tab === 'list'}
            products={data.products}
            packs={data.packs}
            bundles={data.bundles}
            update={update}
            round={form.round}
            memOnly={memOnly}
            onEditProduct={editProduct}
            goCalc={() => go('calc')}
          />
        </div>

        <div id="view-pack" className={view('pack')}>
          <Packaging packs={data.packs} update={update} />
        </div>

        <div id="view-quote" className={view('quote')}>
          <Quote active={tab === 'quote'} products={data.products} bundles={data.bundles} />
        </div>

        <div id="view-ledger" className={view('ledger')}>
          <Ledger active={tab === 'ledger'} ledger={data.ledger} opening={data.opening} update={update} />
        </div>
      </div>
    </>
  );
}
