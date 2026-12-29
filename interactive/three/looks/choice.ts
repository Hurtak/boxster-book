import { isLook, looks, type LookId } from './catalogue.ts';
import type { Theme } from './types.ts';

const storageKey = 'boxster-figure-look';

/** The reader's last choice, or else the look that the book opens with. */
function remembered(): LookId {
  try {
    const saved = localStorage.getItem(storageKey);
    if (isLook(saved)) return saved;
  } catch {
    /* Without storage every visit starts with the first look. */
  }
  return looks[0].id;
}

// The page's look and colour theme are attributes of the document, so that every
// figure follows whatever sets them. With an empty look the model is drawn as it is.
export function chosenLook(): LookId | undefined {
  const { dataset } = document.documentElement;
  // The first figure on the page brings back the last choice.
  dataset.figureLook ??= remembered();
  return isLook(dataset.figureLook) ? dataset.figureLook : undefined;
}
export function chooseLook(look: LookId) {
  document.documentElement.dataset.figureLook = look;
  try {
    localStorage.setItem(storageKey, look);
  } catch {
    /* The choice still works for this visit without storage. */
  }
}
export const pageTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

export function onChoice(change: () => void, signal: AbortSignal) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributeFilter: ['data-figure-look', 'data-theme'] });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}
