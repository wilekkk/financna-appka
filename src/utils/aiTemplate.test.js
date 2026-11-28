import { buildAiInstructions, AI_HEADER } from './aiTemplate';

test('pokyny obsahujú presnú hlavičku, podkategórie používateľa podľa typu a jeho aktívne ciele', () => {
  const text = buildAiInstructions({
    customCategories: [
      { id: 'a', name: 'Jedlo', type: 'expense' },
      { id: 'b', name: 'Bývanie', type: 'expense' },
      { id: 'c', name: 'Výplata', type: 'income' },
    ],
    savingsGoals: [{ id: 1, name: 'Dovolenka' }, { id: 2, name: 'Staré auto', archived: true }],
  });
  expect(text).toContain(`Prvý riadok musí byť presne:\n${AI_HEADER}`);
  expect(text).toContain('- výdavky: Jedlo, Bývanie');
  expect(text).toContain('- príjmy: Výplata');
  expect(text).toContain('Moje ciele: Dovolenka');
  expect(text).toContain('môžeš navrhnúť novú podkategóriu');
  // ako poradca: najprv sa pýta na nejasné veci a na nové podkategórie, súbor až po odpovediach
  expect(text).toContain('Buď môj osobný finančný poradca');
  expect(text).toContain('Ak ti niečo nie je jasné, najprv sa ma opýtaj');
  expect(text).toContain('Opýtaj sa, či ich môžeš použiť. Použi len tie, ktoré odsúhlasím.');
  expect(text).toContain('Keď máš moje odpovede, vytvor súbor.');
  expect(text).not.toContain('Staré auto');
  expect(text).toContain('06.11.2026,Prevod na sporenie,-200.00,savings,,Dovolenka');
  expect(text).toContain('Dovolenka: 300 | Auto: 200');
  expect(text).toContain('needs: 70 | wants: 30');
  expect(text).not.toContain('suma_ciel');
  // s jedným aktívnym cieľom sa príklad s rozdelením medzi ciele nepridá
  expect(text).not.toContain('-500.00');
});

test('s viacerými cieľmi príklad ukáže rozdelenie jednej platby medzi ciele', () => {
  const text = buildAiInstructions({ savingsGoals: [{ id: 1, name: 'Dovolenka' }, { id: 2, name: 'Byt' }] });
  expect(text).toContain('07.11.2026,Prevod na sporenie,-500.00,savings,,Dovolenka: 300 | Byt: 200');
});

test('bez cieľov povie AI, aby stĺpce cieľa nechala prázdne', () => {
  const text = buildAiInstructions({ customCategories: [], savingsGoals: [] });
  expect(text).toContain('Zatiaľ nemám žiadne ciele sporenia');
  expect(text).toContain('- výdavky: (žiadne)');
});
