// Pokyny pre AI (ChatGPT, Claude…): ako prepísať výpis z banky do súboru, ktorý appka vie nahrať
// už zatriedený. Pokyny sú pre každého používateľa iné – obsahujú jeho podkategórie a ciele.

export const AI_HEADER = 'datum,popis,suma,kategoria,podkategoria,ciel';
export const AI_INSTRUCTIONS_FILE = 'pokyny-pre-ai.txt';

const names = list => list.map(item => item.name).filter(Boolean);

export function buildAiInstructions({ customCategories = [], savingsGoals = [] }) {
  const expense = names(customCategories.filter(c => c.type === 'expense'));
  const income = names(customCategories.filter(c => c.type === 'income'));
  const goals = names(savingsGoals.filter(g => !g.archived));

  const subcategoryLines = [
    `- výdavky: ${expense.length ? expense.join(', ') : '(žiadne)'}`,
    `- príjmy: ${income.length ? income.join(', ') : '(žiadne)'}`,
  ];
  const goalLines = goals.length
    ? [
      `Moje ciele: ${goals.join(', ')}`,
      '- Ak je výdavok v kategórii savings (alebo časť savings pri rozdelení) zjavne vklad na konkrétny cieľ, napíš do stĺpca ciel jeho názov presne ako vyššie. Ak do cieľa ide len časť sumy, napíš ju za dvojbodku bez znamienka, napríklad: Dovolenka: 150.',
      '- Ak je príjem zjavne výber z konkrétneho cieľa (napr. presun zo sporiaceho účtu späť), napíš do stĺpca ciel jeho názov.',
      '- Ak jedna platba patrí do viacerých cieľov, napíš do stĺpca ciel všetky ciele so sumami oddelené znakom |, napríklad: Dovolenka: 300 | Auto: 200. Súčet nesmie byť viac ako suma platby (pri rozdelení ako jej časť na sporenie); čo ostane, zostane ako sporenie bez cieľa.',
      '- Ak si nie si istý, či platba patrí k cieľu alebo ako ju rozdeliť medzi ciele, opýtaj sa ma (bod 2 vyššie).',
    ]
    : ['Zatiaľ nemám žiadne ciele sporenia, stĺpec ciel nechaj prázdny.'];

  const exampleExpense = expense[0] || '';
  const exampleIncome = income[0] || '';
  const exampleGoal = goals[0] || '';

  return [
    'POKYNY PRE AI – Finančná appka',
    '',
    'Buď môj osobný finančný poradca. Spolu zatriedime moje príjmy a výdavky za jeden mesiac. Priložím ti výpis z banky a na konci z neho vytvoríš CSV súbor podľa pravidiel nižšie, ktorý nahrám do svojej appky.',
    'Hovor so mnou po slovensky, jednoducho a priateľsky, ako poradca, ktorý sedí vedľa mňa.',
    '',
    'AKO POSTUPOVAŤ',
    '1. Prečítaj si celý výpis a zatrieď všetko, čo vieš s istotou.',
    '2. Ak ti niečo nie je jasné, najprv sa ma opýtaj. Napríklad neznámy obchodník, prevod na osobu, výber hotovosti, väčšia platba bez popisu, alebo či platba patrí k niektorému cieľu sporenia.',
    '   Ku každej otázke daj svoj návrh, napríklad: „3. Psinaveterina, 45,00 € – navrhujem needs, podkategória Zvieratá. Súhlasíš?“',
    '   Pýtaj sa len na to, na čom naozaj záleží (najviac asi 10 otázok). Drobnosti zatrieď podľa najlepšieho odhadu.',
    '3. Ak by sa hodili nové podkategórie, najprv mi ich navrhni: názov, na čo by slúžila a príklady transakcií. Opýtaj sa, či ich môžeš použiť. Použi len tie, ktoré odsúhlasím.',
    '4. Všetky otázky z bodov 2 a 3 polož naraz v jednej správe, očíslované a stručné. Ak ti odpoviem „rob podľa seba“, zatrieď podľa najlepšieho odhadu a čo je naozaj neisté, nechaj prázdne.',
    '5. Keď máš moje odpovede, vytvor súbor. Pamätaj si, čo som ti povedal, a podobné transakcie zatrieď rovnako.',
    '6. Na záver mi môžeš mimo súboru napísať 2 – 3 krátke postrehy k mesiacu (napr. kde som minul najviac, opakované predplatné). Bez kázania.',
    '',
    'VÝSLEDNÝ SÚBOR',
    'Vráť mi ho ako súbor .csv na stiahnutie. Ak súbor vytvoriť nevieš, daj CSV do samostatného bloku kódu a do bloku nepíš nič iné.',
    '',
    'FORMÁT',
    'Prvý riadok musí byť presne:',
    AI_HEADER,
    '- Každá transakcia = jeden riadok, v rovnakom poradí ako vo výpise. Nič nevynechaj, nezlučuj a nevymýšľaj.',
    '- datum: dd.mm.rrrr (dátum zaúčtovania z výpisu)',
    '- popis: názov obchodu alebo protistrany, ako je vo výpise (bez čísla karty)',
    '- suma: v eurách s desatinnou bodkou; výdavok so znamienkom mínus (napr. -54.20), príjem bez znamienka (napr. 2840.00)',
    '- Každý riadok má presne 6 hodnôt oddelených čiarkou, aj keď sú niektoré prázdne.',
    '- Hodnotu, ktorá obsahuje čiarku, daj do úvodzoviek.',
    '- Zamietnuté, zrušené a stornované platby vynechaj. Pri platbe v cudzej mene použi sumu v eurách z výpisu.',
    '',
    'KATEGÓRIE (stĺpec kategoria)',
    '- needs = nevyhnutné výdavky: bývanie, energie, potraviny, drogéria, doprava, zdravie, poistenie, splátky úverov, bankové poplatky',
    '- wants = nie nevyhnutné výdavky: reštaurácie, kaviarne, zábava, oblečenie, predplatné, cestovanie, koníčky, darčeky',
    '- savings = sporenie a investície: prevod na sporenie, investície, vzdelávanie a investícia do seba (kurzy, knihy)',
    '- Rozdelenie = nákup, ktorý patrí do viacerých kategórií (napr. veľký nákup v hypermarkete). Napíš kategórie s percentami oddelené znakom |, spolu presne 100, napríklad: needs: 70 | wants: 30',
    '- prijem = každý príjem (kladná suma).',
    '- Ak si pri výdavku nie si istý ani po mojich odpovediach, nechaj kategoria prázdnu – dotriedim si ho sám v appke.',
    '',
    'PODKATEGÓRIE (stĺpec podkategoria, nepovinné)',
    'Prednostne použi presne jeden z týchto názvov:',
    ...subcategoryLines,
    '- Ak sa žiadny nehodí, môžeš navrhnúť novú podkategóriu, ale najprv sa ma opýtaj (bod 3 vyššie). Názov nech je krátky a všeobecný (napr. Doprava, Zdravie, Oblečenie) a pre rovnaký druh transakcií vždy rovnaký.',
    '- Nové podkategórie navrhuj striedmo, nie kvôli jedinej transakcii.',
    '',
    'CIELE SPORENIA (stĺpec ciel, nepovinné)',
    ...goalLines,
    '',
    'PRÍKLAD',
    AI_HEADER,
    `03.11.2026,Lidl,-54.20,needs,${exampleExpense},`,
    `05.11.2026,Tesco,-98.90,needs: 70 | wants: 30,${exampleExpense},`,
    `06.11.2026,Prevod na sporenie,-200.00,savings,,${exampleGoal}`,
    ...(goals.length > 1 ? [`07.11.2026,Prevod na sporenie,-500.00,savings,,${goals[0]}: 300 | ${goals[1]}: 200`] : []),
    `10.11.2026,Výplata,2840.00,prijem,${exampleIncome},`,
    '',
  ].join('\n');
}
