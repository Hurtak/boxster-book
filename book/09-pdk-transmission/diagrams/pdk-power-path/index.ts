import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { panel, slider } from '../../../../interactive/ui.ts';

const shifts = [
  { from: 1, to: 2, next: 3 },
  { from: 2, to: 3, next: 4 },
  { from: 3, to: 4, next: 5 },
  { from: 4, to: 3, next: 2 },
];
const phases = ['Ready', 'Transfer', 'New gear', 'Prepare next'];

// Discrete teaching states: no pressure, duration or torque calibration is implied.
export function shiftState(shiftIndex = 0, phase = 0) {
  const shift = shifts[shiftIndex];
  const outgoing = shift.from % 2 ? 1 : 2;
  const incoming = outgoing === 1 ? 2 : 1;
  const gears = { [outgoing]: phase === 3 ? shift.next : shift.from, [incoming]: shift.to };
  const clutches =
    phase === 1
      ? { [outgoing]: 'releasing', [incoming]: 'applying' }
      : {
          [outgoing]: phase === 0 ? 'closed' : 'open',
          [incoming]: phase === 0 ? 'open' : 'closed',
        };
  return {
    ...shift,
    outgoing,
    incoming,
    gears,
    clutches,
    driving: phase === 0 ? shift.from : phase === 1 ? 'transfer' : shift.to,
  };
}

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { shift: 0, phase: 0 });
  if (!Number.isInteger(state.shift) || !shifts[state.shift]) state.shift = 0;
  if (!Number.isInteger(state.phase) || state.phase < 0 || state.phase > 3) state.phase = 0;
  const { stage, controls, explanation } = panel(host, {
    title: 'A selected gear can turn behind an open clutch',
    description:
      'Choose a shift, then follow engine drive and the gear already selected on the other path. An open clutch disconnects the engine; it does not stop that input shaft.',
    note: 'Functional paths unfolded side by side; the input shafts are actually concentric. Wet multi-disc pack symbols show clamped contact, controlled slip or an open clearance, not disc count or measured geometry. Transfer uses regulated slip, never two rigidly locked ratios. Stages have no calibrated timing; the next gear is an illustrative prediction.',
  });
  stage.style.height = '640px';
  const wrapper = document.createElement('div');
  const label = document.createElement('label');
  const select = document.createElement('select');
  const selectId = `${host.closest<HTMLElement>('[data-diagram]')?.dataset.diagram ?? 'pdk-power-path'}-shift`;
  label.htmlFor = selectId;
  label.textContent = 'Gear change';
  select.id = selectId;
  select.style.cssText = 'display:block;min-height:44px;max-width:100%;margin:8px 0 16px;font:inherit;padding:6px;';
  shifts.forEach((shift, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${shift.from} → ${shift.to} ${shift.to > shift.from ? 'upshift' : 'downshift'}`;
    select.append(option);
  });
  select.value = String(state.shift);
  wrapper.append(label, select);
  controls.append(wrapper);

  const redraw = svgDiagram(
    stage,
    'Two PDK clutch paths with selected gears and clutch states',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const model = shiftState(state.shift, state.phase);
      const cx = width / 2;
      const narrow = width < 340;
      const ink = '#243c32';
      const drive = '#176b53';
      const passive = '#697c71';
      const amber = '#a56418';
      const transfer = state.phase === 1;
      svg.append('title').text(`PDK ${model.from} to ${model.to}: ${phases[state.phase]}`);
      svg
        .append('desc')
        .text(
          'Two unfolded wet multi-disc clutch and selected-gear paths share an output. Clear plate gaps mark an open clutch; clamped interleaved plates show closed drive; amber releasing and applying cues mark regulated frictional handover with slip. Green arrows show engine drive and grey upward arrows show a selected shaft turned from the output. The real input shafts are concentric.',
        );

      const text = (x: number, y: number, value: string | number, size = 19, colour: string = ink, weight?: string) => {
        const node = svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('text-anchor', 'middle')
          .attr('font-size', size)
          .attr('fill', colour)
          .text(value);
        if (weight) node.attr('font-weight', weight);
        return node;
      };
      const line = (x1: number, y1: number, x2: number, y2: number, colour: string, weight = 4) =>
        svg
          .append('line')
          .attr('x1', x1)
          .attr('y1', y1)
          .attr('x2', x2)
          .attr('y2', y2)
          .attr('stroke', colour)
          .attr('stroke-width', weight);
      const box = (x: number, y: number, w: number, h: number, fill: string, stroke: string, rx = 6) =>
        svg
          .append('rect')
          .attr('x', x)
          .attr('y', y)
          .attr('width', w)
          .attr('height', h)
          .attr('rx', rx)
          .attr('fill', fill)
          .attr('stroke', stroke)
          .attr('stroke-width', 2);
      const pill = (x: number, y: number, w: number, h: number, fill: string, stroke: string, rx = 12) =>
        svg
          .append('rect')
          .attr('x', x - w / 2)
          .attr('y', y - h / 2)
          .attr('width', w)
          .attr('height', h)
          .attr('rx', rx)
          .attr('fill', fill)
          .attr('stroke', stroke)
          .attr('stroke-width', 1.5);
      const arrow = (x: number, y: number, down: boolean, colour: string) =>
        svg
          .append('path')
          .attr(
            'd',
            down
              ? `M${x - 7},${y - 9} L${x},${y} L${x + 7},${y - 9}`
              : `M${x - 7},${y + 9} L${x},${y} L${x + 7},${y + 9}`,
          )
          .attr('fill', 'none')
          .attr('stroke', colour)
          .attr('stroke-width', 3);

      // Engine header
      box(cx - 66, 10, 132, 40, '#edf3ee', '#526c5d');
      text(cx, 37, 'Engine', 22, ink, '700');
      line(cx, 50, cx, 72, ink);
      line(width * 0.25, 72, width * 0.75, 72, ink);

      const pillMaxW = Math.min(148, width * 0.44);
      for (const clutch of [1, 2]) {
        const x = width * (clutch === 1 ? 0.25 : 0.75);
        const status = model.clutches[clutch];
        const active = status !== 'open';
        const isReleasing = status === 'releasing';
        const isApplying = status === 'applying';
        const colour = transfer ? amber : active ? drive : passive;
        const bathFill = transfer ? '#fdf3e4' : active ? '#e3f1ea' : '#f4f6f4';

        // Vertical engine feed into wet clutch pack
        line(x, 72, x, 136, ink);

        // Clutch title on solid rounded pill background (shaft line never slices behind text)
        pill(x, 104, Math.min(114, pillMaxW), 28, '#f8faf8', '#b8c7be', 14);
        text(x, 110, `Clutch K${clutch}`, narrow ? 16 : 18, ink, '700');

        // Compact multi-disc interleaved wet-pack symbol (y = 136..188)
        const packW = narrow ? 54 : 62;
        const packH = 44;
        const packTop = 136;
        svg
          .append('rect')
          .attr('x', x - packW / 2)
          .attr('y', packTop)
          .attr('width', packW)
          .attr('height', packH)
          .attr('rx', 6)
          .attr('fill', bathFill)
          .attr('stroke', ink)
          .attr('stroke-width', 2);
        // Edge-on plate stack: outer plates (basket, ink) alternate with inner
        // friction discs (hub, path colour). A closed or slipping clutch is
        // clamped, so neighbouring plates touch; an open clutch shows running
        // clearance between every plate.
        const pitch = active ? 3.2 : 6.5;
        const stackBottom = packTop + packH / 2 + 2 * pitch;
        let topDisc = stackBottom;
        for (let k = 0; k < 5; k++) {
          const plateY = stackBottom - k * pitch;
          if (k % 2 === 0) {
            line(x - packW / 2, plateY, x - 7, plateY, ink, 3);
            line(x + 7, plateY, x + packW / 2, plateY, ink, 3);
          } else {
            line(x - packW / 2 + 4, plateY, x + packW / 2 - 4, plateY, colour, 3.5);
            topDisc = plateY;
          }
        }
        line(x, topDisc, x, packTop + packH + 10, colour, active ? 5 : 3);
        // Subtle slip indicator waves & directional actuation cue during Transfer phase
        if (transfer) {
          const cueX = clutch === 1 ? x - packW / 2 - 14 : x + packW / 2 + 14;
          if (isReleasing) {
            line(cueX, packTop + 34, cueX, packTop + 10, amber, 2.5);
            arrow(cueX, packTop + 10, false, amber);
          } else if (isApplying) {
            line(cueX, packTop + 10, cueX, packTop + 34, amber, 2.5);
            arrow(cueX, packTop + 34, true, amber);
          }
          // Subtle opposing slip ticks inside wet bath
          svg
            .append('path')
            .attr('d', `M${x - 10},${packTop + 6} q4,-3 8,0 t8,0 M${x - 10},${packTop + 39} q4,3 8,0 t8,0`)
            .attr('fill', 'none')
            .attr('stroke', amber)
            .attr('stroke-width', 1.6)
            .attr('opacity', 0.85);
        }

        // Shaft line down to gear card
        line(x, packTop + packH + 10, x, 326, colour, active ? 6 : 3);

        // Status pill with directional cue in Transfer phase
        const statusLabel = isReleasing ? 'releasing ↑' : isApplying ? 'applying ↓' : status;
        const statusFill = transfer ? '#fdf3e4' : active ? '#e5f2ec' : '#f4f6f4';
        pill(x, 214, Math.min(126, pillMaxW), 28, statusFill, colour, 14);
        text(x, 220, statusLabel, narrow ? 15 : 17, colour, '700');

        // Combined Shaft pill (solid rounded rect cleanly masks vertical shaft line)
        pill(x, 274, pillMaxW, 50, '#ffffff', '#c5d1ca', 10);
        text(x, 268, `Shaft ${clutch}`, narrow ? 17 : 19, ink, '700');
        text(x, 290, clutch === 1 ? 'inner · odd + R' : 'hollow · even', narrow ? 13.5 : 15.5, '#465a50');

        // Gear card
        const cardW = Math.min(156, width * 0.45);
        box(x - cardW / 2, 326, cardW, 70, '#fff', colour);
        text(x, 354, `Gear ${model.gears[clutch]}`, narrow ? 20 : 22, ink, '700');
        text(
          x,
          381,
          transfer ? (isReleasing ? 'handing off' : 'taking load') : active ? 'engine drive' : 'output-driven',
          narrow ? 15 : 17,
          colour,
          '600',
        );

        // Path into common output
        line(x, 396, x, 444, colour, active ? 6 : 3);
        arrow(x, active ? 430 : 410, active, colour);
      }

      // Common output collector + solid rounded pill
      line(width * 0.25, 444, width * 0.75, 444, ink, 5);
      line(cx, 444, cx, 504, ink, 5);
      pill(cx, 474, Math.min(168, width * 0.62), 28, '#f8faf8', '#b8c7be', 14);
      text(cx, 480, 'Common output', narrow ? 17 : 19, ink, '700');

      box(cx - 102, 504, 204, 66, '#edf3ee', '#526c5d');
      text(cx, 530, 'Final drive', 21, ink, '700');
      text(cx, 556, 'then differential', 18, '#465a50');
      line(cx, 570, cx, 594, ink, 4);
      arrow(cx, 594, true, ink);
      text(cx, 624, 'Rear wheels', 20, ink, '700');

      const detail = [
        `Gear ${model.from} drives through K${model.outgoing}, which is closed. Gear ${model.to} is already selected on the other path, but K${model.incoming} is open. The common output turns the selected ${model.to} path back towards open K${model.incoming}; its shaft can run at a different speed from the engine. The grey upward arrow shows this mechanical connection, not a second engine-drive path.`,
        `Both gears stay selected. K${model.outgoing} releases as K${model.incoming} applies. Regulated clutch slip allows the engine speed to ${model.to > model.from ? 'fall for this upshift' : 'rise for this downshift'} towards the new ratio while drive is handed over. Amber indicates frictional handover, not fixed shares of torque or two rigidly locked clutches.`,
        `Gear ${model.to} now drives through closed K${model.incoming}. K${model.outgoing} is open; gear ${model.from} can remain selected briefly and be turned from the output without carrying engine drive. Its open clutch separates this input-shaft speed from the engine.`,
        `Gear ${model.to} continues to drive. Behind open K${model.outgoing}, the old gear is deselected and gear ${model.next} is synchronised and selected for a possible ${model.next > model.to ? 'upshift' : 'downshift'}. The displayed state is after that selection: the output can turn this shaft through gear ${model.next}. The controller can choose a different next gear when demand changes.`,
      ];
      explanation.textContent = detail[state.phase];
      Object.assign(host.dataset, {
        pdkShift: `${model.from}-${model.to}`,
        pdkPhase: String(state.phase),
        pdkK1: model.clutches[1],
        pdkK2: model.clutches[2],
        pdkOddGear: String(model.gears[1]),
        pdkEvenGear: String(model.gears[2]),
        pdkDriving: String(model.driving),
      });
    },
    signal,
  );
  const phase = slider(controls, {
    label: 'Shift stage',
    min: 0,
    max: 3,
    step: 1,
    value: state.phase,
    format: (value) => `${value + 1}/4 · ${phases[value]}`,
    signal,
    onChange: (value) => {
      state.phase = value;
      redraw();
    },
  });
  select.addEventListener(
    'change',
    () => {
      state.shift = Number(select.value);
      state.phase = 0;
      phase.set(0, false);
      redraw();
    },
    { signal },
  );
  return () => {};
}
