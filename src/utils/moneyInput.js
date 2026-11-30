// Sumy, ktoré používateľ napíše do políčok v appke (vklad do cieľa, ručná transakcia…).
import { parseAmount } from './csv';

// "12,50", "12.50", "1 234,50", "12,50 €", aj "12," -> číslo zaokrúhlené na centy.
// Prázdne, nečitateľné alebo záporné -> NaN.
export function parseMoneyInput(text) {
  const value = parseAmount(String(text ?? '').trim().replace(/[.,]$/, ''));
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : NaN;
}

// Niečo je napísané, ale nedá sa to prečítať ako suma (napr. "abc").
export const isInvalidMoney = text => String(text ?? '').trim() !== '' && Number.isNaN(parseMoneyInput(text));

// Predvyplnená hodnota pri úprave: 12.5 -> "12,50"
export const toMoneyInput = value => Number(value).toFixed(2).replace('.', ',');

// Pole na sumu je textové s číselnou klávesnicou na mobile. Typ „number“ prehliadače
// spracúvajú rôzne (čiarku niektoré neprijmú a pošlú prázdnu hodnotu, koliesko myši mení sumu).
export const MONEY_INPUT_PROPS = { type: 'text', inputMode: 'decimal', autoComplete: 'off' };
