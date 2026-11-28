// Nahratie súboru, ktorý zatriedila AI: zatriedené výdavky sa uložia hneď, ostatné sa dotriedia
// potiahnutím, podkategórie a vklad do cieľa sa uložia spolu s mesiacom.
import { render, screen, fireEvent, within } from '@testing-library/react';
import App from './App';
import { generateMonths } from './utils/finance';
import { AI_HEADER } from './utils/aiTemplate';

jest.mock('./supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: { user: { id: 'u1', email: 'test@test.sk' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: jest.fn(),
    },
  },
}));
jest.mock('./utils/db', () => ({
  DataConflictError: class DataConflictError extends Error {},
  loadUserData: () => Promise.resolve({
    monthsData: {},
    savingsGoals: [{ id: 1, name: 'Dovolenka', targetAmount: null, allocations: [{ id: 9, initial: true, amount: 500 }] }],
    customCategories: null,
    updatedAt: 't1',
  }),
  saveUserData: () => Promise.resolve('t2'),
}));
jest.mock('lucide-react', () => new Proxy({}, { get: (_, name) => () => <i data-icon={String(name)} /> }));

const march = generateMonths()[2];
const year = march.key.slice(0, 4);
const nav = label => fireEvent.click(within(screen.getByRole('navigation', { name: 'Hlavná navigácia' })).getByText(label));
const row = store => screen.getByText(store).closest('.tx-item');
const norm = el => el.textContent.replace(/\s/g, ' ');

beforeEach(() => localStorage.clear());

test('súbor od AI: súhrn, zatriedené sa uložia, zvyšok sa dotriedi, podkategória a vklad do cieľa', async () => {
  render(<App />);
  await screen.findByText('Čistý cashflow za rok');
  nav('Mesiace');
  fireEvent.click(screen.getByText(march.label));

  fireEvent.click(screen.getByText('Zatriedené cez AI'));
  expect(screen.getByText('Stiahnuť pokyny')).toBeTruthy();
  const csv = [
    AI_HEADER,
    `03.03.${year},Lidl,-54.20,needs,Jedlo,`,
    `05.03.${year},Tesco,-98.90,needs: 70 | wants: 30,,`,
    `06.03.${year},Prevod na sporenie,-200.00,savings,,Dovolenka`,
    `08.03.${year},Neistý nákup,-10.00,,,`,
    `10.03.${year},Výplata,2840.00,prijem,Hlavný príjem,`,
    `11.03.${year},Autobus,-2.00,needs,Doprava,`,
    `12.03.${year},Vlak,-15.00,needs,Cestovanie a doprava,`,
  ].join('\n');
  fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: [new File([csv], 'od-ai.csv', { type: 'text/csv' })] } });

  expect(await screen.findByText('Našli sme 7 transakcií.')).toBeTruthy();
  expect(screen.getByText(/Zatriedené výdavky: 5 z 6/)).toBeTruthy();
  // nové podkategórie od AI: Doprava ostane zaškrtnutá, „Cestovanie a doprava“ odškrtneme
  expect(screen.getByLabelText(/Doprava\s*výdavky, 1 transakciu/).checked).toBe(true);
  fireEvent.click(screen.getByLabelText(/Cestovanie a doprava/));
  fireEvent.click(screen.getByText('Pokračovať'));

  // potiahnutím sa triedi len nezatriedený výdavok
  expect(screen.getByText('1 / 1')).toBeTruthy();
  expect(screen.getByText('Neistý nákup')).toBeTruthy();
  const card = document.querySelector('.card');
  fireEvent.mouseDown(card, { clientX: 0, clientY: 0 });
  fireEvent.mouseMove(card, { clientX: 200, clientY: 0 });
  fireEvent.mouseUp(card);
  await screen.findByText('Lidl', {}, { timeout: 2000 }); // výsledky mesiaca (karta sa dokončí s oneskorením)

  expect(within(row('Lidl')).getByText('Jedlo')).toBeTruthy();
  expect(norm(row('Prevod na sporenie'))).toContain('Dovolenka 200,00 €');
  expect(within(row('Výplata')).getByText('Hlavný príjem')).toBeTruthy();
  expect(screen.getByText('Tesco')).toBeTruthy();
  expect(within(row('Autobus')).getByText('Doprava')).toBeTruthy();
  expect(within(row('Vlak')).queryByText('Cestovanie a doprava')).toBeNull();

  // nová podkategória je aj v nastaveniach
  nav('Nastavenia');
  fireEvent.click(screen.getByText('Podkategórie príjmov a výdavkov'));
  expect(screen.getByText('Doprava')).toBeTruthy();
  expect(screen.queryByText('Cestovanie a doprava')).toBeNull();

  nav('Sporenie');
  expect(norm(document.querySelector('.goal-row-amount'))).toBe('700,00 €');
});
