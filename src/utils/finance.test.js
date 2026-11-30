import { generateMonths, getYearRange, shiftMonth, splitAmount, calcMonthTotals } from './finance';

describe('generateMonths', () => {
  test('vytvorí 12 mesiacov zadaného roka', () => {
    const months = generateMonths(2025);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ key: '2025-01', label: 'Január' });
    expect(months[11]).toEqual({ key: '2025-12', label: 'December' });
  });
});

describe('getYearRange', () => {
  test('bez dát: aktuálny rok a jeden rok dozadu na staršie výpisy', () => {
    expect(getYearRange({}, 2027)).toEqual({ min: 2026, max: 2027 });
  });

  test('najstarší rok s dátami posunie začiatok, najviac sa dá ísť po aktuálny rok', () => {
    const monthsData = { '2026-10': {}, '2024-03': {}, '2027-01': {} };
    expect(getYearRange(monthsData, 2027)).toEqual({ min: 2023, max: 2027 });
  });
});

describe('shiftMonth', () => {
  test('posunie mesiac v rámci roka', () => {
    expect(shiftMonth('2026-10', 1)).toEqual({ key: '2026-11', label: 'November' });
    expect(shiftMonth('2026-10', -1)).toEqual({ key: '2026-09', label: 'September' });
  });

  test('prejde cez hranicu roka', () => {
    expect(shiftMonth('2026-12', 1)).toEqual({ key: '2027-01', label: 'Január' });
    expect(shiftMonth('2027-01', -1)).toEqual({ key: '2026-12', label: 'December' });
  });
});

describe('splitAmount', () => {
  test('časti rozdelenia dajú spolu presne pôvodnú sumu na cent', () => {
    expect(splitAmount(10.01, { needs: 50, wants: 50, savings: 0 })).toEqual({ needs: 5.01, wants: 5, savings: 0 });
    expect(splitAmount(-100, { needs: 33.3333, wants: 33.3333, savings: 33.3334 })).toEqual({ needs: 33.33, wants: 33.33, savings: 33.34 });
    expect(splitAmount(0.05, { needs: 60, wants: 40, savings: 0 })).toEqual({ needs: 0.03, wants: 0.02, savings: 0 });
    for (const amount of [0.01, 9.99, 10.01, 98.9, 1234.57]) {
      const p = splitAmount(amount, { needs: 45, wants: 35, savings: 20 });
      expect(Math.round((p.needs + p.wants + p.savings) * 100)).toBe(Math.round(amount * 100));
    }
  });

  test('neúplné rozdelenie (spolu nie 100 %) ráta každú časť zvlášť', () => {
    expect(splitAmount(10, { needs: 50, wants: 30, savings: 0 })).toEqual({ needs: 5, wants: 3, savings: 0 });
  });
});

describe('calcMonthTotals', () => {
  test('súčty kategórií sedia s výdavkami na cent', () => {
    const history = [
      { transaction: { amount: -10.01 }, category: 'split', splits: { needs: 50, wants: 50, savings: 0 } },
      { transaction: { amount: -0.1 }, category: 'needs' },
      { transaction: { amount: -0.2 }, category: 'needs' },
    ];
    const { catTotals, totalExpenses, totalIncome } = calcMonthTotals(history, [{ transaction: { amount: 0.1 } }, { transaction: { amount: 0.2 } }]);
    expect(catTotals).toEqual({ needs: 5.31, wants: 5, savings: 0 });
    expect(totalExpenses).toBe(10.31);
    expect(totalIncome).toBe(0.3);
  });
});
