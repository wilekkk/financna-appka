import { useState, useId } from 'react';
import { parseMoneyInput, isInvalidMoney, toMoneyInput, MONEY_INPUT_PROPS } from '../utils/moneyInput';
import Dialog from './Dialog';

export default function GoalForm({ goal, onSave, onCancel }) {
  const titleId = useId();
  const [name, setName]     = useState(goal?.name ?? '');
  const [amount, setAmount] = useState(goal?.targetAmount != null ? toMoneyInput(goal.targetAmount) : '');
  const existingInitial = goal?.allocations?.find(a => a.initial);
  const [initial, setInitial] = useState(existingInitial ? toMoneyInput(existingInitial.amount) : '');

  const invalid = isInvalidMoney(amount) || isInvalidMoney(initial);
  const canSave = name.trim() && !invalid;

  const handleSave = () => {
    if (!canSave) return;
    const parsed = parseMoneyInput(amount);
    const parsedInitial = parseMoneyInput(initial);
    const allocations = (goal?.allocations || []).filter(a => !a.initial);
    if (parsedInitial > 0) {
      allocations.unshift({ id: existingInitial?.id ?? Date.now(), initial: true, amount: parsedInitial });
    }
    onSave({ name: name.trim(), targetAmount: parsed > 0 ? parsed : null, allocations });
  };

  return (
    <div className="confirm-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
      <Dialog className="confirm-modal" onClose={onCancel} labelledBy={titleId}>
        <h3 className="confirm-modal-title" id={titleId}>{goal ? 'Upraviť cieľ' : 'Nový cieľ'}</h3>
        <div className="goal-form">
          <input className="goal-input" type="text" placeholder="Názov cieľa (napr. Dovolenka)"
            value={name} onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSave()} autoFocus />
          <div className="goal-amount-row">
            <input className={`goal-input${isInvalidMoney(amount) ? ' goal-input--error' : ''}`} {...MONEY_INPUT_PROPS} placeholder="Cieľová suma (voliteľné)"
              value={amount} onChange={e => setAmount(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSave()} />
            <span className="goal-eur">€</span>
          </div>
          <div className="goal-amount-row">
            <input className={`goal-input${isInvalidMoney(initial) ? ' goal-input--error' : ''}`} {...MONEY_INPUT_PROPS} placeholder="Už nasporené (voliteľné)"
              value={initial} onChange={e => setInitial(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSave()} />
            <span className="goal-eur">€</span>
          </div>
          {invalid && <span className="dialog-hint">Zadaj sumu, napríklad 1 200 alebo 12,50.</span>}
        </div>
        <div className="confirm-modal-actions">
          <button className="confirm-modal-cancel" onClick={onCancel}>Zrušiť</button>
          <button className="confirm-modal-ok" disabled={!canSave} onClick={handleSave}>
            {goal ? 'Uložiť' : 'Pridať'}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
