import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Dialog from './Dialog';

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Otvoriť</button>
      {open && (
        <Dialog onClose={() => setOpen(false)} labelledBy="t">
          <h3 id="t">Naozaj?</h3>
          <button>Zrušiť</button>
          <button>Potvrdiť</button>
        </Dialog>
      )}
    </>
  );
}

test('okno je ohlásené s nadpisom, kurzor je v ňom, Esc ho zavrie a kurzor sa vráti', () => {
  render(<Page />);
  const opener = screen.getByText('Otvoriť');
  opener.focus();
  fireEvent.click(opener);

  const dialog = screen.getByRole('dialog', { name: 'Naozaj?' });
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(document.activeElement).toBe(screen.getByText('Zrušiť'));

  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByText('Potvrdiť')); // Tab neutečie z okna

  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(opener);
});

test('pri dvoch oknách zavrie Esc len to vrchné', () => {
  const closeBottom = jest.fn();
  const closeTop = jest.fn();
  render(
    <>
      <Dialog onClose={closeBottom} label="Spodné"><button>A</button></Dialog>
      <Dialog onClose={closeTop} label="Vrchné"><button>B</button></Dialog>
    </>
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(closeTop).toHaveBeenCalledTimes(1);
  expect(closeBottom).not.toHaveBeenCalled();
});
