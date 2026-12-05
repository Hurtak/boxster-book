import { useRef, useState } from 'react';

export function PrintBook() {
  const pending = useRef(false);
  const [preparing, setPreparing] = useState(false),
    [failed, setFailed] = useState(false);
  const print = async () => {
    if (pending.current) return;
    pending.current = true;
    setPreparing(true);
    setFailed(false);
    try {
      await document.fonts.ready;
      await Promise.all(
        [...document.querySelectorAll<HTMLImageElement>('#book img')].map((image) => image.decode().catch(() => {})),
      );
      window.print();
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setPreparing(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className="print-book enhanced-only"
        aria-label="Print whole book"
        title="Print all chapters, illustrations and sources, or choose Save as PDF"
        disabled={preparing}
        aria-busy={preparing}
        onClick={() => {
          void print();
        }}
      >
        {preparing ? 'Preparing…' : 'Print whole book'}
      </button>
      {failed && (
        <p className="print-notice" role="status">
          Use your browser’s Print command to print the whole book or save it as a PDF.
        </p>
      )}
    </>
  );
}
