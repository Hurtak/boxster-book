import * as THREE from 'three';
import { isLook, looks, type LookId } from '../three/looks/catalogue.ts';
import * as models from './items.ts';
import { createStage, modes, type Cell, type Mode, type Pick } from './stage.ts';
import type { Camera, View } from './views.ts';

/*
  Live viewer for every procedural model. Saving a model's source brings a new
  catalogue, which is built on the same stage: the camera and selection stay
  where they are, and so does the model if its source has an error. Saving the
  viewer's own code runs this module again, and it reads the choices below back
  from the session.
*/
interface State {
  item: string;
  // A named view, or `free` for the camera saved below.
  view: string;
  camera?: Camera;
  mode: Mode;
  // Draws the model as the book's figures are drawn in this look; empty for the plain model.
  look: LookId | '';
  // Draws the look as on the book's dark pages.
  dark: boolean;
  solo: string;
  hidden: string[];
  photo: number;
  exploded: number;
  // Opacity of the surrounding car around a chapter assembly; 0 removes it.
  car: number;
  sheet: { cells?: Cell[]; columns?: number; aspect?: number; width?: number } | null;
  // Leaves the whole window to the picture.
  wide: boolean;
}
const defaults: State = {
  item: 'car',
  view: 'front',
  mode: 'shaded',
  look: '',
  dark: false,
  solo: '',
  hidden: [],
  photo: 0,
  exploded: 0,
  car: 0,
  sheet: null,
  wide: false,
};
const storageKey = 'model-workbench';
let { catalogue, construct } = models;
const items = () => catalogue.flatMap((section) => section.items);
const find = <T extends Element>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};
const host = find<HTMLElement>('#stage'),
  photoImage = find<HTMLImageElement>('#photo'),
  sheetCanvas = find<HTMLCanvasElement>('#sheet'),
  status = find<HTMLElement>('#status'),
  toolbar = find<HTMLElement>('#toolbar'),
  inspector = find<HTMLElement>('#inspector'),
  list = find<HTMLElement>('#catalogue');

// Everything that this module needs has loaded, so the one that it replaces may go.
import.meta.hot?.data.leave?.();

const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}') as Partial<State>;
const requested = new URLSearchParams(location.hash.slice(1));
const state: State = { ...defaults, ...saved };
if (requested.has('item') && requested.get('item') !== state.item)
  Object.assign(state, defaults, { item: requested.get('item') });
if (requested.has('view')) state.view = requested.get('view')!;
let item: models.Item;
const hasView = (choice: string | Camera, { views } = item) =>
  typeof choice !== 'string' || choice === 'free' || views.some(({ id }) => id === choice);
/** Replaces choices that have been taken out since, or that an address has wrong. */
function settleChoices() {
  item = items().find(({ id }) => id === state.item) ?? items()[0];
  state.item = item.id;
  if (!hasView(state.view)) state.view = item.views[0].id;
  if (!isLook(state.look)) state.look = '';
  if (state.sheet?.cells?.some(({ look, view }) => (look && !isLook(look)) || !hasView(view))) state.sheet = null;
}
settleChoices();
// Otherwise the first model would come in the look that the book opens with.
document.documentElement.dataset.figureLook = state.look;

const events = new AbortController();
const stage = createStage(host, photoImage, sheetCanvas);
stage.view.renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
  const logs = [gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment), gl.getProgramInfoLog(program)];
  report(logs.filter(Boolean).join('\n'), 'error');
  console.error(status.textContent);
};
let picked: Pick | null = null;
let built: (Awaited<ReturnType<typeof construct>> & { milliseconds: number }) | null = null;
let version = 0;
// Callers waiting for an edit carry over to the module that replaces this one.
let settle: (() => void)[] = import.meta.hot?.data.waiting ?? [];
let busy = true;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Record<string, unknown> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  Object.assign(result, properties);
  result.append(...children);
  return result;
}
const button = (text: string, onclick: () => void, pressed?: boolean) => {
  const result = element('button', { type: 'button', textContent: text, onclick });
  if (pressed !== undefined) result.setAttribute('aria-pressed', String(pressed));
  return result;
};
const report = (text: string, kind: 'ready' | 'building' | 'error' = 'ready') => {
  status.textContent = text;
  status.dataset.state = kind;
};
const number = (value: number, digits = 3) => value.toFixed(digits);

function save() {
  sessionStorage.setItem(storageKey, JSON.stringify(state));
  history.replaceState(null, '', `#item=${state.item}&view=${state.view}`);
}
const viewFor = (choice: string | Camera): View => {
  if (typeof choice !== 'string') return { id: 'custom', title: '', camera: choice };
  if (choice === 'free' && state.camera) return { id: 'free', title: 'Free', camera: state.camera };
  return item.views.find(({ id }) => id === choice) ?? item.views[0];
};

const ghosts = (assembly: THREE.Object3D) =>
  assembly.children.filter(({ name }) => item.assembly?.ghostParts?.includes(name));

function arrange() {
  if (!built) return;
  for (const part of built.assembly.children) {
    const offset = part.userData.explode as number[] | undefined;
    if (!offset) continue;
    part.userData.home ??= part.position.toArray();
    part.position
      .fromArray(part.userData.home as number[])
      .addScaledVector(new THREE.Vector3().fromArray(offset), state.exploded);
  }
  built.car?.children.forEach((group) => stage.view.fade(group, state.car));
  const solo = state.solo ? built.model.getObjectByName(state.solo) : undefined;
  const hidden = new Set(state.hidden);
  built.model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    let inside = !solo,
      shown = true;
    for (let at: THREE.Object3D | null = object; at; at = at.parent) {
      if (at === solo) inside = true;
      if (hidden.has(at.name)) shown = false;
    }
    object.visible = inside && shown;
  });
}

// What the contact sheet shows, and in how many columns.
let shown: { cells: Cell[]; columns: number; rows: number } | null = null;

async function draw() {
  arrange();
  document.body.classList.toggle('is-wide', state.wide);
  stage.setMode(state.look ? 'shaded' : state.mode);
  Object.assign(document.documentElement.dataset, { figureLook: state.look, theme: state.dark ? 'dark' : 'light' });
  const view = viewFor(state.view);
  stage.look(view);
  stage.showPhoto(view.camera?.photo?.file, state.photo);
  sheetCanvas.hidden = !state.sheet;
  if (!state.sheet) return;
  const { cells, ...layout } = state.sheet;
  const chosen: Cell[] = cells ?? item.views.map(({ id }) => ({ view: id }));
  const grid = await stage.drawSheet(
    chosen.map((cell) => ({ ...cell, view: viewFor(cell.view), look: cell.look ?? state.look })),
    { columns: cells ? 2 : 4, blend: state.photo, ...layout },
  );
  shown = { cells: chosen, ...grid };
  Object.assign(sheetCanvas.style, { height: 'auto', width: '100%' });
}

async function build() {
  const turn = ++version;
  busy = true;
  picked = null;
  report(`Building ${item.title}…`, 'building');
  // Let the browser paint the message before the generator blocks it. A hidden
  // tab has no animation frames, so do not wait for one.
  await new Promise((resolve) => setTimeout(resolve, 30));
  if (turn !== version) return;
  try {
    const start = performance.now();
    const made = await construct(item, state.car > 0, events.signal);
    if (turn !== version || events.signal.aborted) return;
    built = { ...made, milliseconds: performance.now() - start };
    const { model, assembly, car } = made;
    stage.setModel(
      model,
      item.car ? { car: model, assembly: new THREE.Group() } : { car, assembly, ghosts: ghosts(assembly) },
    );
    await draw();
    const { vertices, triangles, meshes, materials, size } = stage.statistics();
    report(
      `${item.title}: ${vertices.toLocaleString('en')} vertices, ${triangles.toLocaleString('en')} triangles, ` +
        `${meshes} meshes, ${materials} materials · ${size.map((v) => number(v)).join(' × ')} m · ` +
        `built in ${Math.round(built.milliseconds)} ms at ${new Date().toLocaleTimeString()}`,
    );
  } catch (error) {
    if (events.signal.aborted) return;
    // The previous model stays on the stage, so a broken edit is easy to compare.
    report(error instanceof Error ? (error.stack ?? error.message) : String(error), 'error');
    console.error(error);
  }
  if (turn !== version) return;
  busy = false;
  panels();
  settle.forEach((resolve) => resolve());
  settle = [];
}

async function set(change: Partial<State>) {
  const next = change.item && change.item !== state.item ? items().find(({ id }) => id === change.item) : undefined;
  if (change.item && change.item !== state.item && !next) throw new Error(`Unknown model "${change.item}"`);
  // Refused before it is stored: the session would bring a wrong view back after every reload.
  for (const { view } of [change, ...(change.sheet?.cells ?? [])])
    if (typeof view === 'string' && !hasView(view, next ?? item))
      throw new Error(`Unknown view "${view}" for ${(next ?? item).id}`);
  const reinstall = change.car !== undefined && change.car > 0 !== state.car > 0;
  if (next) {
    item = next;
    const { mode, look, dark, wide } = state;
    Object.assign(state, defaults, { mode, look, dark, wide, view: next.views[0].id });
  }
  // The other displays are drawn without a look.
  if (change.mode) state.look = '';
  Object.assign(state, change);
  save();
  if (next || reinstall) await build();
  else {
    await draw();
    panels();
  }
}

function toolbarPanel() {
  const views = item.views.map((view) =>
    button(
      view.camera?.photo ? `◎ ${view.title}` : view.title,
      () => void set({ view: view.id, sheet: null, photo: view.camera?.photo ? state.photo || 0.5 : state.photo }),
      view.id === state.view && !state.sheet,
    ),
  );
  const displays = Object.entries(modes).map(([id, title]) =>
    button(title, () => void set({ mode: id as Mode }), id === state.mode && !state.look),
  );
  const drawnIn = looks.map(({ id, name }) =>
    button(name, () => void set({ look: state.look === id ? '' : id }), id === state.look),
  );
  const sheet = (title: string, layout: NonNullable<State['sheet']>) => {
    const open = JSON.stringify(state.sheet) === JSON.stringify(layout);
    return button(title, () => void set({ sheet: open ? null : layout }), open);
  };
  toolbar.replaceChildren(
    element('div', { className: 'set' }, views),
    element('div', { className: 'set' }, displays),
    element('div', { className: 'set' }, drawnIn),
    element('div', { className: 'set' }, [
      sheet('All views', {}),
      sheet('All looks', allLooks()),
      button('Dark page', () => void set({ dark: !state.dark }), state.dark),
      button('Picture only', () => void set({ wide: !state.wide }), state.wide),
    ]),
  );
}
// The view on show in every look, in the shape of the book's figures.
const allLooks = (): NonNullable<State['sheet']> => ({
  cells: looks.map(({ id, name }) => ({ view: state.view, look: id, title: name })),
  columns: 2,
  aspect: 1.82,
});
const range = (text: string, value: number, input: (value: number) => void) => {
  const slider = element('input', { type: 'range', min: '0', max: '1', step: '0.01' });
  slider.value = String(value);
  slider.oninput = () => input(slider.valueAsNumber);
  return element('label', {}, [text, slider]);
};

let filter = '';
function partsPanel() {
  const names = new Map<string, number>();
  built?.model.traverse((object) => {
    if (object.name && object !== built?.model) names.set(object.name, (names.get(object.name) ?? 0) + 1);
  });
  const rows = element('ul', { className: 'parts' });
  const fill = () =>
    rows.replaceChildren(
      ...[...names.keys()]
        .filter((name) => name.toLowerCase().includes(filter.toLowerCase()))
        .map((name) => {
          const solo = button(name, () => void set({ solo: state.solo === name ? '' : name }), state.solo === name);
          solo.onpointerenter = () => stage.outline(built?.model.getObjectByName(name) ?? null);
          solo.onpointerleave = () => stage.outline(null);
          const off = state.hidden.includes(name);
          const hide = button(
            off ? 'show' : 'hide',
            () => void set({ hidden: off ? state.hidden.filter((other) => other !== name) : [...state.hidden, name] }),
          );
          return element('li', {}, [solo, hide]);
        }),
    );
  const search = element('input', { type: 'search', placeholder: 'Filter parts', value: filter });
  search.oninput = () => {
    filter = search.value;
    fill();
  };
  fill();
  return [element('h2', { textContent: 'Parts' }), search, rows];
}

function inspectorPanel() {
  const content: (Node | string)[] = [];
  const photograph = viewFor(state.view).camera?.photo;
  if (photograph)
    content.push(
      element('h2', { textContent: 'Photograph' }),
      range('Model to photograph', state.photo, (photo) => {
        state.photo = photo;
        save();
        void draw();
      }),
      element('p', {}, [
        'Local copy from ',
        element('a', { href: photograph.source, textContent: 'the listing' }),
        '.',
      ]),
    );
  if (item.assembly)
    content.push(
      element('h2', { textContent: 'Assembly' }),
      range('Separation', state.exploded, (exploded) => {
        state.exploded = exploded;
        save();
        arrange();
        stage.view.render();
      }),
      range('Surrounding car', state.car, (car) => {
        const reinstall = car > 0 !== state.car > 0;
        if (reinstall) void set({ car });
        else {
          state.car = car;
          save();
          arrange();
          stage.view.render();
        }
      }),
    );
  if (picked)
    content.push(
      element('h2', { textContent: 'Picked' }),
      element(
        'dl',
        {},
        [
          ['Part', picked.path.join(' / ')],
          ['Material', `${picked.material} ${picked.colour}`],
          ['Point', picked.point.map((v) => number(v)).join(', ')],
          ['Normal', picked.normal.map((v) => number(v, 2)).join(', ')],
        ].flatMap(([term, detail]) => [element('dt', { textContent: term }), element('dd', { textContent: detail })]),
      ),
    );
  content.push(...partsPanel());
  inspector.replaceChildren(...content);
}
function panels() {
  for (const node of list.querySelectorAll<HTMLElement>('button'))
    node.setAttribute('aria-current', String(node.dataset.item === item.id));
  toolbarPanel();
  inspectorPanel();
}

const cataloguePanel = () =>
  list.replaceChildren(
    ...catalogue.flatMap((section) => [
      element('h2', { textContent: section.title }),
      ...section.items.map((entry) => {
        const choice = button(entry.title, () => void set({ item: entry.id }));
        choice.dataset.item = entry.id;
        return choice;
      }),
    ]),
  );

// Dragging leaves the named view; a plain click identifies what is there.
const { controls, renderer } = stage.view;
controls.addEventListener('start', () => {
  stage.release();
  stage.showPhoto(undefined, 0);
});
controls.addEventListener('end', () => {
  const pose = stage.pose();
  const moved = viewFor(state.view).camera?.position.some((value, i) => Math.abs(value - pose.position[i]) > 1e-4);
  if (moved === false) return void draw();
  Object.assign(state, { view: 'free', camera: pose });
  save();
  toolbarPanel();
});
let pressedAt: [number, number] | null = null;
renderer.domElement.addEventListener('pointerdown', ({ clientX, clientY }) => (pressedAt = [clientX, clientY]), {
  signal: events.signal,
});
renderer.domElement.addEventListener(
  'pointerup',
  ({ clientX, clientY }) => {
    if (!pressedAt || Math.hypot(clientX - pressedAt[0], clientY - pressedAt[1]) > 3) return;
    const hit = stage.pick(clientX, clientY);
    picked = hit;
    stage.outline(hit?.object ?? null);
    inspectorPanel();
  },
  { signal: events.signal },
);
// A click opens what the cell shows.
sheetCanvas.addEventListener(
  'click',
  ({ offsetX, offsetY }) => {
    const { cells = [], columns = 1, rows = 1 } = shown ?? {};
    const { clientWidth, clientHeight } = sheetCanvas;
    const place = Math.floor((offsetY / clientHeight) * rows) * columns + Math.floor((offsetX / clientWidth) * columns);
    const { look = state.look, view } = cells[place] ?? {};
    void set({ sheet: null, look, view: typeof view === 'string' ? view : state.view });
  },
  { signal: events.signal },
);

const workbench = {
  state,
  get items() {
    return items().map(({ id }) => id);
  },
  views: () => item.views.map(({ id }) => id),
  set,
  stage,
  // Saves a contact sheet as .cache/workbench/<name>.png and returns its path.
  async capture(name: string, sheet: NonNullable<State['sheet']> = {}) {
    await workbench.ready();
    await set({ sheet: { width: 1800, ...sheet } });
    const image = await new Promise<Blob | null>((resolve) => sheetCanvas.toBlob(resolve));
    const response = await fetch(`/workbench/captures/${name}.png`, { method: 'POST', body: image });
    if (!response.ok) throw new Error(`Cannot save the capture: ${response.status}`);
    return response.text();
  },
  // Resolves once the current build, including one started by an edit, is shown in the chosen look.
  async ready() {
    if (busy) await new Promise<void>((resolve) => settle.push(resolve));
    await stage.view.look?.follow();
  },
};
declare global {
  interface Window {
    workbench: typeof workbench;
  }
}
window.workbench = workbench;
save();
cataloguePanel();
panels();
void build();

if (import.meta.hot) {
  import.meta.hot.accept('./items.ts', (next) => {
    // Without a catalogue there is an error in a source.
    if (!next || events.signal.aborted) return;
    ({ catalogue, construct } = next as unknown as typeof models);
    settleChoices();
    save();
    cataloguePanel();
    void build();
  });
  import.meta.hot.accept();
  import.meta.hot.dispose((data) => {
    data.waiting = settle;
    data.leave = () => {
      events.abort();
      stage.dispose();
    };
  });
  // The server cannot read a source.
  import.meta.hot.on('vite:error', ({ err }) => report([err.message, err.frame].filter(Boolean).join('\n'), 'error'));
  import.meta.hot.on('vite:afterUpdate', async ({ updates }) => {
    // An edited look has redrawn the figure by now, but not a contact sheet.
    if (state.sheet && !busy) void draw();
    // An error in a source that could be read is only written to the console, but asking for the module again repeats it.
    for (const { type, acceptedPath, timestamp } of updates) {
      if (type !== 'js-update') continue;
      try {
        await import(/* @vite-ignore */ `${acceptedPath}?t=${timestamp}`);
      } catch (error) {
        if (error instanceof Error && !error.message.includes('fetch')) report(error.stack ?? error.message, 'error');
      }
    }
  });
}
