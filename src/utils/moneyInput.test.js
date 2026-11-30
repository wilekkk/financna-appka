import { parseMoneyInput, isInvalidMoney, toMoneyInput } from './moneyInput';

test('prečíta sumu s čiarkou aj bodkou, s medzerami, € a nedopísanou čiarkou', () => {
  expect(parseMoneyInput('12,50')).toBe(12.5);
  expect(parseMoneyInput('12.50')).toBe(12.5);
  expect(parseMoneyInput('1 234,50')).toBe(1234.5);
  expect(parseMoneyInput('1.234,50')).toBe(1234.5);
  expect(parseMoneyInput('12,50 €')).toBe(12.5);
  expect(parseMoneyInput(' 300 ')).toBe(300);
  expect(parseMoneyInput('12,')).toBe(12);
  expect(parseMoneyInput('0,999')).toBe(1);
});

test('prázdne, nečitateľné a záporné sumy nie sú platné', () => {
  expect(parseMoneyInput('')).toBeNaN();
  expect(parseMoneyInput('abc')).toBeNaN();
  expect(parseMoneyInput('-5')).toBeNaN();
  expect(isInvalidMoney('')).toBe(false);
  expect(isInvalidMoney('abc')).toBe(true);
  expect(isInvalidMoney('12,50')).toBe(false);
});

test('predvyplnená suma je so slovenskou čiarkou', () => {
  expect(toMoneyInput(12.5)).toBe('12,50');
  expect(toMoneyInput(300)).toBe('300,00');
});
