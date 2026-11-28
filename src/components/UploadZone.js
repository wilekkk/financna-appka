import { FileUp, TriangleAlert, Download, Copy } from 'lucide-react';
import { useState, useRef } from 'react';
import { parseCSV, parseRevolutCSV, describeSkipped, CsvFormatError } from '../utils/csv';
import { parseVubFile } from '../utils/vub';
import { parseAiCsv, resolveNewSubcategories } from '../utils/aiImport';
import { buildAiInstructions, AI_INSTRUCTIONS_FILE } from '../utils/aiTemplate';
import { downloadText } from '../utils/exportData';
import { BANK_STATEMENT_HELP } from '../constants';

// Každá banka má vlastný formát výpisu. CSV (Tatra, Revolut) sa číta ako text v danom kódovaní;
// ak sa v prvom kódovaní nedá prečítať (chýba stĺpec), skúsi sa ďalšie. VÚB posiela súbor Excel (.xls),
// ten sa číta ako binárny súbor. „Zatriedené cez AI“ je súbor CSV, ktorý vrátila AI podľa pokynov z appky.
const BANKS = {
  tatra:   { label: 'Tatra banka', what: 'CSV výpis z Tatra banky', accept: '.csv', parse: parseCSV, encodings: ['windows-1250', 'utf-8'] },
  revolut: { label: 'Revolut', what: 'CSV výpis z Revolutu', accept: '.csv', parse: parseRevolutCSV, encodings: ['utf-8'] },
  vub:     { label: 'VÚB', what: 'XLS výpis z VÚB', accept: '.xls,.xlsx', parseBinary: parseVubFile },
  ai:      { label: 'Zatriedené cez AI', what: 'CSV súbor od AI podľa pokynov z appky', upload: 'Nahraj súbor, ktorý ti vrátila AI', accept: '.csv,.txt', encodings: ['utf-8'] },
};

const readFile = (file, encoding) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = e => resolve(e.target.result);
  reader.onerror = () => reject(new Error('Súbor sa nepodarilo prečítať.'));
  if (encoding) reader.readAsText(file, encoding);
  else reader.readAsArrayBuffer(file);
});

// Prečíta výpis. Chyba formátu v poslednom kódovaní sa pošle ďalej, inak sa skúsi ďalšie kódovanie.
async function parseFile(file, { parse, parseBinary, encodings }) {
  if (parseBinary) return parseBinary(await readFile(file));
  for (let i = 0; i < encodings.length; i++) {
    try {
      return parse(await readFile(file, encodings[i]));
    } catch (err) {
      if (!(err instanceof CsvFormatError) || i === encodings.length - 1) throw err;
    }
  }
}

const plural = n => (n === 1 ? 'transakciu' : n < 5 ? 'transakcie' : 'transakcií');

export default function UploadZone({ onLoad, customCategories = [], savingsGoals = [] }) {
  const inputRef              = useRef();
  const [bank, setBank]         = useState('tatra');
  const [dropping, setDropping] = useState(false);
  const [error, setError]       = useState('');
  // { transactions, skippedNotes, info, warnings, newSubcategories }: súhrn, ktorý čaká na potvrdenie
  const [review, setReview]     = useState(null);
  const [selectedNew, setSelectedNew] = useState([]); // kľúče nových podkategórií, ktoré sa majú vytvoriť
  const [copied, setCopied]     = useState('');

  // Pri súbore od AI sa podkategórie a ciele hľadajú medzi tými, ktoré má používateľ v appke.
  const config = bank === 'ai'
    ? { ...BANKS.ai, parse: text => parseAiCsv(text, { customCategories, savingsGoals }) }
    : BANKS[bank];
  const instructions = () => buildAiInstructions({ customCategories, savingsGoals });

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setReview(null);
    try {
      const { transactions, skipped, info = [], warnings = [], newSubcategories = [] } = await parseFile(file, config);
      if (!transactions.length) throw new Error('Nenašli sa žiadne transakcie.');
      const skippedNotes = describeSkipped(skipped);
      // Súbor od AI sa vždy ukáže na kontrolu (súčty), výpis z banky len keď sa niečo vynechalo.
      if (skippedNotes.length || info.length || warnings.length || newSubcategories.length) {
        setReview({ transactions, skippedNotes, info, warnings, newSubcategories });
        setSelectedNew(newSubcategories.map(p => p.key)); // predvolene sa vytvoria všetky
      } else {
        onLoad(transactions);
      }
    } catch (err) {
      setError(`${err.message} Skontroluj, či je to ${config.what}.`);
    }
  };

  const copyInstructions = async () => {
    try {
      await navigator.clipboard.writeText(instructions());
      setCopied('Pokyny sú skopírované. Vlož ich do AI.');
    } catch {
      setCopied('Kopírovanie nefunguje, stiahni si pokyny ako súbor.');
    }
  };

  // Po potvrdení: zaškrtnuté nové podkategórie sa vytvoria (uložia sa spolu s mesiacom)
  const confirmReview = () => {
    const { transactions, created } = resolveNewSubcategories(review.transactions, review.newSubcategories, selectedNew);
    onLoad(transactions, created);
  };
  const toggleNew = key => setSelectedNew(keys => (keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key]));

  if (review) {
    const count = review.transactions.length;
    return (
      <div className="upload-area">
        <div className="upload-review" role="status">
          <p className="upload-review-title">Našli sme {count} {plural(count)}.</p>
          {review.info.length > 0 && <ul className="upload-review-info">{review.info.map(line => <li key={line}>{line}</li>)}</ul>}
          {review.skippedNotes.length > 0 && <>
            <p className="upload-review-text"><TriangleAlert size={14} className="inline-icon" />Niektoré riadky sme vynechali a nezapočítajú sa:</p>
            <ul>{review.skippedNotes.map(note => <li key={note}>{note}</li>)}</ul>
          </>}
          {review.newSubcategories.length > 0 && <>
            <p className="upload-review-text">Nové podkategórie od AI. Zaškrtnuté sa vytvoria, pri ostatných ostane podkategória prázdna:</p>
            <ul className="upload-review-new">
              {review.newSubcategories.map(p => (
                <li key={p.key}>
                  <label>
                    <input type="checkbox" checked={selectedNew.includes(p.key)} onChange={() => toggleNew(p.key)} />
                    <span>{p.name}</span>
                    <span className="upload-review-muted">{p.type === 'expense' ? 'výdavky' : 'príjmy'}, {p.count} {plural(p.count)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>}
          {review.warnings.length > 0 && <>
            <p className="upload-review-text"><TriangleAlert size={14} className="inline-icon" />Na toto si daj pozor:</p>
            <ul>{review.warnings.map(note => <li key={note}>{note}</li>)}</ul>
          </>}
          <div className="dialog-actions">
            <button type="button" className="dialog-cancel-btn" onClick={() => setReview(null)}>Zrušiť</button>
            <button type="button" className="primary-action-btn" onClick={confirmReview}>Pokračovať</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="upload-area">
      <div className="upload-bank" role="group" aria-label="Banka">
        {Object.entries(BANKS).map(([key, { label }]) => (
          <button key={key} type="button"
                  className={`category-type-btn${bank === key ? ' category-type-btn--active' : ''}`}
                  aria-pressed={bank === key}
                  onClick={() => { setBank(key); setError(''); setCopied(''); }}>
            {label}
          </button>
        ))}
      </div>
      {bank === 'ai' && (
        <div className="ai-steps">
          <ol>
            <li>
              Stiahni si pokyny pre AI. Sú v nich tvoje podkategórie a ciele sporenia.
              <span className="ai-steps-actions">
                <button type="button" className="text-btn text-btn--icon" onClick={() => downloadText(AI_INSTRUCTIONS_FILE, instructions())}><Download size={15} />Stiahnuť pokyny</button>
                <button type="button" className="text-btn text-btn--icon" onClick={copyInstructions}><Copy size={15} />Kopírovať</button>
              </span>
              {copied && <span className="ai-steps-note">{copied}</span>}
            </li>
            <li>V AI (napr. ChatGPT alebo Claude) vlož pokyny a prilož výpis z banky za jeden mesiac, v akomkoľvek formáte.</li>
            <li>Súbor CSV, ktorý ti AI vráti, nahraj sem. Pred uložením porovnaj súčty s výpisom z banky.</li>
          </ol>
          <p className="ai-steps-note">Výpis posielaš AI službe ty sám, appka ho nikam neposiela.</p>
        </div>
      )}
      <div
        className={`upload-zone${dropping ? ' upload-zone--active' : ''}`}
        onClick={() => inputRef.current.click()}
        onDragOver={e => { e.preventDefault(); setDropping(true); }}
        onDragLeave={() => setDropping(false)}
        onDrop={e => { e.preventDefault(); setDropping(false); handleFile(e.dataTransfer.files[0]); }}
      >
        <div className="upload-icon"><FileUp size={36} strokeWidth={1.5} /></div>
        <p className="upload-label">{config.upload || `Nahraj ${config.what}`}</p>
        <p className="upload-sub">Klikni alebo pretiahni súbor sem</p>
        <input ref={inputRef} type="file" accept={config.accept} style={{ display: 'none' }}
               onChange={e => { handleFile(e.target.files[0]); e.target.value = ''; }} />
      </div>
      {BANK_STATEMENT_HELP[bank] && (
        <details className="upload-help">
          <summary>Ako stiahnuť výpis {BANK_STATEMENT_HELP[bank].from}?</summary>
          <ol>{BANK_STATEMENT_HELP[bank].steps.map(step => <li key={step}>{step}</li>)}</ol>
        </details>
      )}
      {error && <p className="upload-error">{error}</p>}
    </div>
  );
}
