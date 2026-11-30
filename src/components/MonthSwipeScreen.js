import { ChevronLeft, ArrowLeft, ArrowRight, ArrowUp, ArrowDown } from 'lucide-react';
import { useState, useRef } from 'react';
import UploadZone from './UploadZone';
import SwipeCard from './SwipeCard';
import SplitModal from './SplitModal';
import { findNewTransactions } from '../utils/duplicates';
import { withUids } from '../utils/goalLinks';
import { loadSortingDraft, saveSortingDraft, clearSortingDraft } from '../utils/sortingDraft';

// Transakcia bez pomocného zatriedenia zo súboru od AI (to sa neukladá).
const withoutAi = ({ _ai, ...transaction }) => transaction;

// Záznam mesiaca. Podkategória zo súboru od AI sa zachová aj pri triedení potiahnutím.
const makeEntry = (t, category, splits) => ({
  transaction: withoutAi(t), category, splits,
  ...(t._ai?.subcategory && { subcategory: t._ai.subcategory }),
});

// draftKey: kde sa v prehliadači ukladá rozpracované triedenie tohto mesiaca (bez neho sa neukladá).
export default function MonthSwipeScreen({ month, existingHistory = [], existingCreditHistory = [], customCategories, savingsGoals, onComplete, onBack, draftKey }) {
  const [draft, setDraft]             = useState(() => loadSortingDraft(draftKey)); // rozpracované triedenie z minula
  const [subScreen, setSubScreen]     = useState(draft ? 'resume' : 'upload');
  const [debitList, setDebitList]     = useState([]);
  const [creditHistory, setCreditHistory] = useState([]);
  const [index, setIndex]             = useState(0);
  const [flash, setFlash]             = useState(null);
  const [showSplit, setShowSplit]     = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState(null); // { fresh, duplicates }: čaká na potvrdenie
  const historyRef = useRef([]);
  const goalOpsRef = useRef([]); // vklady a výbery z cieľov zo súboru od AI, uložia sa spolu s mesiacom
  const newCategoriesRef = useRef([]); // nové podkategórie zo súboru od AI, vytvoria sa spolu s mesiacom
  const year = month.key.slice(0, 4);

  // Po nahratí výpisu: transakcie, ktoré už v mesiaci sú, sa preskočia. Ak nejaké boli,
  // appka to najprv povie a pokračuje až po potvrdení.
  const handleLoad = (transactions, newCategories = []) => {
    newCategoriesRef.current = newCategories;
    const existing = [...existingHistory, ...existingCreditHistory].map(h => h.transaction);
    const result = findNewTransactions(existing, transactions);
    if (result.duplicates > 0) {
      setDuplicateInfo(result);
      setSubScreen('duplicates');
    } else {
      startSorting(result.fresh);
    }
  };

  // Výdavky zatriedené v súbore od AI sa uložia hneď, potiahnutím sa triedia len ostatné.
  // Transakcia s cieľom dostane číslo (uid) už tu, aby naň mohol odkazovať vklad alebo výber.
  const startSorting = (transactions) => {
    const goalOps = [];
    const withGoal = (t, entry) => {
      if (!t._ai?.goals?.length) return entry;
      const [linked] = withUids([entry]);
      t._ai.goals.forEach(op => goalOps.push({ ...op, txUid: linked.uid, store: linked.transaction.store, date: linked.transaction.date }));
      return linked;
    };
    const debits = transactions.filter(t => t.typ === 'debet');
    const preclassified = debits.filter(t => t._ai?.category).map(t => withGoal(t, makeEntry(t, t._ai.category, t._ai.splits)));
    const toSort = debits.filter(t => !t._ai?.category);
    const newCredits = transactions
      .filter(t => t.typ === 'kredit')
      .map(t => withGoal(t, makeEntry(t, 'prijem', null)));

    // Vytvoria sa len nové podkategórie, ktoré naozaj použije niektorá transakcia (nie duplicita)
    const usedIds = new Set(transactions.map(t => t._ai?.subcategory?.id).filter(Boolean));
    newCategoriesRef.current = newCategoriesRef.current.filter(c => usedIds.has(c.id));
    historyRef.current = preclassified;
    goalOpsRef.current = goalOps;
    setDebitList(toSort);
    setCreditHistory(newCredits);
    setIndex(0);

    if (toSort.length === 0) {
      clearSortingDraft(draftKey);
      onComplete([...existingHistory, ...preclassified], [...existingCreditHistory, ...newCredits], { goalOps, newCategories: newCategoriesRef.current });
    } else {
      saveSortingDraft(draftKey, { debitList: toSort, creditHistory: newCredits, index: 0, history: preclassified, goalOps, newCategories: newCategoriesRef.current });
      setSubScreen('swiping');
    }
  };

  // Pokračovanie v triedení z minula: všetko sa obnoví presne tam, kde sa skončilo.
  const resumeDraft = () => {
    historyRef.current = draft.history;
    goalOpsRef.current = draft.goalOps;
    newCategoriesRef.current = draft.newCategories;
    setDebitList(draft.debitList);
    setCreditHistory(draft.creditHistory);
    setIndex(draft.index);
    setDraft(null);
    setSubScreen('swiping');
  };

  const discardDraft = () => {
    clearSortingDraft(draftKey);
    setDraft(null);
    setSubScreen('upload');
  };

  const advance = (entry) => {
    const newHistory = [...historyRef.current, entry];
    historyRef.current = newHistory;
    setFlash(entry.category);
    setTimeout(() => setFlash(null), 900);
    const nextIndex = index + 1;
    setIndex(nextIndex);
    if (nextIndex >= debitList.length) {
      clearSortingDraft(draftKey);
      onComplete([...existingHistory, ...newHistory], [...existingCreditHistory, ...creditHistory], { goalOps: goalOpsRef.current, newCategories: newCategoriesRef.current });
    } else {
      saveSortingDraft(draftKey, { debitList, creditHistory, index: nextIndex, history: newHistory, goalOps: goalOpsRef.current, newCategories: newCategoriesRef.current });
    }
  };

  const handleSwipe        = dir => advance(makeEntry(debitList[index], dir, null));
  const handleSplitConfirm = sp  => { setShowSplit(false); advance(makeEntry(debitList[index], 'split', sp)); };

  if (subScreen === 'duplicates' && duplicateInfo) {
    const { fresh, duplicates } = duplicateInfo;
    const plural = n => n === 1 ? 'transakciu' : n < 5 ? 'transakcie' : 'transakcií';
    return (
      <div className="yearly-screen detail-screen">
        <header className="detail-header">
          <button className="icon-btn icon-btn--start" onClick={onBack} aria-label="Späť"><ChevronLeft size={22} strokeWidth={1.75} /></button>
          <h1 className="screen-title">{month.label} {year}</h1>
          <span />
        </header>
        <div className="upload-review" role="status">
          {fresh.length > 0 ? <>
            <p className="upload-review-title">Nových: {fresh.length} {plural(fresh.length)}</p>
            <p className="upload-review-text">{duplicates} {plural(duplicates)} z výpisu už v tomto mesiaci máš, tie preskočíme.</p>
          </> : <>
            <p className="upload-review-title">Nič nové sme nepridali</p>
            <p className="upload-review-text">Všetky transakcie z výpisu ({duplicates}) už v tomto mesiaci máš.</p>
          </>}
          <div className="dialog-actions">
            <button type="button" className="dialog-cancel-btn" onClick={() => { setDuplicateInfo(null); setSubScreen('upload'); }}>
              {fresh.length > 0 ? 'Zrušiť' : 'Nahrať iný výpis'}
            </button>
            {fresh.length > 0
              ? <button type="button" className="primary-action-btn" onClick={() => startSorting(fresh)}>Pokračovať</button>
              : <button type="button" className="primary-action-btn" onClick={onBack}>Späť</button>}
          </div>
        </div>
      </div>
    );
  }

  if (subScreen === 'resume' && draft) {
    const total = draft.debitList.length;
    const savedAt = new Date(draft.savedAt).toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    return (
      <div className="yearly-screen detail-screen">
        <header className="detail-header">
          <button className="icon-btn icon-btn--start" onClick={onBack} aria-label="Späť"><ChevronLeft size={22} strokeWidth={1.75} /></button>
          <h1 className="screen-title">{month.label} {year}</h1>
          <span />
        </header>
        <div className="upload-review" role="status">
          <p className="upload-review-title">Máš rozpracované triedenie</p>
          <p className="upload-review-text">
            Roztriedené {draft.index} z {total} výdavkov, naposledy {savedAt}. Môžeš pokračovať tam, kde si skončil.
          </p>
          <div className="dialog-actions">
            <button type="button" className="dialog-cancel-btn" onClick={discardDraft}>Začať odznova</button>
            <button type="button" className="primary-action-btn" onClick={resumeDraft}>Pokračovať v triedení</button>
          </div>
        </div>
      </div>
    );
  }

  if (subScreen === 'upload') {
    return (
      <div className="yearly-screen detail-screen">
        <header className="detail-header">
          <button className="icon-btn icon-btn--start" onClick={onBack} aria-label="Späť"><ChevronLeft size={22} strokeWidth={1.75} /></button>
          <h1 className="screen-title">{month.label} {year}</h1>
          <span />
        </header>
        <section className="hero">
          <div className="hero-label">Nahratie výpisu</div>
          <p className="upload-intro">
            {existingHistory.length > 0
              ? `Mesiac už má ${existingHistory.length + existingCreditHistory.length} transakcií. Nahraj ďalší výpis, duplikáty sa preskočia.`
              : 'Po nahratí zatriedíš každý výdavok potiahnutím karty.'}
          </p>
        </section>
        <UploadZone onLoad={handleLoad} customCategories={customCategories} savingsGoals={savingsGoals} />
      </div>
    );
  }

  const transaction = debitList[index];
  return (
    <div className={`yearly-screen detail-screen swipe-screen${flash ? ` screen--flash-${flash}` : ''}`}>
      <header className="detail-header">
        <button className="icon-btn icon-btn--start" onClick={onBack} aria-label="Späť"><ChevronLeft size={22} strokeWidth={1.75} /></button>
        <h1 className="screen-title">{month.label} {year}</h1>
        <span className="swipe-counter">{index + 1} / {debitList.length}</span>
      </header>
      <div className="progress-bar swipe-progress">
        <div className="progress-fill" style={{ width: `${(index / debitList.length) * 100}%` }} />
      </div>
      <p className="swipe-help">Potiahni kartu smerom ku kategórii.</p>
      <div className="swipe-stage">
      <div className="direction-hints">
        <div className="hint hint--wants"><ArrowLeft size={14} />Wants</div>
        <div className="hint hint--savings"><ArrowUp size={14} />Savings</div>
        <div className="hint hint--needs">Needs<ArrowRight size={14} /></div>
      </div>
      <div className="card-area">
        <SwipeCard key={transaction.id} transaction={transaction} onSwipe={handleSwipe} onSplitRequest={() => setShowSplit(true)} />
      </div>
      <div className="hint hint--split"><ArrowDown size={14} />Rozdeliť</div>
      </div>
      {showSplit && <SplitModal transaction={transaction} onConfirm={handleSplitConfirm} onCancel={() => setShowSplit(false)} />}
    </div>
  );
}
