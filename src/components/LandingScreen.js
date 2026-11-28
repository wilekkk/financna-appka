import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { formatMoney, formatPercent } from '../utils/format';
import PrivacyScreen from './PrivacyScreen';
import './LandingScreen.css';

// Úvodná stránka pred prihlásením: čo appka robí, ukážka triedenia výpisu, video a súkromie.
// Tlačidlá posielajú na prihlasovaciu obrazovku (onLogin) alebo rovno na registráciu (onRegister).

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

// Prvok sa „zapne“, keď sa prvýkrát objaví na obrazovke (bez IntersectionObserver hneď).
function useInView(threshold = 0.3) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) { setInView(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); observer.disconnect(); }
    }, { threshold });
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, inView];
}

// Koľko z vysokej sekcie je už prescrollované: 0 na začiatku, 1 na konci.
function useScrollProgress(ref, enabled) {
  const [progress, setProgress] = useState(enabled ? 0 : 1);
  useEffect(() => {
    if (!enabled) return undefined;
    let frame = 0;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      setProgress(distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : 1);
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ref, enabled]);
  return progress;
}

// Číslo, ktoré po zobrazení narastie z nuly na cieľovú hodnotu.
function useCountUp(target, active, duration = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    if (prefersReducedMotion()) { setValue(target); return undefined; }
    let frame = 0;
    const start = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, duration]);
  return value;
}

// Nadpis sekcie sa vysunie spoza spodnej hrany, odstavec pod ním sa jemne objaví.
function SectionHead({ title, children, className = '' }) {
  const [ref, inView] = useInView(0.4);
  return (
    <div ref={ref} className={`lp-head ${inView ? 'is-in' : ''} ${className}`}>
      <h2 className="lp-h2"><span className="lp-mask"><span className="lp-mask-inner">{title}</span></span></h2>
      {children && <p className="lp-lead">{children}</p>}
    </div>
  );
}

const Mark = () => (
  <svg className="lp-mark" viewBox="0 0 18 18" aria-hidden="true">
    <rect x="1" y="7" width="4" height="10" rx="1" fill="var(--cat-needs)" />
    <rect x="7" y="3" width="4" height="14" rx="1" fill="var(--cat-wants)" />
    <rect x="13" y="10" width="4" height="7" rx="1" fill="var(--cat-savings)" />
  </svg>
);

const CATEGORY = {
  needs: { label: 'Needs', dx: 1, dy: 0 },
  wants: { label: 'Wants', dx: -1, dy: 0 },
  savings: { label: 'Savings', dx: 0, dy: -1 },
};
const CATEGORY_KEYS = Object.keys(CATEGORY);

// ── Úvod ────────────────────────────────────────────────────────────────────

const HERO_SPLIT = [
  { key: 'needs', amount: 1077.01 },
  { key: 'wants', amount: 310.99 },
  { key: 'savings', amount: 350 },
];
const HERO_TOTAL = HERO_SPLIT.reduce((s, c) => s + c.amount, 0);

function Hero({ onRegister, onLogin }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLoaded(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <section className={`lp-hero ${loaded ? 'is-in' : ''}`}>
      <div className="lp-wrap">
        <h1 className="lp-h1">Kam ti miznú peniaze?</h1>
        <p className="lp-hero-lead">
          Nahraj výpis z banky a každú platbu jedným potiahnutím zaraď. Na konci mesiaca presne vieš,
          koľko išlo na nevyhnutné veci, koľko na radosti a koľko si odložil.
        </p>
        <div className="lp-actions">
          <button type="button" className="lp-btn lp-btn--primary" onClick={onRegister}>Vytvoriť účet zadarmo</button>
          <button type="button" className="lp-btn lp-btn--ghost" onClick={onLogin}>Už mám účet</button>
        </div>

        <figure className="lp-split">
          <div className="lp-split-bar" aria-hidden="true">
            {HERO_SPLIT.map((c, i) => (
              <span key={c.key} className={`lp-split-seg lp-split-seg--${c.key}`}
                    style={{ '--w': `${(c.amount / HERO_TOTAL) * 100}%`, '--d': `${350 + i * 140}ms` }} />
            ))}
          </div>
          <div className="lp-split-legend">
            {HERO_SPLIT.map(c => (
              <div key={c.key} className={`lp-split-item lp-split-item--${c.key}`}>
                <span className="lp-split-name">{CATEGORY[c.key].label}</span>
                <span className="lp-split-pct">{formatPercent((c.amount / HERO_TOTAL) * 100)} %</span>
                <span className="lp-split-amount">{formatMoney(c.amount)}</span>
              </div>
            ))}
          </div>
          <figcaption className="lp-caption">Príklad: výdavky za november, {formatMoney(HERO_TOTAL)}, rozdelené na nevyhnutné, radosti a sporenie.</figcaption>
        </figure>
      </div>
    </section>
  );
}

// ── Triedenie výpisu pri scrollovaní ────────────────────────────────────────

const STATEMENT = [
  { date: '01.11.', store: 'Nájom', amount: -520, cat: 'needs' },
  { date: '03.11.', store: 'Lidl', amount: -42.8, cat: 'needs' },
  { date: '04.11.', store: 'Netflix', amount: -13.99, cat: 'wants' },
  { date: '05.11.', store: 'Prevod na sporiaci účet', amount: -150, cat: 'savings' },
  { date: '08.11.', store: 'Orange', amount: -25, cat: 'needs' },
  { date: '12.11.', store: 'Bistro na rohu', amount: -18.4, cat: 'wants' },
  { date: '15.11.', store: 'Kurz angličtiny', amount: -89, cat: 'savings' },
  { date: '20.11.', store: 'Kaufland', amount: -63.15, cat: 'needs' },
];
const INCOME = 1850;
const EXPENSES = STATEMENT.reduce((s, r) => s - r.amount, 0);

const STEPS = [
  { title: 'Nahraj výpis', text: 'Stiahni si výpis z internet bankingu a nahraj ho do mesiaca. Appka z neho prečíta všetky platby.' },
  { title: 'Potiahni každú platbu', text: 'Doprava Needs, doľava Wants, hore Savings. Väčší nákup vieš rozdeliť medzi viac kategórií.' },
  { title: 'Pozri si mesiac', text: 'Hneď vidíš, koľko ti zostalo a ako sa výdavky delia. Bez tabuliek a bez prepisovania.' },
];

// Časti priebehu: 0–0,16 sa načíta výpis, 0,2–0,82 sa triedi, od 0,86 súhrn mesiaca.
const LOAD_END = 0.16;
const SORT_START = 0.2;
const SORT_END = 0.82;
const SUMMARY_START = 0.86;
const SORT_STEP = (SORT_END - SORT_START) / STATEMENT.length;

function SortSection() {
  const ref = useRef(null);
  const [animated] = useState(() => !prefersReducedMotion());
  const p = useScrollProgress(ref, animated);
  const step = p < SORT_START - 0.02 ? 0 : p < SUMMARY_START ? 1 : 2;

  const rows = STATEMENT.map((row, i) => {
    const local = (p - SORT_START - i * SORT_STEP) / SORT_STEP; // 0–1 počas triedenia tohto riadku
    return {
      ...row,
      visible: p >= (i / STATEMENT.length) * LOAD_END,
      sorted: local >= 0.55,
      swipe: local > 0 && local < 1 ? Math.sin(local * Math.PI) : 0,
    };
  });
  const totals = Object.fromEntries(CATEGORY_KEYS.map(key =>
    [key, rows.filter(r => r.sorted && r.cat === key).reduce((s, r) => s - r.amount, 0)]));
  const sortedCount = rows.filter(r => r.sorted).length;

  return (
    <section ref={ref} className={`lp-sort ${animated ? '' : 'lp-sort--static'}`} aria-labelledby="lp-sort-title">
      <div className="lp-sort-sticky">
        <div className="lp-wrap lp-sort-grid">
          <div className="lp-sort-copy">
            <h2 id="lp-sort-title" className="lp-h2">Z výpisu prehľad za pár minút.</h2>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <li key={s.title} className={`lp-step ${i === step ? 'is-active' : ''} ${i < step ? 'is-done' : ''}`}>
                  <span className="lp-step-num">{i + 1}</span>
                  <div>
                    <p className="lp-step-title">{s.title}</p>
                    <p className="lp-step-text">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="lp-statement" aria-hidden="true">
            <div className="lp-statement-top">
              <span className="lp-statement-month">November 2026</span>
              <span className="lp-statement-count">{sortedCount} z {STATEMENT.length} roztriedených</span>
            </div>
            <div className="lp-statement-bar">
              {CATEGORY_KEYS.map(key => (
                <span key={key} className={`lp-statement-seg lp-statement-seg--${key}`} style={{ width: `${(totals[key] / EXPENSES) * 100}%` }} />
              ))}
            </div>
            <div className="lp-statement-legend">
              {CATEGORY_KEYS.map(key => (
                <span key={key} className={`lp-statement-total lp-statement-total--${key}`}>
                  {CATEGORY[key].label} <b>{formatMoney(totals[key])}</b>
                </span>
              ))}
            </div>

            <ul className="lp-rows">
              <li className={`lp-row lp-row--income ${p > 0 || !animated ? 'is-visible is-sorted' : ''}`}>
                <span className="lp-row-date">01.11.</span>
                <span className="lp-row-store">Výplata</span>
                <span className="lp-row-tag">Príjem</span>
                <span className="lp-row-amount">{formatMoney(INCOME, { sign: true })}</span>
              </li>
              {rows.map(r => (
                <li key={r.store}
                    className={`lp-row lp-row--${r.cat} ${r.visible ? 'is-visible' : ''} ${r.sorted ? 'is-sorted' : ''}`}
                    style={{ '--swipe': r.swipe, '--dx': CATEGORY[r.cat].dx, '--dy': CATEGORY[r.cat].dy }}>
                  <span className="lp-row-date">{r.date}</span>
                  <span className="lp-row-store">{r.store}</span>
                  <span className="lp-row-tag">{CATEGORY[r.cat].label}</span>
                  <span className="lp-row-amount">{formatMoney(r.amount)}</span>
                </li>
              ))}
            </ul>

            <div className={`lp-statement-sum ${step === 2 ? 'is-visible' : ''}`}>
              <span>Zostatok mesiaca</span>
              <b>{formatMoney(INCOME - EXPENSES, { sign: true })}</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Banky ───────────────────────────────────────────────────────────────────

const BANKS = [
  { name: 'Tatra banka', how: 'CSV výpis z internet bankingu' },
  { name: 'Revolut', how: 'CSV výpis z aplikácie' },
  { name: 'VÚB', how: 'Výpis z účtu aj z kreditnej karty v Exceli' },
  { name: 'Iná banka', how: 'Výpis zatriedi AI podľa pokynov z appky, ty ho skontroluješ a nahráš' },
];

function Banks() {
  const [ref, inView] = useInView(0.25);
  return (
    <section className="lp-section">
      <div className="lp-wrap lp-two">
        <SectionHead title="Funguje s výpisom z tvojej banky.">
          Netreba nič prepisovať ručne. Ak sa výpis prekrýva s tým, čo už máš nahraté, appka duplicitné platby nájde a opýta sa ťa.
        </SectionHead>
        <dl ref={ref} className={`lp-banks ${inView ? 'is-in' : ''}`}>
          {BANKS.map((b, i) => (
            <div key={b.name} className="lp-bank" style={{ '--d': `${i * 90}ms` }}>
              <dt>{b.name}</dt>
              <dd>{b.how}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// ── Rok a ciele ─────────────────────────────────────────────────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Máj', 'Jún', 'Júl', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];
const NET = [310, 420, 280, 515, 365, 610, -140, 455, 390, 610, 612, null];
const NET_TOTAL = NET.reduce((s, v) => s + (v || 0), 0);
const NET_MAX = Math.max(...NET.map(v => Math.abs(v || 0)));

const GOALS = [
  { name: 'Dovolenka v lete', saved: 1240, target: 2000 },
  { name: 'Rezerva na horšie časy', saved: 3600, target: 6000 },
  { name: 'Nový notebook', saved: 450, target: 1200 },
];

function YearAndGoals() {
  const [yearRef, yearIn] = useInView(0.35);
  const [goalsRef, goalsIn] = useInView(0.35);
  const total = useCountUp(NET_TOTAL, yearIn);
  return (
    <section className="lp-section">
      <div className="lp-wrap lp-two lp-two--even">
        <div>
          <SectionHead title="Celý rok na jednej obrazovke.">
            Ktorý mesiac sa podaril a kde to ušlo. Príjmy, výdavky a rozdelenie za každý mesiac aj za celý rok.
          </SectionHead>
          <div ref={yearRef} className={`lp-year ${yearIn ? 'is-in' : ''}`}>
            <p className="lp-year-total">
              <span className="lp-year-value">{formatMoney(Math.round(total), { sign: true })}</span>
              <span className="lp-year-label">ušetrené od januára</span>
            </p>
            <div className="lp-bars" role="img" aria-label={`Čistý cashflow po mesiacoch, spolu ${formatMoney(NET_TOTAL, { sign: true })}`}>
              {NET.map((v, i) => (
                <div key={MONTHS[i]} className="lp-bar-col">
                  <div className="lp-bar-area">
                    {v !== null && (
                      <span className={`lp-bar ${v < 0 ? 'lp-bar--neg' : ''}`}
                            style={{ '--h': `${(Math.abs(v) / NET_MAX) * 100}%`, '--d': `${i * 55}ms` }} />
                    )}
                  </div>
                  <span className="lp-bar-month">{MONTHS[i]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div>
          <SectionHead title="Ciele, na ktoré si odkladáš.">
            Každý vklad na sporenie môžeš priradiť k cieľu. Appka ráta, koľko ti ešte chýba.
          </SectionHead>
          <ul ref={goalsRef} className={`lp-goals ${goalsIn ? 'is-in' : ''}`}>
            {GOALS.map((g, i) => (
              <li key={g.name} className="lp-goal" style={{ '--p': `${(g.saved / g.target) * 100}%`, '--d': `${i * 140}ms` }}>
                <div className="lp-goal-top">
                  <span className="lp-goal-name">{g.name}</span>
                  <span className="lp-goal-amount">{formatMoney(g.saved)} <span>z {formatMoney(g.target)}</span></span>
                </div>
                <span className="lp-goal-track"><span className="lp-goal-fill" /></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ── Video ───────────────────────────────────────────────────────────────────

function VideoSection() {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const play = () => {
    setPlaying(true);
    const result = videoRef.current?.play?.();
    if (result?.catch) result.catch(() => setPlaying(false));
  };
  return (
    <section className="lp-section">
      <div className="lp-wrap lp-two lp-two--video">
        <SectionHead title="Pozri si appku za 30 sekúnd.">
          Od nahratia výpisu po prehľad celého roka. Video má zvuk, tak si zapni reproduktor.
        </SectionHead>
        <div className="lp-video">
          <video ref={videoRef} src="/landing/financna-appka.mp4" poster="/landing/financna-appka-poster.jpg"
                 preload="none" playsInline controls={playing} onEnded={() => setPlaying(false)} />
          {!playing && (
            <button type="button" className="lp-video-play" onClick={play} aria-label="Prehrať video o appke">
              <span className="lp-video-play-icon"><Play size={24} fill="currentColor" strokeWidth={0} /></span>
              <span className="lp-video-play-text">Prehrať video (30 s)</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// ── Súkromie ────────────────────────────────────────────────────────────────

const PRIVACY = [
  { title: 'Výpis sa spracuje v prehliadači', text: 'Súbor z banky sa nikam neposiela. Uložia sa len prečítané platby a tvoje zatriedenie.' },
  { title: 'Dáta sú v Európskej únii', text: 'Účet a dáta sú uložené na serveroch v Írsku a vidíš ich len ty.' },
  { title: 'Odchod kedykoľvek', text: 'Všetky dáta si stiahneš jedným klikom. Účet aj so všetkým zmažeš v profile.' },
  { title: 'Bez reklám', text: 'Appka nezobrazuje reklamy a tvoje údaje nepredáva ani nepoužíva na reklamu.' },
];

function Privacy({ onShowPrivacy }) {
  const [ref, inView] = useInView(0.25);
  return (
    <section className="lp-section lp-paper">
      <div className="lp-wrap">
        <SectionHead title="Tvoje financie patria tebe." className="lp-head--narrow">
          Appka nepotrebuje prístup k tvojmu bankovému účtu. Pracuje len s výpisom, ktorý jej sám dáš.
        </SectionHead>
        <ul ref={ref} className={`lp-facts ${inView ? 'is-in' : ''}`}>
          {PRIVACY.map((f, i) => (
            <li key={f.title} className="lp-fact" style={{ '--d': `${i * 90}ms` }}>
              <p className="lp-fact-title">{f.title}</p>
              <p className="lp-fact-text">{f.text}</p>
            </li>
          ))}
        </ul>
        <button type="button" className="lp-link" onClick={onShowPrivacy}>Prečítať zásady ochrany súkromia</button>
      </div>
    </section>
  );
}

// ── Stránka ─────────────────────────────────────────────────────────────────

export default function LandingScreen({ onLogin, onRegister }) {
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const openPrivacy = () => { setShowPrivacy(true); window.scrollTo(0, 0); };
  if (showPrivacy) return <PrivacyScreen onBack={() => setShowPrivacy(false)} />;

  return (
    <div className="lp">
      <header className={`lp-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="lp-wrap lp-nav-inner">
          <span className="lp-brand"><Mark />Finančná appka</span>
          <div className="lp-nav-actions">
            <button type="button" className="lp-nav-link" onClick={onLogin}>Prihlásiť sa</button>
            <button type="button" className="lp-btn lp-btn--primary lp-btn--small" onClick={onRegister}>Vytvoriť účet</button>
          </div>
        </div>
      </header>

      <main>
        <Hero onRegister={onRegister} onLogin={onLogin} />
        <SortSection />
        <Banks />
        <YearAndGoals />
        <VideoSection />
        <Privacy onShowPrivacy={openPrivacy} />

        <section className="lp-final">
          <div className="lp-wrap">
            <SectionHead title="Prvý mesiac roztriedíš ešte dnes.">
              Stačí email a heslo. Appka je zadarmo a funguje v prehliadači na mobile aj na počítači.
            </SectionHead>
            <div className="lp-actions">
              <button type="button" className="lp-btn lp-btn--primary" onClick={onRegister}>Vytvoriť účet zadarmo</button>
              <button type="button" className="lp-btn lp-btn--ghost" onClick={onLogin}>Prihlásiť sa</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-inner">
          <span className="lp-brand lp-brand--small"><Mark />Finančná appka</span>
          <button type="button" className="lp-footer-link" onClick={openPrivacy}>Zásady ochrany súkromia</button>
          <span className="lp-footer-copy">© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
