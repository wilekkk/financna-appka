// Rozpracované triedenie (potiahnutie kariet) sa priebežne ukladá v prehliadači, aby sa po obnovení
// stránky alebo odchode nestratilo. Kľúč obsahuje účet aj mesiac, takže iný účet ho neuvidí.
// Pri odhlásení sa všetky rozpracované triedenia z prehliadača vymažú.
//
// Obsah: { version, savedAt, debitList, creditHistory, index, history, goalOps, newCategories }
// – debitList: výdavky na triedenie, index: koľko z nich je už roztriedených,
// – history / creditHistory / goalOps / newCategories: to, čo sa uloží do mesiaca po dokončení.

const PREFIX = 'financna-appka:sorting:';
const VERSION = 1;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // staršie ako 30 dní sa zahodí

export const sortingDraftKey = (userId, monthKey) => `${PREFIX}${userId}:${monthKey}`;

const storage = () => {
  try { return window.localStorage; } catch { return null; }
};

export function loadSortingDraft(key, now = Date.now()) {
  const store = storage();
  if (!key || !store) return null;
  try {
    const draft = JSON.parse(store.getItem(key));
    const valid = draft && draft.version === VERSION
      && Array.isArray(draft.debitList) && Array.isArray(draft.history) && Array.isArray(draft.creditHistory)
      && Number.isInteger(draft.index) && draft.index >= 0 && draft.index < draft.debitList.length
      && now - (draft.savedAt || 0) < MAX_AGE_MS;
    if (valid) return { goalOps: [], newCategories: [], ...draft };
  } catch { /* poškodený záznam sa zmaže nižšie */ }
  store.removeItem(key);
  return null;
}

export function saveSortingDraft(key, draft, now = Date.now()) {
  const store = storage();
  if (!key || !store) return;
  try {
    store.setItem(key, JSON.stringify({ ...draft, version: VERSION, savedAt: now }));
  } catch {
    // plný alebo zakázaný localStorage: triedenie funguje ďalej, len sa neuloží priebeh
  }
}

export function clearSortingDraft(key) {
  const store = storage();
  if (key && store) store.removeItem(key);
}

export function clearAllSortingDrafts() {
  const store = storage();
  if (!store) return;
  const keys = [];
  for (let i = 0; i < store.length; i++) keys.push(store.key(i));
  keys.filter(key => key?.startsWith(PREFIX)).forEach(key => store.removeItem(key));
}
