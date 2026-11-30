// Súbor, ktorý podľa pokynov (aiTemplate.js) vrátila AI: výpis z banky už zatriedený.
// Stĺpce: datum, popis, suma, kategoria, podkategoria, ciel. Rozdelenie je v stĺpci kategoria
// („needs: 70 | wants: 30“), viac cieľov v stĺpci ciel („Dovolenka: 300 | Auto: 200“).
// Staršie súbory so stĺpcami needs, wants, savings a suma_ciel sa dajú nahrať tiež.
//
// Vráti { transactions, skipped, info, warnings, newSubcategories }:
// - transactions: ako pri ostatných bankách { id, store, amount, date, typ }, navyše `_ai` so zatriedením
//   (category, splits, subcategory, goals, newSubcategory). Výdavok bez platnej kategórie sa dotriedi potiahnutím.
// - newSubcategories: podkategórie, ktoré AI navrhla a používateľ ich ešte nemá
//   ({ key, name, type, count }). Používateľ v súhrne zaškrtne, ktoré sa majú vytvoriť.
// - skipped: nečitateľné riadky (rovnaké dôvody ako pri výpisoch z bánk)
// - info: súhrn na kontrolu (súčty, koľko je zatriedených…), warnings: čo appka nepoužila a prečo
import { parseCSVRow, parseAmount, CsvFormatError } from './csv';
import { formatMoney } from './format';
import { splitAmount } from './finance';

// Porovnávanie bez diakritiky a veľkých písmen: "Bývanie" = "byvanie"
export const normalizeName = value => String(value ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const headerKey = value => normalizeName(value).replace(/[\s_-]+/g, '_');

const COLUMNS = {
  datum: ['datum', 'date'],
  popis: ['popis', 'obchod', 'nazov', 'description'],
  suma: ['suma', 'amount', 'ciastka'],
  kategoria: ['kategoria', 'category'],
  needs: ['needs'],
  wants: ['wants'],
  savings: ['savings'],
  podkategoria: ['podkategoria', 'subcategory'],
  ciel: ['ciel', 'ciel_sporenia', 'goal'],
  suma_ciel: ['suma_ciel', 'suma_do_ciela', 'goal_amount'],
};

const CATEGORIES = {
  needs: ['needs', 'need', 'potreby', 'potreba', 'nevyhnutne'],
  wants: ['wants', 'want', 'priania', 'prianie', 'zelania'],
  savings: ['savings', 'saving', 'sporenie', 'usporenie', 'investicie'],
  split: ['split', 'rozdelit', 'rozdelene', 'rozdelenie'],
  prijem: ['prijem', 'prijmy', 'income'],
};
const categoryKey = value => {
  const name = normalizeName(value);
  return Object.keys(CATEGORIES).find(key => CATEGORIES[key].includes(name)) || null;
};

// "3.11.2026", "03.11.2026", "2026-11-03" -> "03.11.2026"
function normalizeDate(value) {
  const text = String(value ?? '').trim();
  let match = text.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
  if (match) {
    const [, d, m, y] = match;
    return Number(d) >= 1 && Number(d) <= 31 && Number(m) >= 1 && Number(m) <= 12
      ? `${d.padStart(2, '0')}.${m.padStart(2, '0')}.${y}` : null;
  }
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : null;
}

const round2 = value => Math.round(value * 100) / 100;
// Percentá pri split: prázdne = 0, "70 %" = 70
const percent = value => (String(value ?? '').trim() ? parseAmount(String(value).replace('%', '')) : 0);
// „needs: 70 | wants: 30“ (aj „split needs 70 % | wants 30 %“) -> { needs: 70, wants: 30, savings: 0 }.
// Neznámy názov alebo časť bez čísla -> NaN, takže rozdelenie neprejde kontrolou.
function parseSplitList(text) {
  const values = { needs: 0, wants: 0, savings: 0 };
  text.replace(/^\s*split\s*[:-]?\s*/i, '').split('|').map(part => part.trim()).filter(Boolean).forEach(part => {
    const match = part.match(/^(.*?)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*%?$/);
    const key = match && categoryKey(match[1]);
    if (key && key in values) values[key] += parseAmount(match[2]);
    else values.needs = NaN;
  });
  return values;
}

// „Dovolenka: 300 | Auto: 200“ ->[{ name: 'Dovolenka', amount: 300 }, { name: 'Auto', amount: 200 }].
// Cieľ bez sumy („Dovolenka“) má amount NaN. Suma môže mať čiarku aj znak €.
function parseGoalList(text) {
  return text.split('|').map(part => part.trim()).filter(Boolean).map(part => {
    const match = part.match(/^(.*?)\s*[:=]\s*(-?[\d\s.,]+)\s*(€|eur)?$/i);
    if (!match || !match[1]) return { name: part, amount: NaN };
    const amount = Math.abs(parseAmount(match[2]));
    return Number.isFinite(amount) ? { name: match[1], amount } : { name: part, amount: NaN };
  });
}

const goalBalance = goal => (goal.allocations || []).reduce((s, a) => s + a.amount, 0)
  - (goal.withdrawals || []).reduce((s, w) => s + w.amount, 0);

const countText = (n, one, few, many) => `${n} ${n === 1 ? one : n < 5 ? few : many}`;

export function parseAiCsv(text, { customCategories = [], savingsGoals = [] } = {}) {
  // AI niekedy pridá text pred CSV alebo za ním, prípadne ho obalí do ``` – zoberie sa len časť od hlavičky
  // (riadok so stĺpcami datum a suma) po koniec bloku kódu.
  const allLines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const isHeader = line => {
    const keys = line.split(/[;,\t]/).map(headerKey);
    return keys.some(k => COLUMNS.datum.includes(k)) && keys.some(k => COLUMNS.suma.includes(k));
  };
  const start = allLines.findIndex(isHeader);
  if (start === -1) throw new CsvFormatError('V súbore chýba hlavička so stĺpcami „datum“ a „suma“.');
  const end = allLines.findIndex((line, i) => i > start && line.trim().startsWith('```'));
  const lines = allLines.slice(start, end === -1 ? undefined : end).filter(line => line.trim());
  if (lines.length < 2) return { transactions: [], skipped: {}, info: [], warnings: [], newSubcategories: [] };

  const firstLine = lines[0];
  const delimiter = [';', '\t', ','].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best, ',');
  const headers = parseCSVRow(firstLine, delimiter).map(headerKey);
  const col = Object.fromEntries(Object.entries(COLUMNS).map(([key, aliases]) =>
    [key, headers.findIndex(h => aliases.includes(h))]));
  if (col.datum === -1) throw new CsvFormatError('V súbore chýba stĺpec „datum“.');
  if (col.suma === -1) throw new CsvFormatError('V súbore chýba stĺpec „suma“.');

  const goals = savingsGoals.filter(goal => !goal.archived);
  const balances = Object.fromEntries(goals.map(goal => [goal.id, goalBalance(goal)]));
  const findSubcategory = (name, type) => customCategories
    .find(c => c.type === type && normalizeName(c.name) === normalizeName(name));
  const findGoal = name => goals.find(goal => normalizeName(goal.name) === normalizeName(name));

  const skipped = {};
  const skip = reason => { skipped[reason] = (skipped[reason] || 0) + 1; return []; };
  const problems = { unknownCategory: new Set(), badSplit: 0, signMismatch: 0,
    unknownGoal: new Set(), goalNotSavings: 0, goalUnclassified: 0, goalBalance: 0, goalMissingAmount: 0, goalOverSum: 0 };
  const proposals = new Map(); // nové podkategórie od AI: kľúč "typ:názov" -> { key, name, type, count }

  const transactions = lines.slice(1).flatMap((line, i) => {
    const cols = parseCSVRow(line, delimiter);
    const get = key => (col[key] === -1 ? '' : String(cols[col[key]] ?? '').trim());
    if (cols.every(cell => !String(cell).trim())) return [];

    const date = normalizeDate(get('datum'));
    const parsed = parseAmount(get('suma'));
    if (!date || Number.isNaN(parsed)) return skip('invalid');
    const amount = round2(parsed);
    if (amount === 0) return skip('zero');
    const typ = amount < 0 ? 'debet' : 'kredit';
    const transaction = { id: i + 1, store: get('popis') || '(neznámy)', amount, date, typ };
    const abs = Math.abs(amount);

    // Kategória: pri výdavku needs/wants/savings/split, príjem je vždy prijem
    let category = typ === 'kredit' ? 'prijem' : null;
    let splits = null;
    const categoryText = get('kategoria');
    const key = categoryKey(categoryText);
    if (typ === 'debet') {
      // Rozdelenie: „needs: 70 | wants: 30“ v stĺpci kategoria, alebo „split“ + staré stĺpce needs/wants/savings
      const values = /\d/.test(categoryText) ? parseSplitList(categoryText)
        : key === 'split' ? { needs: percent(get('needs')), wants: percent(get('wants')), savings: percent(get('savings')) }
        : null;
      if (values) {
        const sum = values.needs + values.wants + values.savings;
        const valid = Object.values(values).every(v => Number.isFinite(v) && v >= 0) && Math.abs(sum - 100) <= 0.5;
        const whole = valid && Object.keys(values).find(k => values[k] >= 99.5); // „needs: 100“ = celé needs
        if (whole) category = whole;
        else if (valid) { category = 'split'; splits = values; } else problems.badSplit += 1;
      } else if (key === 'prijem') {
        problems.signMismatch += 1;
      } else if (key) {
        category = key;
      } else if (categoryText) {
        problems.unknownCategory.add(categoryText);
      }
    }

    // Podkategória: názov z používateľovho zoznamu (bez ohľadu na diakritiku), inak návrh novej
    const subcategoryText = get('podkategoria');
    let subcategory = null;
    let newSubcategory = null;
    if (subcategoryText) {
      const type = typ === 'debet' ? 'expense' : 'income';
      subcategory = findSubcategory(subcategoryText, type) || null;
      if (!subcategory) {
        newSubcategory = `${type}:${normalizeName(subcategoryText)}`;
        const proposal = proposals.get(newSubcategory) || { key: newSubcategory, name: subcategoryText, type, count: 0 };
        proposal.count += 1;
        proposals.set(newSubcategory, proposal);
      }
    }

    // Ciele: vklad pri výdavku na sporenie, výber pri príjme. Jedna platba môže ísť do viacerých cieľov
    // („Dovolenka: 300 | Auto: 200“). Neznámy cieľ sa preskočí, ostatné sa pripíšu.
    let goals = null;
    const goalText = get('ciel');
    if (goalText) {
      const parts = parseGoalList(goalText);
      const multi = parts.length > 1;
      // Jeden cieľ bez sumy v stĺpci ciel: suma zo stĺpca suma_ciel, inak celá suma (ako doteraz)
      if (!multi && !Number.isFinite(parts[0].amount) && get('suma_ciel')) parts[0].amount = Math.abs(parseAmount(get('suma_ciel')));
      const limit = typ === 'kredit' ? abs
        : category === 'savings' ? abs
        : category === 'split' ? splitAmount(abs, splits).savings : 0;
      const known = parts.filter(part => {
        part.goal = findGoal(part.name);
        if (!part.goal) problems.unknownGoal.add(part.name);
        return part.goal;
      });
      if (!known.length) { /* len neznáme ciele – upozornenie už je vyššie */ }
      else if (typ === 'debet' && !category) problems.goalUnclassified += 1;
      else if (limit <= 0) problems.goalNotSavings += 1;
      else if (multi && parts.some(part => !Number.isFinite(part.amount))) problems.goalMissingAmount += 1;
      else if (multi && known.reduce((s, part) => s + part.amount, 0) > limit + 0.005) problems.goalOverSum += 1;
      else {
        const ops = known.flatMap(part => {
          const value = round2(Math.min(Number.isFinite(part.amount) ? part.amount : limit, limit));
          if (value <= 0) return [];
          if (typ === 'debet') {
            balances[part.goal.id] += value;
            return [{ goalId: part.goal.id, kind: 'allocation', amount: value }];
          }
          if (value > balances[part.goal.id] + 0.005) { problems.goalBalance += 1; return []; }
          balances[part.goal.id] -= value;
          return [{ goalId: part.goal.id, kind: 'withdrawal', amount: value }];
        });
        if (ops.length) goals = ops;
      }
    }

    const ai = typ === 'debet'
      ? { category, splits, subcategory, goals, newSubcategory }
      : (subcategory || goals || newSubcategory ? { category: 'prijem', splits: null, subcategory, goals, newSubcategory } : null);
    return [ai ? { ...transaction, _ai: ai } : transaction];
  });

  // Súhrn na kontrolu pred uložením
  const debits = transactions.filter(t => t.typ === 'debet');
  const income = transactions.filter(t => t.typ === 'kredit').reduce((s, t) => s + t.amount, 0);
  const expenses = debits.reduce((s, t) => s + t.amount, 0);
  const classified = debits.filter(t => t._ai?.category).length;
  const withSubcategory = transactions.filter(t => t._ai?.subcategory).length;
  const goalOps = transactions.flatMap(t => t._ai?.goals || []);
  // Súčty po cieľoch, napr. „Dovolenka 300,00 €, Auto 200,00 €“
  const byGoal = kind => goals
    .map(goal => [goal.name, goalOps.filter(op => op.kind === kind && op.goalId === goal.id).reduce((s, op) => s + op.amount, 0)])
    .filter(([, total]) => total > 0)
    .map(([name, total]) => `${name} ${formatMoney(total)}`)
    .join(', ');
  const deposits = byGoal('allocation');
  const withdrawals = byGoal('withdrawal');

  const info = [
    `Príjmy ${formatMoney(income, { sign: true })} · výdavky ${formatMoney(expenses)}. Porovnaj súčty s výpisom z banky.`,
    `Zatriedené výdavky: ${classified} z ${debits.length}`
      + (debits.length > classified ? `. Zvyšných ${debits.length - classified} dotriedíš potiahnutím.` : '.'),
    ...(withSubcategory ? [`S podkategóriou: ${countText(withSubcategory, 'transakcia', 'transakcie', 'transakcií')}.`] : []),
    ...(deposits ? [`Vklady do cieľov: ${deposits}.`] : []),
    ...(withdrawals ? [`Výbery z cieľov: ${withdrawals}.`] : []),
  ];
  const list = set => [...set].join(', ');
  const warnings = [
    ...(problems.unknownCategory.size ? [`Neznáma kategória (${list(problems.unknownCategory)}): tieto výdavky dotriedíš potiahnutím.`] : []),
    ...(problems.badSplit ? [`${problems.badSplit} × rozdelenie nedáva spolu 100 %: dotriedíš potiahnutím.`] : []),
    ...(problems.signMismatch ? [`${problems.signMismatch} × výdavok označený ako príjem: dotriedíš potiahnutím.`] : []),
    ...(problems.unknownGoal.size ? [`Neznáme ciele (priradenie sa preskočí): ${list(problems.unknownGoal)}.`] : []),
    ...(problems.goalNotSavings ? [`${problems.goalNotSavings} × cieľ pri výdavku, ktorý nie je sporenie: priradenie sa preskočí.`] : []),
    ...(problems.goalUnclassified ? [`${problems.goalUnclassified} × cieľ pri nezatriedenom výdavku: priradenie sa preskočí.`] : []),
    ...(problems.goalMissingAmount ? [`${problems.goalMissingAmount} × rozdelenie medzi ciele bez sumy pri niektorom cieli: priradenie sa preskočí.`] : []),
    ...(problems.goalOverSum ? [`${problems.goalOverSum} × rozdelenie medzi ciele je spolu viac ako suma platby: priradenie sa preskočí.`] : []),
    ...(problems.goalBalance ? [`${problems.goalBalance} × výber z cieľa je väčší ako jeho zostatok: výber sa preskočí.`] : []),
  ];
  return { transactions, skipped, info, warnings, newSubcategories: [...proposals.values()] };
}

// Po potvrdení súhrnu: zo zaškrtnutých návrhov vzniknú nové podkategórie a transakcie sa do nich zaradia.
// Nezaškrtnuté návrhy sa zahodia (transakcia ostane bez podkategórie).
// Vráti { transactions, created } – created sú nové podkategórie { id, name, type }.
export function resolveNewSubcategories(transactions, proposals, selectedKeys, now = Date.now()) {
  const chosen = proposals.filter(p => selectedKeys.includes(p.key));
  const created = chosen.map((p, i) => ({ id: `${p.type}-${now}-${i}`, name: p.name, type: p.type }));
  const byKey = Object.fromEntries(chosen.map((p, i) => [p.key, created[i]]));
  const resolved = transactions.map(t => {
    if (!t._ai?.newSubcategory) return t;
    const { newSubcategory, ...ai } = t._ai;
    return { ...t, _ai: byKey[newSubcategory] ? { ...ai, subcategory: byKey[newSubcategory] } : ai };
  });
  return { transactions: resolved, created };
}
