import { figureSettings } from './figure-settings';
import { segment } from './math.ts';
import { stageSlider } from './stage-slider';
import type { CameraFrame, CameraPose } from './types';
import { panel } from './ui';

/** The stages of every tour, and where each begins on its slider. Whatever fades or moves follows these. */
export const stageAt = { car: 0, xRay: 30, closeUp: 65, exploded: 100 } as const;
type StageName = keyof typeof stageAt;
const stageNames: Record<StageName, string> = {
  car: 'Whole car',
  xRay: 'X-ray',
  closeUp: 'Close-up',
  exploded: 'Exploded',
};
const eachStage = Object.keys(stageAt) as StageName[];

/** The way of the camera, from what it sees at each stage. */
export const cameraPath = (poses: Record<StageName, CameraPose>): CameraFrame[] =>
  eachStage.map((name) => ({ at: stageAt[name], ...poses[name] }));

/** How much is left of the car around the chapter's parts: a ghost at X-ray, which is gone before Close-up. */
export const carLeft = (progress: number) =>
  (1 - segment(progress, stageAt.car, 55)) * (1 - segment(progress, 10, stageAt.xRay) * 0.82);
/** And of a part that hides others, such as a wheel. It stays see-through. */
export const coverLeft = (progress: number) => 1 - segment(progress, 10, 45) * 0.84;

interface TourState {
  progress: number;
  part: string;
  focusPart: boolean;
}
interface TourPart {
  name: string;
  label: string;
  description: string;
  number?: number;
}

let sequence = 0;

/** Shared controls; the caller still owns the retained state and 3D scene. */
export function assemblyTour(
  host: HTMLElement,
  {
    title,
    note,
    texts,
    parts,
    initialPart,
    state,
    signal,
    onChange,
    onRestart,
  }: {
    title: string;
    note: string;
    /** What each stage explains. */
    texts: Record<StageName, string>;
    parts: readonly TourPart[];
    initialPart: string;
    state: TourState;
    signal: AbortSignal;
    onChange: (animate: boolean) => void;
    onRestart?: () => void;
  },
) {
  host.classList.add('assembly-tour');
  const { heading: name, stage, controls, explanation } = panel(host, { title, note });
  const settings = figureSettings(name, signal);
  const stages = eachStage.map((id) => ({ value: stageAt[id], label: stageNames[id], text: texts[id] }));
  state.progress = Number.isFinite(state.progress) ? Math.max(0, Math.min(100, state.progress)) : 0;
  if (!parts.some((part) => part.name === state.part)) state.part = initialPart;
  const selectStage = (stop: (typeof stages)[number]) => {
    state.progress = stop.value;
    state.focusPart = false;
    onChange(true);
  };
  const progress = stageSlider(controls, {
    label: 'Explore the assembly',
    values: stages.map((stop) => stop.value),
    signal,
    onMove(value) {
      state.progress = value;
      state.focusPart = false;
      onChange(false);
    },
    onPick: (index) => selectStage(stages[index]),
  });
  // Both buttons name the stage they lead to, and the heading of this one stands between them.
  const navigation = document.createElement('div');
  navigation.className = 'assembly-navigation';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'assembly-back';
  const current = document.createElement('div');
  current.className = 'assembly-current';
  const heading = document.createElement('h5');
  const count = document.createElement('span');
  current.append(heading, count);
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'assembly-next';
  navigation.append(back, current, next);
  controls.append(navigation);
  const caption = document.createElement('div');
  caption.className = 'assembly-caption';
  explanation.before(caption);
  caption.append(explanation);
  const inspection = document.createElement('section');
  inspection.className = 'assembly-components';
  const inspectionHeading = document.createElement('h5');
  inspectionHeading.id = `assembly-parts-${++sequence}`;
  inspectionHeading.textContent = 'Inspect a component';
  inspection.setAttribute('aria-labelledby', inspectionHeading.id);
  const partRow = document.createElement('div');
  partRow.className = 'assembly-parts component-parts';
  partRow.setAttribute('role', 'group');
  partRow.setAttribute('aria-labelledby', inspectionHeading.id);
  const partButtons = parts.map((part) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = part.label;
    button.dataset.part = part.name;
    if (part.number !== undefined) {
      const number = document.createElement('span');
      number.className = 'component-part-number';
      number.setAttribute('aria-hidden', 'true');
      number.textContent = `${part.number} `;
      button.prepend(number);
    }
    button.addEventListener(
      'click',
      () => {
        state.part = part.name;
        state.progress = stages.at(-1)!.value;
        state.focusPart = true;
        onChange(true);
      },
      { signal },
    );
    partRow.append(button);
    return button;
  });
  inspection.append(inspectionHeading, partRow);
  caption.after(inspection);
  /** A stage lasts from its own stop until the next one is reached, so the last is only at the very end. */
  const reached = () => stages.filter((stop) => stop.value <= state.progress).length - 1;
  back.addEventListener(
    'click',
    () => {
      const stop = stages[reached() - 1];
      if (stop) selectStage(stop);
    },
    { signal },
  );
  next.addEventListener(
    'click',
    () => {
      const stop = stages[reached() + 1];
      if (stop) selectStage(stop);
      else {
        state.progress = stages[0].value;
        state.part = initialPart;
        state.focusPart = false;
        onRestart?.();
        onChange(true);
      }
    },
    { signal },
  );
  const refresh = () => {
    const index = reached();
    const [previous, stop, following] = [stages[index - 1], stages[index], stages[index + 1]];
    const selected = parts.find((part) => part.name === state.part)!;
    progress.set(state.progress, `${Math.floor(state.progress)}% · ${stop.label}`);
    // At the first stage the button leaves, but the focus of a keyboard stays in the row.
    if (!previous && document.activeElement === back) next.focus({ preventScroll: true });
    back.hidden = !previous;
    back.textContent = previous ? `← ${previous.label}` : '';
    back.setAttribute('aria-label', previous ? `Back to ${previous.label}` : 'Back');
    next.textContent = following ? `${following.label} →` : 'Start again ↺';
    next.setAttribute('aria-label', following ? `Next: ${following.label}` : 'Start again');
    heading.textContent = state.focusPart ? selected.label : stop.label;
    count.textContent = `${index + 1} of ${stages.length}`;
    // A part is no stage, and its longer name takes the room.
    count.hidden = state.focusPart;
    explanation.textContent = state.focusPart ? selected.description : stop.text;
    partButtons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(state.focusPart && parts[i].name === state.part));
    });
  };
  refresh();
  /** Shows on the slider how far the picture has come while it eases to the chosen place. */
  const { follow } = progress;
  return { stage, settings, explanation, inspection, refresh, follow };
}
