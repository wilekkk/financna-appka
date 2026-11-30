import { TriangleAlert } from 'lucide-react';
import { formatMoney } from '../utils/format';
import { parseMoneyInput, isInvalidMoney, MONEY_INPUT_PROPS } from '../utils/moneyInput';
import { useState, useRef } from 'react';
import Dialog from './Dialog';

export default function SaveToGoalModal({ transaction, savingsAmount, goals: allGoals, onConfirm, onCancel, onAddGoal }) {
  const goals = allGoals.filter(g => !g.archived);
  const [selections, setSelections] = useState(
    Object.fromEntries(goals.map(g => [g.id, { selected: false, amount: '' }]))
  );
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName]         = useState('');
  const [newTarget, setNewTarget]     = useState('');

  const prevGoalCount = useRef(goals.length);
  if (goals.length > prevGoalCount.current) {
    prevGoalCount.current = goals.length;
    const added = goals.filter(g => !(g.id in selections));
    if (added.length) {
      setSelections(p => ({
        ...p,
        ...Object.fromEntries(added.map(g => [g.id, { selected: false, amount: '' }])),
      }));
    }
  }

  const handleAddNewGoal = () => {
    if (!newName.trim()) return;
    const parsed = parseMoneyInput(newTarget);
    onAddGoal({ name: newName.trim(), targetAmount: parsed > 0 ? parsed : null });
    setNewName('');
    setNewTarget('');
    setShowNewForm(false);
  };

  const totalAllocated = goals
    .filter(g => selections[g.id]?.selected)
    .reduce((s, g) => s + (parseMoneyInput(selections[g.id].amount) || 0), 0);
  const remaining = savingsAmount - totalAllocated;

  const toggle = id => setSelections(p => ({ ...p, [id]: { ...p[id], selected: !p[id].selected } }));
  const setAmt  = (id, v) => setSelections(p => ({ ...p, [id]: { ...p[id], amount: v } }));

  const handleConfirm = () => {
    const allocs = goals
      .filter(g => selections[g.id]?.selected)
      .map(g => ({ goalId: g.id, amount: parseMoneyInput(selections[g.id].amount) || 0 }))
      .filter(a => a.amount > 0);
    onConfirm(allocs, { store: transaction.store, date: transaction.date });
  };

  const hasAny = goals.some(g => selections[g.id]?.selected);
  // Napísaná suma, ktorá sa nedá prečítať: radšej upozorniť, než ju potichu brať ako 0
  const hasInvalid = goals.some(g => selections[g.id]?.selected && isInvalidMoney(selections[g.id].amount));

  return (
    <div className="split-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
      <Dialog className="split-sheet" onClose={onCancel} label={`Priradiť k cieľu: ${transaction.store}`}>
        <div className="split-handle" />
        <div className="split-tx-info">
          <span className="split-tx-store">{transaction.store}</span>
          <span className="split-tx-amount" style={{ color: 'var(--cat-savings)' }}>{formatMoney(savingsAmount)}</span>
        </div>

        <div className="stg-goals-list">
          {goals.map(g => {
            const sel = selections[g.id];
            if (!sel) return null;
            // Koľko je v cieli teraz: vklady mínus výbery a presuny do iných cieľov (ako na karte cieľa).
            const allocated = Math.max(0,
              (g.allocations || []).reduce((s, a) => s + a.amount, 0)
              - (g.withdrawals || []).reduce((s, w) => s + w.amount, 0));
            return (
              <div key={g.id} className={`stg-goal-row${sel.selected ? ' stg-goal-row--active' : ''}`}>
                <label className="stg-goal-label">
                  <input type="checkbox" checked={sel.selected} onChange={() => toggle(g.id)} />
                  <span className="stg-goal-name">{g.name}</span>
                  {g.targetAmount && (
                    <span className="stg-goal-meta">{formatMoney(allocated)} z {formatMoney(g.targetAmount)}</span>
                  )}
                </label>
                {sel.selected && (
                  <div className="goal-amount-row stg-amount-row">
                    <input className={`goal-input${isInvalidMoney(sel.amount) ? ' goal-input--error' : ''}`} {...MONEY_INPUT_PROPS} placeholder="Suma"
                      aria-label={`Suma pre ${g.name}`} value={sel.amount} onChange={e => setAmt(g.id, e.target.value)} autoFocus />
                    <span className="goal-eur">€</span>
                  </div>
                )}
              </div>
            );
          })}

          {showNewForm ? (
            <div className="stg-new-form">
              <input className="goal-input" type="text" placeholder="Názov cieľa"
                value={newName} onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddNewGoal()} autoFocus />
              <div className="goal-amount-row">
                <input className="goal-input" {...MONEY_INPUT_PROPS} placeholder="Cieľová suma (voliteľné)"
                  value={newTarget} onChange={e => setNewTarget(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddNewGoal()} />
                <span className="goal-eur">€</span>
              </div>
              <div className="stg-new-form-actions">
                <button className="stg-cancel-new" onClick={() => setShowNewForm(false)}>Zrušiť</button>
                <button className="stg-save-new" disabled={!newName.trim()} onClick={handleAddNewGoal}>Vytvoriť</button>
              </div>
            </div>
          ) : (
            <button className="stg-add-new-btn" onClick={() => setShowNewForm(true)}>+ Nový cieľ</button>
          )}
        </div>

        {hasInvalid && (
          <div className="split-remaining">
            <TriangleAlert size={14} className="inline-icon" />Skontroluj sumu, napríklad 12,50.
          </div>
        )}

        {remaining < -0.005 && (
          <div className="split-remaining">
            <TriangleAlert size={14} className="inline-icon" />Presah o <strong>{formatMoney(Math.abs(remaining))}</strong> nad dostupné sporenie
          </div>
        )}

        <div className="split-actions">
          <button className="split-cancel-btn" onClick={onCancel}>Zrušiť</button>
          <button className="split-confirm-btn" disabled={!hasAny || hasInvalid || remaining < -0.005} onClick={handleConfirm}>
            Priradiť
          </button>
        </div>
      </Dialog>
    </div>
  );
}
