import { TriangleAlert } from 'lucide-react';
import { formatMoney } from '../utils/format';
import { parseMoneyInput, isInvalidMoney, toMoneyInput, MONEY_INPUT_PROPS } from '../utils/moneyInput';
import { useState } from 'react';
import Dialog from './Dialog';

export default function WithdrawFromGoalModal({ transaction, maxAmount, goals, existingWithdrawals, onConfirm, onCancel }) {
  const goalsWithBalance = goals.map(g => {
    const allocated = (g.allocations || []).reduce((s, a) => s + a.amount, 0);
    const withdrawn  = (g.withdrawals  || []).reduce((s, w) => s + w.amount, 0);
    return { ...g, net: parseFloat((allocated - withdrawn).toFixed(2)) };
  });

  // Goals visible in modal: those with existing withdrawal OR positive net balance
  const visibleGoals = goalsWithBalance.filter(g => {
    const hasExisting = existingWithdrawals.some(w => w.goalId === g.id);
    return hasExisting || g.net > 0.005;
  });

  const [selections, setSelections] = useState(() => {
    const init = {};
    visibleGoals.forEach(g => {
      const existing = existingWithdrawals.find(w => w.goalId === g.id);
      init[g.id] = existing
        ? { selected: true,  amount: toMoneyInput(existing.amount), withdrawalId: existing.withdrawalId }
        : { selected: false, amount: '', withdrawalId: null };
    });
    return init;
  });

  const toggle = id => setSelections(p => ({ ...p, [id]: { ...p[id], selected: !p[id].selected } }));
  const setAmt  = (id, v) => setSelections(p => ({ ...p, [id]: { ...p[id], amount: v } }));

  const totalSelected = visibleGoals
    .filter(g => selections[g.id]?.selected)
    .reduce((s, g) => s + (parseMoneyInput(selections[g.id].amount) || 0), 0);

  const overMax     = totalSelected > maxAmount + 0.005;
  const exceedsGoal = visibleGoals.some(g => {
    const sel = selections[g.id];
    if (!sel?.selected) return false;
    const amt    = parseMoneyInput(sel.amount) || 0;
    const hasEx  = existingWithdrawals.some(w => w.goalId === g.id);
    // Net available = goal net + already withdrawn by this tx (since those are counted in net)
    const exAmt  = existingWithdrawals.find(w => w.goalId === g.id)?.amount || 0;
    const avail  = g.net + (hasEx ? exAmt : 0);
    return amt > avail + 0.005;
  });

  const hasAny    = visibleGoals.some(g => selections[g.id]?.selected);
  const hasInvalid = visibleGoals.some(g => selections[g.id]?.selected && isInvalidMoney(selections[g.id].amount));
  const hasChange = existingWithdrawals.length > 0 || hasAny;

  const handleConfirm = () => {
    const updates = [], deletes = [], adds = [];
    visibleGoals.forEach(g => {
      const sel      = selections[g.id];
      const existing = existingWithdrawals.find(w => w.goalId === g.id);
      if (existing) {
        if (!sel.selected) {
          deletes.push({ goalId: g.id, withdrawalId: existing.withdrawalId });
        } else {
          const newAmt = parseMoneyInput(sel.amount) || 0;
          if (Math.abs(newAmt - existing.amount) > 0.005) {
            updates.push({ goalId: g.id, withdrawalId: existing.withdrawalId, amount: newAmt });
          }
        }
      } else if (sel.selected) {
        const newAmt = parseMoneyInput(sel.amount) || 0;
        if (newAmt > 0) adds.push({ goalId: g.id, amount: newAmt });
      }
    });
    onConfirm({ updates, deletes, adds }, { store: transaction.store, date: transaction.date });
  };

  return (
    <div className="split-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
      <Dialog className="split-sheet" onClose={onCancel} label={`Výber z cieľa: ${transaction.store}`}>
        <div className="split-handle" />
        <div className="split-tx-info">
          <span className="split-tx-store">{transaction.store}</span>
          <span className="split-tx-amount" style={{ color: 'var(--positive)' }}>{formatMoney(maxAmount, { sign: true })}</span>
        </div>

        {visibleGoals.length === 0 ? (
          <p className="stg-no-goals">Žiadne ciele so zostatkom na výber.</p>
        ) : (
          <div className="stg-goals-list">
            {visibleGoals.map(g => {
              const sel      = selections[g.id];
              if (!sel) return null;
              const existing = existingWithdrawals.find(w => w.goalId === g.id);
              const exAmt    = existing?.amount || 0;
              const avail    = parseFloat((g.net + (existing ? exAmt : 0)).toFixed(2));
              const amt      = parseMoneyInput(sel.amount) || 0;
              const overGoal = sel.selected && amt > avail + 0.005;
              return (
                <div key={g.id} className={`stg-goal-row${sel.selected ? ' stg-goal-row--active' : ''}`}>
                  <label className="stg-goal-label">
                    <input type="checkbox" checked={sel.selected} onChange={() => toggle(g.id)} />
                    <span className="stg-goal-name">{g.name}</span>
                    <span className="stg-goal-meta">max {formatMoney(avail)}</span>
                  </label>
                  {sel.selected && (
                    <div className="goal-amount-row stg-amount-row">
                      <input
                        className={`goal-input${overGoal || isInvalidMoney(sel.amount) ? ' goal-input--error' : ''}`}
                        {...MONEY_INPUT_PROPS} placeholder="Suma" aria-label={`Suma z ${g.name}`}
                        value={sel.amount} onChange={e => setAmt(g.id, e.target.value)} autoFocus
                      />
                      <span className="goal-eur">€</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {hasInvalid && <div className="split-remaining"><TriangleAlert size={14} className="inline-icon" />Skontroluj sumu, napríklad 12,50.</div>}
        {overMax    && <div className="split-remaining"><TriangleAlert size={14} className="inline-icon" />Presah o <strong>{formatMoney(totalSelected - maxAmount)}</strong> nad sumu transakcie</div>}
        {exceedsGoal && <div className="split-remaining"><TriangleAlert size={14} className="inline-icon" />Suma presahuje zostatok cieľa</div>}

        <div className="split-actions">
          <button className="split-cancel-btn" onClick={onCancel}>Zrušiť</button>
          <button className="split-confirm-btn" disabled={!hasChange || hasInvalid || overMax || exceedsGoal} onClick={handleConfirm}>
            Potvrdiť
          </button>
        </div>
      </Dialog>
    </div>
  );
}
