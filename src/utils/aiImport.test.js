import { parseAiCsv, resolveNewSubcategories } from './aiImport';
import { CsvFormatError } from './csv';
import { AI_HEADER } from './aiTemplate';

const customCategories = [
  { id: 'food', name: 'Jedlo', type: 'expense' },
  { id: 'home', name: 'Bývanie', type: 'expense' },
  { id: 'salary', name: 'Hlavný príjem', type: 'income' },
];
const savingsGoals = [
  { id: 1, name: 'Dovolenka', allocations: [{ id: 'i', initial: true, amount: 300 }], withdrawals: [] },
  { id: 2, name: 'Staré auto', archived: true, allocations: [], withdrawals: [] },
];
const parse = rows => parseAiCsv([AI_HEADER, ...rows].join('\n'), { customCategories, savingsGoals });

test('zatriedené výdavky, rozdelenie, podkategórie a príjem', () => {
  const { transactions, skipped, warnings } = parse([
    '03.11.2026,Lidl,-54.20,needs,Jedlo,',
    '05.11.2026,Tesco,"-98,90",needs: 70 | wants: 30,jedlo,',
    '07.11.2026,Kino,-12.00,Priania,,',
    '10.11.2026,Výplata,2840.00,prijem,Hlavný príjem,',
  ]);
  expect(skipped).toEqual({});
  expect(warnings).toEqual([]);
  expect(transactions.map(t => [t.store, t.amount, t.date, t.typ, t._ai?.category, t._ai?.splits, t._ai?.subcategory?.id])).toEqual([
    ['Lidl', -54.2, '03.11.2026', 'debet', 'needs', null, 'food'],
    ['Tesco', -98.9, '05.11.2026', 'debet', 'split', { needs: 70, wants: 30, savings: 0 }, 'food'],
    ['Kino', -12, '07.11.2026', 'debet', 'wants', null, undefined],
    ['Výplata', 2840, '10.11.2026', 'kredit', 'prijem', null, 'salary'],
  ]);
});

test('súhrn: súčty, počet zatriedených a vklady do cieľov', () => {
  const { info } = parse([
    '03.11.2026,Lidl,-50.00,needs,,',
    '04.11.2026,Neistý nákup,-10.00,,,',
    '06.11.2026,Prevod na sporenie,-200.00,savings,,Dovolenka',
    '10.11.2026,Výplata,1000.00,prijem,,',
  ]);
  const text = info.join(' | ').replace(/\s/g, ' ');
  expect(text).toContain('Príjmy +1 000,00 € · výdavky −260,00 €');
  expect(text).toContain('Zatriedené výdavky: 2 z 3. Zvyšných 1 dotriedíš potiahnutím.');
  expect(text).toContain('Vklady do cieľov: Dovolenka 200,00 €.');
});

test('jedna platba rozdelená medzi viac cieľov', () => {
  const goals = [
    { id: 1, name: 'Dovolenka', allocations: [{ id: 'i', initial: true, amount: 100 }], withdrawals: [] },
    { id: 3, name: 'Auto', allocations: [{ id: 'j', initial: true, amount: 50 }], withdrawals: [] },
  ];
  const { transactions, warnings, info } = parseAiCsv([AI_HEADER,
    '06.11.2026,Prevod na sporenie,-500.00,savings,,Dovolenka: 300 | Auto: 200',
    '07.11.2026,Hypermarket,-100.00,needs: 50 | wants: 30 | savings: 20,,"dovolenka: 10,50 € | Auto=5"',
    '08.11.2026,Prevod,-100.00,savings,,Dovolenka: 80 | Auto: 30',      // spolu viac ako platba
    '09.11.2026,Prevod,-100.00,savings,,Dovolenka: 50 | Auto',          // pri Aute chýba suma
    '10.11.2026,Prevod,-100.00,savings,,Dovolenka: 40 | Byt: 60',       // Byt neexistuje, Dovolenka sa pripíše
    '11.11.2026,Výber zo sporenia,500.00,prijem,,Dovolenka: 400 | Auto: 100',
    '12.11.2026,Výber zo sporenia,300.00,prijem,,Dovolenka: 100 | Auto: 200', // zostatky sú už len 50,50 a 155
  ].join('\n'), { customCategories, savingsGoals: goals });
  expect(transactions.map(t => t._ai?.goals ?? null)).toEqual([
    [{ goalId: 1, kind: 'allocation', amount: 300 }, { goalId: 3, kind: 'allocation', amount: 200 }],
    [{ goalId: 1, kind: 'allocation', amount: 10.5 }, { goalId: 3, kind: 'allocation', amount: 5 }],
    null,
    null,
    [{ goalId: 1, kind: 'allocation', amount: 40 }],
    [{ goalId: 1, kind: 'withdrawal', amount: 400 }, { goalId: 3, kind: 'withdrawal', amount: 100 }],
    null,
  ]);
  expect(warnings).toEqual([
    'Neznáme ciele (priradenie sa preskočí): Byt.',
    '1 × rozdelenie medzi ciele bez sumy pri niektorom cieli: priradenie sa preskočí.',
    '1 × rozdelenie medzi ciele je spolu viac ako suma platby: priradenie sa preskočí.',
    '2 × výber z cieľa je väčší ako jeho zostatok: výber sa preskočí.',
  ]);
  const text = info.join(' | ').replace(/\s/g, ' ');
  expect(text).toContain('Vklady do cieľov: Dovolenka 350,50 €, Auto 205,00 €.');
  expect(text).toContain('Výbery z cieľov: Dovolenka 400,00 €, Auto 100,00 €.');
});

test('ciele: vklad pri sporení (aj časť pri split), výber pri príjme, nie viac ako zostatok', () => {
  const { transactions, warnings } = parse([
    '06.11.2026,Prevod na sporenie,-200.00,savings,,Dovolenka: 150',
    '07.11.2026,Hypermarket,-100.00,needs: 50 | wants: 30 | savings: 20,,Dovolenka',
    '08.11.2026,Výber zo sporenia,400.00,prijem,,dovolenka',
    '09.11.2026,Výber zo sporenia,600.00,prijem,,Dovolenka',
  ]);
  expect(transactions.map(t => t._ai?.goals ?? null)).toEqual([
    [{ goalId: 1, kind: 'allocation', amount: 150 }],
    [{ goalId: 1, kind: 'allocation', amount: 20 }],
    [{ goalId: 1, kind: 'withdrawal', amount: 400 }],
    null, // zostatok je už len 300 + 150 + 20 − 400 = 70
  ]);
  expect(warnings).toEqual(['1 × výber z cieľa je väčší ako jeho zostatok: výber sa preskočí.']);
});

test('čo appka nepoužije: neznáme ciele, zlé rozdelenie, zlé znamienko, neznáma kategória', () => {
  const { transactions, warnings, newSubcategories } = parse([
    '01.11.2026,Bus,-2.00,needs,Doprava,',
    '02.11.2026,Prevod,-50.00,savings,,Byt',
    '03.11.2026,Tesco,-40.00,needs: 50 | wants: 30 | savings: 10,,',
    '04.11.2026,Vrátenie,-5.00,prijem,,',
    '05.11.2026,Niečo,-7.00,luxus,,',
    '06.11.2026,Archív,-9.00,savings,,Staré auto',
    '07.11.2026,Kaviareň,-3.00,wants,,Dovolenka',
  ]);
  expect(transactions.map(t => t._ai.category)).toEqual(['needs', 'savings', null, null, null, 'savings', 'wants']);
  expect(transactions.every(t => !t._ai.goals)).toBe(true);
  expect(warnings).toEqual([
    'Neznáma kategória (luxus): tieto výdavky dotriedíš potiahnutím.',
    '1 × rozdelenie nedáva spolu 100 %: dotriedíš potiahnutím.',
    '1 × výdavok označený ako príjem: dotriedíš potiahnutím.',
    'Neznáme ciele (priradenie sa preskočí): Byt, Staré auto.',
    '1 × cieľ pri výdavku, ktorý nie je sporenie: priradenie sa preskočí.',
  ]);
  expect(newSubcategories).toEqual([{ key: 'expense:doprava', name: 'Doprava', type: 'expense', count: 1 }]);
});

test('nové podkategórie od AI: zlúči rovnaké názvy, rozlíši výdavky a príjmy, vytvorí len zaškrtnuté', () => {
  const { transactions, newSubcategories } = parse([
    '01.11.2026,Bus,-2.00,needs,Doprava,',
    '02.11.2026,Taxi,-12.00,wants,doprava,',
    '03.11.2026,Lekáreň,-8.00,needs,Zdravie,',
    '04.11.2026,Prenájom garáže,50.00,prijem,Prenájom,',
  ]);
  expect(newSubcategories).toEqual([
    { key: 'expense:doprava', name: 'Doprava', type: 'expense', count: 2 },
    { key: 'expense:zdravie', name: 'Zdravie', type: 'expense', count: 1 },
    { key: 'income:prenajom', name: 'Prenájom', type: 'income', count: 1 },
  ]);
  const { transactions: resolved, created } = resolveNewSubcategories(
    transactions, newSubcategories, ['expense:doprava', 'income:prenajom'], 1000);
  expect(created).toEqual([
    { id: 'expense-1000-0', name: 'Doprava', type: 'expense' },
    { id: 'income-1000-1', name: 'Prenájom', type: 'income' },
  ]);
  expect(resolved.map(t => t._ai.subcategory?.name ?? null)).toEqual(['Doprava', 'Doprava', null, 'Prenájom']);
  expect(resolved.every(t => !('newSubcategory' in t._ai))).toBe(true);
});

test('zvládne bodkočiarku, ``` okolo CSV, dátum 2026-11-03 a riadky bez dátumu či sumy', () => {
  const text = ['```csv', AI_HEADER.replace(/,/g, ';'), '2026-11-03;Lidl;-5,50;needs;;', ';Bez dátumu;-1;needs;;', '04.11.2026;Bez sumy;;needs;;', '```'].join('\n');
  const { transactions, skipped } = parseAiCsv(text, { customCategories, savingsGoals });
  expect(transactions.map(t => [t.date, t.amount])).toEqual([['03.11.2026', -5.5]]);
  expect(skipped).toEqual({ invalid: 2 });
});

test('nájde CSV aj v odpovedi AI s textom pred ním a za ním', () => {
  const reply = [
    'Jasné, tu je tvoj zatriedený výpis:',
    '',
    '```csv',
    AI_HEADER,
    '03.11.2026,Lidl,-54.20,needs,Jedlo,',
    '```',
    '',
    'Postreh: najviac si minul na potraviny, 54,20 €.',
  ].join('\n');
  const { transactions } = parseAiCsv(reply, { customCategories, savingsGoals });
  expect(transactions.map(t => [t.store, t.amount, t._ai.category])).toEqual([['Lidl', -54.2, 'needs']]);
});

test('rozdelenie v stĺpci kategoria: rôzne zápisy, 100 % = jedna kategória, chybné rozdelenie', () => {
  const { transactions, warnings } = parse([
    '01.11.2026,Tesco,-10.00,potreby 60 % | priania 40 %,,',
    '02.11.2026,Tesco,-10.00,split: needs=50 | savings=50,,',
    '03.11.2026,Lidl,-10.00,needs: 100,,',
    '04.11.2026,Tesco,-10.00,needs: 70 | luxus: 30,,',
    '05.11.2026,Tesco,-10.00,needs: 70 | wants: 20,,',
  ]);
  expect(transactions.map(t => [t._ai.category, t._ai.splits])).toEqual([
    ['split', { needs: 60, wants: 40, savings: 0 }],
    ['split', { needs: 50, wants: 0, savings: 50 }],
    ['needs', null],
    [null, null],
    [null, null],
  ]);
  expect(warnings).toEqual(['2 × rozdelenie nedáva spolu 100 %: dotriedíš potiahnutím.']);
});

test('starší súbor s 10 stĺpcami (needs, wants, savings, suma_ciel) sa dá stále nahrať', () => {
  const legacy = 'datum,popis,suma,kategoria,needs,wants,savings,podkategoria,ciel,suma_ciel';
  const { transactions } = parseAiCsv([legacy,
    '05.11.2026,Tesco,-98.90,split,70,30,0,Jedlo,,',
    '06.11.2026,Prevod na sporenie,-200.00,savings,,,,,Dovolenka,150',
  ].join('\n'), { customCategories, savingsGoals });
  expect(transactions.map(t => [t._ai.category, t._ai.splits, t._ai.subcategory?.id, t._ai.goals])).toEqual([
    ['split', { needs: 70, wants: 30, savings: 0 }, 'food', null],
    ['savings', null, undefined, [{ goalId: 1, kind: 'allocation', amount: 150 }]],
  ]);
});

test('súbor bez stĺpca suma: zrozumiteľná chyba', () => {
  expect(() => parseAiCsv('datum,popis\n01.11.2026,Lidl\n')).toThrow(CsvFormatError);
});
