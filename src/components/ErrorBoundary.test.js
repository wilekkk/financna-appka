import { render, screen } from '@testing-library/react';
import ErrorBoundary, { describeError } from './ErrorBoundary';

function Broken() {
  throw new Error('Nečakaná chyba v teste');
}

test('pri páde appky ukáže správu a tlačidlo na obnovenie namiesto prázdnej stránky', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<ErrorBoundary><Broken /></ErrorBoundary>);
  expect(screen.getByRole('heading', { name: 'Niečo sa pokazilo' })).toBeTruthy();
  expect(screen.getByText('Obnoviť stránku')).toBeTruthy();
  expect(screen.getByText(/Nečakaná chyba v teste/)).toBeTruthy();
  console.error.mockRestore();
});

test('bez chyby ukáže appku normálne', () => {
  render(<ErrorBoundary><p>Appka beží</p></ErrorBoundary>);
  expect(screen.getByText('Appka beží')).toBeTruthy();
});

test('popis chyby obsahuje čo a kde spadlo a čas', () => {
  const text = describeError(new TypeError('x is undefined'), '\n    at GoalCard\n    at SporeniTab\n', new Date('2026-11-30T10:00:00Z'));
  expect(text).toContain('Chyba: TypeError: x is undefined');
  expect(text).toContain('Kde: at GoalCard < at SporeniTab');
  expect(text).toContain('Čas: 2026-11-30T10:00:00.000Z');
});
