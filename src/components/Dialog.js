import { useEffect, useRef } from 'react';

// Spoločné správanie vyskakovacích okien:
// - čítačka obrazovky ich ohlási ako okno (role="dialog") s nadpisom,
// - po otvorení je kurzor v okne a klávesa Tab z neho neutečie,
// - Esc okno zavrie (onClose), po zatvorení sa kurzor vráti tam, kde bol.
// Ak je otvorených viac okien naraz, na klávesy reaguje len to najvrchnejšie.

const openDialogs = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialog(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    const token = {};
    openDialogs.push(token);
    // Prvok s autoFocus už kurzor má, inak ho dostane prvé tlačidlo či pole v okne
    if (dialog && !dialog.contains(document.activeElement)) {
      (dialog.querySelector(FOCUSABLE) || dialog).focus();
    }

    const onKeyDown = event => {
      if (openDialogs[openDialogs.length - 1] !== token || !dialog) return;
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current?.();
      } else if (event.key === 'Tab') {
        const items = [...dialog.querySelectorAll(FOCUSABLE)];
        if (!items.length) { event.preventDefault(); return; }
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openDialogs.splice(openDialogs.indexOf(token), 1);
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) previous.focus();
    };
  }, []);

  return ref;
}

// <Dialog onClose={…} labelledBy="id-nadpisu"> alebo label="Názov okna". Prvok môže byť aj formulár (as="form").
export default function Dialog({ as: Tag = 'div', onClose, labelledBy, label, children, ...rest }) {
  const ref = useDialog(onClose);
  return (
    <Tag ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : label}
         tabIndex={-1} {...rest}>
      {children}
    </Tag>
  );
}
