// Logo Finappky: písmeno F, ktorého stredné rameno končí modrou „odloženou“ časťou.
// Rovnaký tvar je v ikonách v priečinku public (favicon.svg, logo192.png…).
export default function LogoMark({ className = '' }) {
  return (
    <svg className={className} viewBox="18 12 28 40" aria-hidden="true" focusable="false">
      <rect x="20" y="14" width="8" height="36" rx="2" fill="#E8ECF2" />
      <rect x="20" y="14" width="26" height="8" rx="2" fill="#E8ECF2" />
      <rect x="20" y="28.5" width="13" height="8" rx="2" fill="#E8ECF2" />
      <rect x="36" y="28.5" width="8" height="8" rx="2" fill="#4C7DFF" />
    </svg>
  );
}
