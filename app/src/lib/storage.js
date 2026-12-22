import { useCallback, useRef, useState } from 'react';

// אותם מפתחות בדיוק כמו בגרסה הישנה: הנתונים משותפים בין שתי הגרסאות.
export const LS = {
  products: 'pricing-products-v1',
  packs: 'pricing-packs-v1',
  bundles: 'pricing-bundles-v1',
  ledger: 'pricing-ledger-v1',
  opening: 'pricing-ledger-open-v1',
  settings: 'pricing-calc-settings-v1',
};

function readArray(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}

function loadAll() {
  let opening = 0;
  try { opening = parseFloat(localStorage.getItem(LS.opening)) || 0; } catch (e) { /* ignore */ }
  return {
    products: readArray(LS.products),
    packs: readArray(LS.packs),
    bundles: readArray(LS.bundles),
    ledger: readArray(LS.ledger),
    opening,
  };
}

function save(k, v) {
  try {
    localStorage.setItem(LS[k], k === 'opening' ? String(v) : JSON.stringify(v));
    return true;
  } catch (e) {
    return false;
  }
}

// ערכת הנתונים המרכזית: מוצרים, אריזות, מארזים, רשומות ויתרת פתיחה.
// update(k, value | fn) שומר בדפדפן ושולח לענן (אם מחובר).
export function useData() {
  const [data, setData] = useState(loadAll);
  const [memOnly, setMemOnly] = useState(false);
  const ref = useRef(data);
  const pushRef = useRef(null);

  const update = useCallback((k, v) => {
    const next = typeof v === 'function' ? v(ref.current[k]) : v;
    ref.current = { ...ref.current, [k]: next };
    setData(ref.current);
    if (!save(k, next)) setMemOnly(true);
    if (pushRef.current) pushRef.current(k);
  }, []);

  // החלה של נתון שהגיע מהענן: שומר בדפדפן בלי לשלוח חזרה
  const applyCloud = useCallback((k, json) => {
    let next;
    if (k === 'opening') {
      next = parseFloat(json) || 0;
    } else {
      next = JSON.parse(json);
      if (!Array.isArray(next)) return;
    }
    ref.current = { ...ref.current, [k]: next };
    setData(ref.current);
    try { localStorage.setItem(LS[k], json); } catch (e) { /* ignore */ }
  }, []);

  return { data, update, applyCloud, ref, pushRef, memOnly };
}
