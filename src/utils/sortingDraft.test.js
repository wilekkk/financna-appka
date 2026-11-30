import { sortingDraftKey, loadSortingDraft, saveSortingDraft, clearSortingDraft, clearAllSortingDrafts } from './sortingDraft';

const draft = { debitList: [{ id: 1 }, { id: 2 }], creditHistory: [], index: 1, history: [{ category: 'needs' }], goalOps: [], newCategories: [] };
beforeEach(() => localStorage.clear());

test('uloží a načíta rozpracované triedenie pre konkrétny účet a mesiac', () => {
  const key = sortingDraftKey('u1', '2026-11');
  expect(key).toBe('financna-appka:sorting:u1:2026-11');
  saveSortingDraft(key, draft, 1000);
  expect(loadSortingDraft(key, 2000)).toMatchObject({ index: 1, savedAt: 1000 });
  expect(loadSortingDraft(sortingDraftKey('u2', '2026-11'))).toBeNull();
  clearSortingDraft(key);
  expect(loadSortingDraft(key)).toBeNull();
});

test('starý, poškodený alebo neplatný záznam zahodí', () => {
  const key = sortingDraftKey('u1', '2026-11');
  saveSortingDraft(key, draft, 0);
  expect(loadSortingDraft(key, 31 * 24 * 60 * 60 * 1000)).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
  localStorage.setItem(key, '{nie je json');
  expect(loadSortingDraft(key)).toBeNull();
  saveSortingDraft(key, { ...draft, index: 5 }, 1000);
  expect(loadSortingDraft(key, 2000)).toBeNull();
});

test('pri odhlásení zmaže všetky rozpracované triedenia, iné údaje nechá', () => {
  saveSortingDraft(sortingDraftKey('u1', '2026-10'), draft);
  saveSortingDraft(sortingDraftKey('u1', '2026-11'), draft);
  localStorage.setItem('financna-appka:last-activity', '123');
  clearAllSortingDrafts();
  expect(Object.keys(localStorage)).toEqual(['financna-appka:last-activity']);
});
