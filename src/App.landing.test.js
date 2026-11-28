// Úvodná stránka pred prihlásením: tlačidlá vedú na prihlásenie alebo rovno na registráciu.
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

jest.mock('./supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: jest.fn(),
    },
  },
}));
jest.mock('./utils/db', () => ({
  loadUserData: () => Promise.resolve({ monthsData: {}, savingsGoals: [], customCategories: null }),
  saveUserData: () => Promise.resolve(),
}));
jest.mock('lucide-react', () => new Proxy({}, { get: (_, name) => () => <i data-icon={String(name)} /> }));

beforeEach(() => { window.scrollTo = jest.fn(); });

test('neprihlásený vidí úvodnú stránku, „Už mám účet“ otvorí prihlásenie a „Späť“ ho vráti', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Kam ti miznú peniaze?' })).toBeTruthy();
  expect(screen.queryByLabelText('Heslo')).toBeNull();

  fireEvent.click(screen.getByText('Už mám účet'));
  expect(screen.getByText('Prihlásiť sa', { selector: 'button[type="submit"]' })).toBeTruthy();
  expect(screen.queryByLabelText('Meno (voliteľné)')).toBeNull();

  fireEvent.click(screen.getByText('Späť'));
  expect(screen.getByRole('heading', { level: 1, name: 'Kam ti miznú peniaze?' })).toBeTruthy();
});

test('„Vytvoriť účet zadarmo“ otvorí rovno registráciu', async () => {
  render(<App />);
  fireEvent.click((await screen.findAllByText('Vytvoriť účet zadarmo'))[0]);
  expect(screen.getByLabelText('Meno (voliteľné)')).toBeTruthy();
});

test('zásady ochrany súkromia sa dajú otvoriť z úvodnej stránky', async () => {
  render(<App />);
  fireEvent.click(await screen.findByText('Prečítať zásady ochrany súkromia'));
  expect(screen.queryByText('Kam ti miznú peniaze?')).toBeNull();
  fireEvent.click(screen.getByLabelText('Späť'));
  expect(screen.getByText('Kam ti miznú peniaze?')).toBeTruthy();
});
