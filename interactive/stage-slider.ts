import { clamp, segment } from './math.ts';

/** Half the handle's width: its middle runs from one end of the line to the other. */
const inset = 9;

/**
 * A slider with a mark for each stage. The marks stand at even distances, whatever their values
 * are. Dragging shows everything in between, and a tap goes to the nearest stage.
 */
export function stageSlider(
  container: HTMLElement,
  {
    label,
    values,
    signal,
    onMove,
    onPick,
  }: {
    label: string;
    /** Where each stage begins, in rising order. */
    values: readonly number[];
    signal: AbortSignal;
    onMove: (value: number) => void;
    onPick: (stage: number) => void;
  },
) {
  const last = values.length - 1;
  const root = document.createElement('div');
  root.className = 'stage-slider';
  const marks = values.map((_, i) => {
    const mark = document.createElement('span');
    mark.className = 'stage-slider-mark';
    mark.style.setProperty('--at', String(i / last));
    return mark;
  });
  // The control for the keyboard and for assistive technology. A pointer uses what is drawn.
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min: values[0], max: values[last], step: 'any' });
  input.setAttribute('aria-label', label);
  input.addEventListener('input', () => onMove(Number(input.value)), { signal });
  const handle = document.createElement('span');
  handle.className = 'stage-slider-handle';
  root.append(...marks, input, handle);
  container.append(root);

  let shown = 0;
  /** Moves the handle alone, so that it can keep up with a picture that still eases into place. */
  const follow = (value: number) => {
    const next = Math.max(
      1,
      values.findIndex((start) => value <= start),
    );
    shown = (next - 1 + segment(value, values[next - 1], values[next])) / last;
    root.style.setProperty('--at', String(shown));
    marks.forEach((mark, i) => mark.classList.toggle('is-passed', values[i] <= value));
  };
  const set = (value: number, text: string) => {
    input.value = String(value);
    input.setAttribute('aria-valuetext', text);
    follow(value);
  };

  const line = () => {
    const { left, width } = root.getBoundingClientRect();
    return { start: left + inset, length: width - 2 * inset };
  };
  let drag: { pointer: number; from: number; grip: number; moved: boolean } | undefined;
  root.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button || !event.isPrimary) return;
      const { start, length } = line();
      // Taken by its edge, the handle does not jump under the pointer.
      const beside = event.clientX - start - shown * length;
      drag = {
        pointer: event.pointerId,
        from: event.clientX,
        grip: Math.abs(beside) < 2 * inset ? beside : 0,
        moved: false,
      };
      root.setPointerCapture(event.pointerId);
    },
    { signal },
  );
  root.addEventListener(
    'pointermove',
    (event) => {
      if (drag?.pointer !== event.pointerId || !event.buttons) return;
      if (!drag.moved && Math.abs(event.clientX - drag.from) < 4) return;
      if (!drag.moved) input.focus({ preventScroll: true });
      drag.moved = true;
      const { start, length } = line();
      const at = clamp((event.clientX - drag.grip - start) / length) * last;
      // The handle catches at a stage, which would be hard to hit exactly.
      const nearest = Math.round(at),
        stage = Math.min(last - 1, Math.floor(at));
      const between = values[stage] + (values[stage + 1] - values[stage]) * (at - stage);
      const value = (Math.abs(at - nearest) / last) * length < 6 ? values[nearest] : Math.round(between * 10) / 10;
      if (value !== Number(input.value)) onMove(value);
    },
    { signal },
  );
  root.addEventListener(
    'pointerup',
    (event) => {
      if (drag?.pointer !== event.pointerId) return;
      const { moved } = drag;
      drag = undefined;
      if (moved) return;
      const { start, length } = line();
      input.focus({ preventScroll: true });
      onPick(Math.round(clamp((event.clientX - start) / length) * last));
    },
    { signal },
  );
  // The page scrolls instead.
  root.addEventListener('pointercancel', () => (drag = undefined), { signal });
  return { set, follow };
}
