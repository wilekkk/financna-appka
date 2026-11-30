import { MONTH_NAMES } from '../constants';

export function getRemainingAmount(item) {
  const amount = Math.abs(item?.transaction?.amount || 0);
  const clearings = Array.isArray(item?.clearing) ? item.clearing : item?.clearing ? [item.clearing] : [];
  return Math.max(0, amount - clearings.reduce((sum, clearing) => sum + (clearing.amount || 0), 0));
}

const SPLIT_KEYS = ['needs', 'wants', 'savings'];
const toCents = value => Math.round(value * 100);

// Rozdelenie sumy podľa percent na celé centy. Ak percentá dávajú spolu 100, časti dajú presne
// pôvodnú sumu: cent, ktorý by sa stratil alebo pribudol zaokrúhlením, dostane časť s najväčším zvyškom.
// Napr. 10,01 € na 50 / 50 % -> 5,01 € + 5,00 € (nie 5,01 + 5,01 = 10,02 €).
export function splitAmount(amount, splits = {}) {
  const cents = toCents(Math.abs(amount || 0));
  const pcts = SPLIT_KEYS.map(k => Number(splits?.[k]) || 0);
  const raw = pcts.map(p => (cents * p) / 100);
  const sumPct = pcts.reduce((s, p) => s + p, 0);
  let parts;
  if (Math.abs(sumPct - 100) > 0.01) {
    parts = raw.map(Math.round); // neúplné rozdelenie (appka ho ukáže ako chybu): každá časť zvlášť
  } else {
    parts = raw.map(Math.floor);
    const byRemainder = [0, 1, 2]
      .filter(i => pcts[i] > 0)
      .sort((a, b) => (raw[b] - parts[b]) - (raw[a] - parts[a]) || pcts[b] - pcts[a]);
    let rest = cents - parts.reduce((s, p) => s + p, 0);
    for (let i = 0; rest > 0 && byRemainder.length; i = (i + 1) % byRemainder.length, rest--) parts[byRemainder[i]] += 1;
    for (let i = byRemainder.length - 1; rest < 0 && i >= 0; i--) {
      if (parts[byRemainder[i]] > 0) { parts[byRemainder[i]] -= 1; rest++; }
    }
  }
  return Object.fromEntries(SPLIT_KEYS.map((k, i) => [k, parts[i] / 100]));
}

export function calcMonthTotals(history, creditHistory) {
  const cents = { needs: 0, wants: 0, savings: 0 };
  history.forEach(item => {
    const abs = getRemainingAmount(item);
    if (item.category === 'split') {
      const parts = splitAmount(abs, item.splits);
      SPLIT_KEYS.forEach(k => { cents[k] += toCents(parts[k]); });
    } else if (item.category in cents) {
      cents[item.category] += toCents(abs);
    }
  });
  // Súčty sa rátajú v centoch, aby sa pri veľa transakciách nenahromadili chyby desatinných čísel.
  const catTotals = { needs: cents.needs / 100, wants: cents.wants / 100, savings: cents.savings / 100 };
  const totalExpenses = (cents.needs + cents.wants + cents.savings) / 100;
  const totalIncome   = creditHistory.reduce((s, i) => s + toCents(getRemainingAmount(i)), 0) / 100;
  return { totalIncome, totalExpenses, catTotals };
}

// Totals per subcategory. Subcategories deleted in settings are kept under the name stored on the transaction.
export function calcSubcategoryTotals(items, customCategories) {
  const totals = new Map(customCategories.map(category => [category.id, { ...category, total: 0 }]));
  items.forEach(item => {
    const subcategory = item.subcategory;
    if (!subcategory) return;
    if (!totals.has(subcategory.id)) {
      const type = subcategory.type || (item.transaction.amount >= 0 ? 'income' : 'expense');
      totals.set(subcategory.id, { ...subcategory, type, total: 0 });
    }
    totals.get(subcategory.id).total += getRemainingAmount(item);
  });
  return [...totals.values()]
    .filter(category => category.total > 0)
    .sort((a, b) => b.total - a.total);
}

export function generateMonths(year = new Date().getFullYear()) {
  return MONTH_NAMES.map((name, m) => ({
    key: `${year}-${String(m + 1).padStart(2, '0')}`,
    label: name,
  }));
}

// Roky, medzi ktorými sa dá prepínať: od roka pred najstarším rokom s dátami
// (aby sa dali nahrať aj staršie výpisy) po aktuálny rok.
export function getYearRange(monthsData, currentYear) {
  const dataYears = Object.keys(monthsData).map(key => Number(key.slice(0, 4)));
  return { min: Math.min(currentYear, ...dataYears) - 1, max: currentYear };
}

// Mesiac posunutý o delta mesiacov, aj cez hranicu roka: shiftMonth('2026-12', 1) -> január 2027.
export function shiftMonth(key, delta) {
  const [year, month] = key.split('-').map(Number);
  const index = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(index / 12);
  const newMonth = index % 12;
  return { key: `${newYear}-${String(newMonth + 1).padStart(2, '0')}`, label: MONTH_NAMES[newMonth] };
}
