import { looks } from './three/looks/catalogue.ts';
import { chooseLook, chosenLook, onChoice } from './three/looks/choice.ts';

const cog = `
  <svg aria-hidden="true" viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
    <path d="M8.7 3.9 9 1.8h2l.3 2.1 2.1.9 1.7-1.3 1.4 1.4-1.3 1.7.9 2.1 2.1.3v2l-2.1.3-.9 2.1 1.3 1.7-1.4 1.4-1.7-1.3-2.1.9-.3 2.1H9l-.3-2.1-2.1-.9-1.7 1.3-1.4-1.4 1.3-1.7-.9-2.1L1.8 11V9l2.1-.3.9-2.1-1.3-1.7 1.4-1.4 1.7 1.3z" />
    <circle cx="10" cy="10" r="2.6" />
  </svg>`;

let sequence = 0;

/**
 * Puts a cog at the end of a 3D figure's title, and returns the popup that it opens. The
 * style in it goes for every figure of the book and is remembered. A figure can add
 * settings of its own.
 */
export function figureSettings(title: HTMLElement, signal: AbortSignal) {
  const root = document.createElement('div');
  root.className = 'figure-settings';
  const button = document.createElement('button');
  button.type = 'button';
  button.title = 'Figure settings';
  button.innerHTML = cog;
  const popup = document.createElement('div');
  popup.className = 'figure-settings-popup';
  popup.id = `figure-settings-${++sequence}`;
  // So a press between the settings leaves the focus here, not on the panel around the figure.
  popup.tabIndex = -1;
  button.setAttribute('aria-controls', popup.id);
  const open = (shown: boolean) => {
    popup.hidden = !shown;
    button.setAttribute('aria-expanded', String(shown));
  };
  open(false);
  button.addEventListener('click', () => open(Boolean(popup.hidden)), { signal });
  // On the whole page, because in Safari a click does not give the cog the focus.
  addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || popup.hidden) return;
      event.preventDefault();
      open(false);
      button.focus();
    },
    { signal },
  );
  const leave = (target: EventTarget | null) => {
    if (target instanceof Node && !root.contains(target)) open(false);
  };
  addEventListener('pointerdown', ({ target }) => leave(target), { signal });
  // Without a destination nothing closes: the reader is in another window, or taps a label in Safari.
  root.addEventListener('focusout', ({ relatedTarget }) => leave(relatedTarget), { signal });

  const styles = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Style';
  styles.append(legend);
  const choices = looks.map(({ id, name }) => {
    const label = document.createElement('label');
    const choice = document.createElement('input');
    Object.assign(choice, { type: 'radio', name: `${popup.id}-style`, value: id });
    choice.addEventListener('change', () => chooseLook(id), { signal });
    label.append(choice, name);
    styles.append(label);
    return choice;
  });
  // None is chosen while the model is drawn without a look.
  const show = () => choices.forEach((choice) => (choice.checked = choice.value === chosenLook()));
  show();
  onChoice(show, signal);
  popup.append(styles);

  const line = document.createElement('div');
  line.className = 'figure-title';
  title.replaceWith(line);
  root.append(button, popup);
  line.append(title, root);
  return popup;
}
