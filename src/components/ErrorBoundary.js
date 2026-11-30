import { Component } from 'react';
import LogoMark from './LogoMark';

// Keď niektorá časť appky nečakane spadne, React by inak ukázal prázdnu stránku.
// Namiesto toho sa ukáže správa s tlačidlom na obnovenie a krátkym technickým popisom chyby,
// ktorý môže používateľ skopírovať a poslať (bez dát appky, len čo a kde spadlo).
export function describeError(error, componentStack = '', now = new Date()) {
  const where = String(componentStack || '')
    .split('\n').map(line => line.trim()).filter(Boolean).slice(0, 4).join(' < ');
  return [
    `Chyba: ${error?.name || 'Error'}: ${error?.message || String(error)}`,
    where && `Kde: ${where}`,
    `Čas: ${now.toISOString()}`,
    typeof navigator !== 'undefined' && `Prehliadač: ${navigator.userAgent}`,
  ].filter(Boolean).join('\n');
}

export default class ErrorBoundary extends Component {
  state = { error: null, details: '', copied: '' };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Appka spadla:', error, info?.componentStack);
    this.setState({ details: describeError(error, info?.componentStack) });
  }

  copy = async () => {
    try {
      await navigator.clipboard.writeText(this.state.details || describeError(this.state.error));
      this.setState({ copied: 'Popis chyby je skopírovaný. Pošli ho autorovi appky.' });
    } catch {
      this.setState({ copied: 'Kopírovanie nefunguje. Popis chyby je nižšie, označ ho a skopíruj ručne.' });
    }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash-screen" role="alert">
        <div className="crash-card">
          <LogoMark className="crash-logo" />
          <h1 className="crash-title">Niečo sa pokazilo</h1>
          <p className="crash-text">
            Appka narazila na nečakanú chybu. Obnov stránku a skús to znova.
            Zmeny z posledných sekúnd pred chybou sa nemuseli uložiť, skontroluj ich.
          </p>
          <div className="crash-actions">
            <button type="button" className="primary-action-btn" onClick={() => window.location.reload()}>Obnoviť stránku</button>
            <button type="button" className="dialog-cancel-btn" onClick={this.copy}>Skopírovať popis chyby</button>
          </div>
          {this.state.copied && <p className="crash-note" role="status">{this.state.copied}</p>}
          <details className="crash-details">
            <summary>Technický popis</summary>
            <pre>{this.state.details || describeError(this.state.error)}</pre>
          </details>
        </div>
      </div>
    );
  }
}
