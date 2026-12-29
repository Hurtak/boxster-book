import type * as THREE from 'three';
import type { LookId } from './catalogue.ts';
import { chosenLook, onChoice } from './choice.ts';
import { prepareLooks, type Figure, type LookStage } from './stage.ts';

/** Samples of a picture that is made to be copied. */
const PORTRAIT = 12;

let prepareFigure = prepareLooks;

/** The figures on the page. In development, saving a look's source redraws them in place. */
const figures = new Set<() => void>();
if (import.meta.hot)
  import.meta.hot.accept('./stage.ts', (next) => {
    if (!next) return;
    ({ prepareLooks: prepareFigure } = next as unknown as typeof import('./stage.ts'));
    figures.forEach((renew) => renew());
  });

/** Keeps a figure in the look that is chosen for the page. Its model is prepared with the first one. */
export function dressing(
  figure: Figure,
  /** `plain` gives the parts their own opacity back, `redraw` asks for a new picture. */
  { plain, redraw }: { plain: () => void; redraw: () => void },
) {
  const closing = new AbortController();
  // What the model was prepared for; saving a look's source starts another one.
  let life = new AbortController();
  let preparing: Promise<LookStage> | undefined;
  let stage: LookStage | undefined;
  let worn = false;

  const prepare = () => {
    const { signal } = life;
    return (preparing ??= prepareFigure(figure, signal).then((made) => (stage = made)));
  };
  /** The same, prepared once more if a look's source is saved in the meantime. */
  const prepared = async (): Promise<LookStage> => {
    const { signal } = life;
    try {
      return await prepare();
    } catch (error) {
      if (signal.aborted && !closing.signal.aborted) return prepared();
      throw error;
    }
  };
  const takeOff = () => {
    if (!worn) return;
    worn = false;
    stage!.takeOff();
    plain();
    redraw();
  };
  /** Settles once the figure wears what is chosen by then. */
  const follow = async () => {
    const { signal } = life;
    if (!chosenLook()) return takeOff();
    try {
      const made = await prepare();
      // Another look, or none, may have been chosen in the meantime.
      const look = chosenLook();
      if (signal.aborted || !look) return;
      made.wear(look);
      worn = true;
      redraw();
    } catch (error) {
      if (!signal.aborted) console.error('The figure is drawn without a look:', error);
    }
  };
  const discard = () => {
    life.abort();
    takeOff();
    stage?.dispose();
    stage = preparing = undefined;
  };
  const renew = () => {
    discard();
    life = new AbortController();
    void follow();
  };
  figures.add(renew);
  onChoice(() => void follow(), closing.signal);

  return {
    /** What draws the figure at the moment; nothing while it wears no look. */
    get worn() {
      return worn ? stage : undefined;
    },
    ready: follow(),
    follow,
    /** Draws one finished picture for whoever copies it from the canvas, whatever is chosen. */
    async portrait(look: LookId | undefined, camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
      if (!look) {
        takeOff();
        figure.renderer.render(figure.scene, camera);
        return;
      }
      const made = await prepared();
      made.wear(look);
      worn = true;
      for (let i = 0; i < PORTRAIT; i++) made.draw(!i, camera, target);
    },
    dispose() {
      figures.delete(renew);
      closing.abort();
      discard();
    },
  };
}
