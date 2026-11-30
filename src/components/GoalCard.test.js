import { sortKey } from './GoalCard';

jest.mock('lucide-react', () => new Proxy({}, { get: (_, name) => () => <i data-icon={String(name)} /> }));

test('presun medzi cieľmi po polnoci sa zoradí do správneho dňa (miestny čas, nie UTC)', () => {
  const justAfterMidnight = new Date(2026, 10, 30, 0, 30).getTime();
  expect(sortKey({ transfer: true, id: justAfterMidnight })).toBe(20261130);
  expect(sortKey({ date: '29.11.2026' })).toBe(20261129);
  expect(sortKey({ initial: true })).toBe(-1);
});
