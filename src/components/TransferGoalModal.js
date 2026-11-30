import { useState, useId } from 'react';
import { formatMoney } from '../utils/format';
import { parseMoneyInput, isInvalidMoney, toMoneyInput, MONEY_INPUT_PROPS } from '../utils/moneyInput';
import Dialog from './Dialog';

export default function TransferGoalModal({ fromGoal, available, goals, onConfirm, onCancel }) {
  const titleId = useId();
  const targets = goals.filter(g => g.id !== fromGoal.id);
  const [toId, setToId]     = useState(targets[0]?.id ?? '');
  const [amount, setAmount] = useState(toMoneyInput(available));

  const parsed  = parseMoneyInput(amount) || 0;
  const tooMuch = parsed > available + 0.005;
  const invalid = isInvalidMoney(amount);
  const canSave = toId !== '' && parsed > 0 && !tooMuch;

  const handleSave = () => {
    if (canSave) onConfirm(targets.find(g => String(g.id) === String(toId)).id, parsed);
  };

  return (
    <div className="confirm-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
      <Dialog className="confirm-modal" onClose={onCancel} labelledBy={titleId}>
        <h3 className="confirm-modal-title" id={titleId}>Presunúť z „{fromGoal.name}“</h3>
        <div className="goal-form">
          <label className="dialog-label" htmlFor="transfer-to">Do cieľa</label>
          <select id="transfer-to" className="goal-input" value={toId} onChange={e => setToId(e.target.value)}>
            {targets.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <div className="goal-amount-row">
            <input className={`goal-input${tooMuch || invalid ? ' goal-input--error' : ''}`} {...MONEY_INPUT_PROPS}
              aria-label="Suma"
              value={amount} onChange={e => setAmount(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSave()} autoFocus />
            <span className="goal-eur">€</span>
          </div>
          <span className="dialog-hint">{invalid ? 'Zadaj sumu, napríklad 12,50.' : `Najviac ${formatMoney(available)}`}</span>
        </div>
        <div className="confirm-modal-actions">
          <button className="confirm-modal-cancel" onClick={onCancel}>Zrušiť</button>
          <button className="confirm-modal-ok" disabled={!canSave} onClick={handleSave}>Presunúť</button>
        </div>
      </Dialog>
    </div>
  );
}
