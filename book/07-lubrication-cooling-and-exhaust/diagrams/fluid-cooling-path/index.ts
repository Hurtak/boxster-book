import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel } from '../../../../interactive/ui.ts';

const conditions = [
  {
    label: 'Warming up',
    radiator: false,
    fan: false,
    airflow: 'Airflow depends on conditions',
    text: 'The belt-driven pump circulates coolant through the engine and short bypass while the thermostat restricts the long radiator circuit. The orange return in this example has not passed through a radiator; it is not a cooled supply. Fans are not requested in this example.',
  },
  {
    label: 'Warm driving',
    radiator: true,
    fan: false,
    airflow: 'Road motion supplies airflow',
    text: 'As the thermostat opens progressively, more coolant can pass through the front radiators. Heat crosses from coolant to air, and the cooler return reaches the pump through the thermostat. This example uses road airflow without fan assistance; driving does not guarantee that fans remain off.',
  },
  {
    label: 'Warm in traffic',
    radiator: true,
    fan: true,
    airflow: 'Electric fans draw air through',
    text: 'The liquid circuit is the same as in the warm-driving example. Electric fans now assist airflow through the front radiator pair. The thermostat regulates coolant routing; the fans move air. Low road speed alone does not specify the actual thermostat position or fan demand.',
  },
];

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { condition: 0 });
  state.condition =
    Number.isInteger(state.condition) && state.condition >= 0 && state.condition < conditions.length
      ? state.condition
      : 0;
  const { stage, controls, explanation } = panel(host, {
    title: 'Where does the coolant go?',
    description: 'Select an example to compare liquid circulation with airflow through the radiators.',
    note: 'Functional schematic, not pipe geometry or a temperature simulation. Solid arrows show coolant; dashed green arrows show air. Grey routes are de-emphasised, not measured flow splits. The tank is a side connection, with its plumbing simplified. Heater and oil-cooler branches are omitted; thermostat opening is progressive.',
  });
  stage.style.height = '690px';
  stage.style.maxWidth = '430px';
  stage.style.marginInline = 'auto';
  let row: HTMLDivElement;
  const redraw = svgDiagram(
    stage,
    'Coolant loop and separate airflow through the front radiators',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const cx = width / 2;
      const left = 18;
      const right = width - 18;
      const boxW = Math.min(184, width - 92);
      const halfW = boxW / 2;
      const selected = conditions[state.condition];
      const warm = '#b35e37';
      const cool = '#26708a';
      const air = '#52715a';
      const activeFan = '#236148';
      const muted = '#9ea8a0';
      const returning = selected.radiator ? cool : warm;
      svg.append('title').text(`Coolant circuit: ${selected.label.toLowerCase()}`);
      svg
        .append('desc')
        .text(
          `${selected.text} The expansion tank accommodates changing coolant volume and provides the rear filling and level-checking point; it is not in series with the main loop. The two front radiators are grouped as one functional block.`,
        );
      const defs = svg.append('defs');
      for (const [name, colour] of [
        ['warm', warm],
        ['cool', cool],
        ['muted', muted],
      ] as const) {
        defs
          .append('marker')
          .attr('id', `fluid-cooling-${name}`)
          .attr('markerUnits', 'userSpaceOnUse')
          .attr('markerWidth', 12)
          .attr('markerHeight', 12)
          .attr('refX', 10)
          .attr('refY', 6)
          .attr('orient', 'auto')
          .append('path')
          .attr('d', 'M1 1.5L11 6L1 10.5Z')
          .attr('fill', colour);
      }
      defs
        .append('marker')
        .attr('id', 'fluid-cooling-air')
        .attr('markerUnits', 'userSpaceOnUse')
        .attr('markerWidth', 10)
        .attr('markerHeight', 10)
        .attr('refX', 8)
        .attr('refY', 5)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M1.5 1.5L8.5 5L1.5 8.5')
        .attr('fill', 'none')
        .attr('stroke', selected.fan ? activeFan : air)
        .attr('stroke-width', 2)
        .attr('stroke-linecap', 'round')
        .attr('stroke-linejoin', 'round');

      const line = (d: string, colour: string, marker: string | null = null, dashed = false, strokeWidth = 4) =>
        svg
          .append('path')
          .attr('d', d)
          .attr('fill', 'none')
          .attr('stroke', colour)
          .attr('stroke-width', strokeWidth)
          .attr('stroke-dasharray', dashed ? '6 5' : null)
          .attr('stroke-linejoin', 'round')
          .attr('marker-end', marker ? `url(#fluid-cooling-${marker})` : null);
      const text = (x: number, y: number, value: string | number, size = 18, weight = 400, fill = '#24342c') =>
        svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('font-size', size)
          .attr('font-weight', weight)
          .attr('text-anchor', 'middle')
          .attr('fill', fill)
          .text(value);
      const box = (x: number, y: number, w: number, h: number, fill: string, stroke: string) =>
        svg
          .append('rect')
          .attr('x', x)
          .attr('y', y)
          .attr('width', w)
          .attr('height', h)
          .attr('rx', 8)
          .attr('fill', fill)
          .attr('stroke', stroke)
          .attr('stroke-width', 2);

      svg.append('rect').attr('width', width).attr('height', 690).attr('fill', '#f7f7f2');
      text(cx, 22, 'FRONT OF CAR', 15, 600, '#46574c');

      // Long supply (left) and return (right) pipes; mid-segment arrows stay clear of corners.
      line(`M${cx - halfW} 538H${left}V290`, warm);
      line(`M${left} 422V396`, warm, 'warm');
      line(`M${left} 290V100H${cx - halfW}`, selected.radiator ? warm : muted, null, !selected.radiator);
      line(
        `M${left} 206V180`,
        selected.radiator ? warm : muted,
        selected.radiator ? 'warm' : 'muted',
        false,
        selected.radiator ? 4 : 3,
      );
      line(
        `M${cx + halfW} 100H${right}V350H${cx + halfW}`,
        selected.radiator ? cool : muted,
        selected.radiator ? 'cool' : null,
        !selected.radiator,
      );
      line(
        `M${right} 200V226`,
        selected.radiator ? cool : muted,
        selected.radiator ? 'cool' : 'muted',
        false,
        selected.radiator ? 4 : 3,
      );

      // Front radiator pair grouped into one functional block.
      box(cx - halfW, 66, boxW, 64, selected.radiator ? '#d5e8ef' : '#edf0e9', selected.radiator ? cool : muted);
      text(cx, 93, 'Front radiator', width < 310 ? 18 : 20, 600);
      text(cx, 118, 'pair', width < 310 ? 17 : 19);

      // Subtle schematic fan icons behind the radiator pair; visually highlighted in traffic.
      for (const offset of [-44, 44]) {
        const fx = cx + offset;
        const fy = 148;
        if (selected.fan) {
          svg.append('circle').attr('cx', fx).attr('cy', fy).attr('r', 16).attr('fill', '#d5ebdd');
          svg
            .append('path')
            .attr('d', `M${fx - 18} ${fy - 6}A19 19 0 0 1 ${fx - 10} ${fy - 16}`)
            .attr('fill', 'none')
            .attr('stroke', activeFan)
            .attr('stroke-width', 1.6);
          svg
            .append('path')
            .attr('d', `M${fx + 18} ${fy + 6}A19 19 0 0 1 ${fx + 10} ${fy + 16}`)
            .attr('fill', 'none')
            .attr('stroke', activeFan)
            .attr('stroke-width', 1.6);
        }
        svg
          .append('circle')
          .attr('cx', fx)
          .attr('cy', fy)
          .attr('r', 12)
          .attr('fill', selected.fan ? '#f2faf5' : '#eef1ea')
          .attr('stroke', selected.fan ? activeFan : muted)
          .attr('stroke-width', selected.fan ? 2 : 1.5);
        for (let b = 0; b < 4; b++) {
          const angle = (b * Math.PI) / 2 + 0.35;
          const x2 = fx + Math.cos(angle) * 9.5;
          const y2 = fy + Math.sin(angle) * 9.5;
          svg
            .append('line')
            .attr('x1', fx)
            .attr('y1', fy)
            .attr('x2', x2)
            .attr('y2', y2)
            .attr('stroke', selected.fan ? activeFan : muted)
            .attr('stroke-width', selected.fan ? 2.4 : 1.8)
            .attr('stroke-linecap', 'round');
        }
        svg
          .append('circle')
          .attr('cx', fx)
          .attr('cy', fy)
          .attr('r', 2.8)
          .attr('fill', selected.fan ? activeFan : muted);
      }

      // Open arrowheads and dashes distinguish air from the closed liquid circuit.
      const airColour = selected.fan ? activeFan : air;
      for (const offset of [-44, 0, 44]) {
        line(`M${cx + offset} 34V59`, airColour, 'air', true, selected.fan ? 2.8 : 2.3);
        line(`M${cx + offset} ${offset === 0 ? 138 : 165}V192`, airColour, 'air', true, selected.fan ? 2.8 : 2.3);
      }
      text(cx, 214, selected.airflow, width < 310 ? 15 : 17, 600, selected.fan ? activeFan : '#24342c');
      text(
        cx,
        236,
        selected.fan ? 'Fans: assisting in this example' : 'Fans: not requested in this example',
        width < 310 ? 14 : 15.5,
        400,
        selected.fan ? activeFan : '#46574c',
      );

      // Short bypass branch into the top of the thermostat.
      line(
        `M${left} 290H${cx}V318`,
        selected.radiator ? muted : warm,
        selected.radiator ? null : 'warm',
        selected.radiator,
      );
      if (!selected.radiator) line(`M${cx - 50} 290H${cx - 18}`, warm, 'warm');
      text(cx, 274, 'Short bypass', 17, 600, selected.radiator ? '#68776c' : '#24342c');

      // Thermostat box with schematic switching-valve symbol on the right side of the box.
      box(cx - halfW, 318, boxW, 64, selected.radiator ? '#d5e8ef' : '#f2ddb9', '#526455');
      const txOffset = -14;
      text(cx + txOffset, 344, 'Thermostat', width < 310 ? 18 : 19, 600);
      text(
        cx + txOffset,
        367,
        selected.radiator ? 'Radiator route open' : 'Radiator restricted',
        width < 310 ? 13.5 : 15,
      );
      // Compact schematic valve chamber showing bypass vs radiator gate position.
      const vx = cx + halfW - 22;
      const vy = 350;
      svg
        .append('circle')
        .attr('cx', vx)
        .attr('cy', vy)
        .attr('r', 13)
        .attr('fill', '#f7f7f2')
        .attr('stroke', '#526455')
        .attr('stroke-width', 1.8);
      // Valve ports: top (bypass), right (radiator), bottom (to pump).
      svg
        .append('line')
        .attr('x1', vx)
        .attr('y1', vy - 13)
        .attr('x2', vx)
        .attr('y2', vy - 8)
        .attr('stroke', selected.radiator ? muted : warm)
        .attr('stroke-width', 3);
      svg
        .append('line')
        .attr('x1', vx + 8)
        .attr('y1', vy)
        .attr('x2', vx + 13)
        .attr('y2', vy)
        .attr('stroke', selected.radiator ? cool : muted)
        .attr('stroke-width', 3);
      svg
        .append('line')
        .attr('x1', vx)
        .attr('y1', vy + 8)
        .attr('x2', vx)
        .attr('y2', vy + 13)
        .attr('stroke', returning)
        .attr('stroke-width', 3);
      // Pivoted schematic gate: closes radiator port when warming up, opens radiator port when warm.
      svg
        .append('line')
        .attr('x1', vx - 6)
        .attr('y1', vy + 4)
        .attr('x2', selected.radiator ? vx + 2 : vx + 7)
        .attr('y2', selected.radiator ? vy - 7 : vy - 1)
        .attr('stroke', '#24342c')
        .attr('stroke-width', 2.8)
        .attr('stroke-linecap', 'round');
      svg
        .append('circle')
        .attr('cx', vx - 6)
        .attr('cy', vy + 4)
        .attr('r', 2.5)
        .attr('fill', '#24342c');

      line(`M${cx} 382V416`, returning, selected.radiator ? 'cool' : 'warm');

      // Neutral, unarrowed tank connection: it is not a compulsory series route.
      const tankBranchX = Math.min(right - 12, cx + halfW + 22);
      line(`M${cx} 394H${tankBranchX}V629H${cx + halfW}`, '#7c897c', null, false, 2);
      svg.append('circle').attr('cx', cx).attr('cy', 394).attr('r', 3.5).attr('fill', '#7c897c');

      box(cx - halfW, 416, boxW, 56, '#e0ebdf', '#236148');
      text(cx, 440, 'Coolant pump', width < 310 ? 18 : 20, 600);
      text(cx, 463, 'Belt driven', 16);
      line(`M${cx} 472V506`, returning, selected.radiator ? 'cool' : 'warm');

      box(cx - halfW, 506, boxW, 62, '#e0ebdf', '#236148');
      text(cx, 531, 'Engine jackets', width < 310 ? 18 : 20, 600);
      text(cx, 556, 'Heat enters coolant', 16);
      // Mid-segment outlet arrow on the shared engine outlet stays clear of the corner.
      line(`M${cx - halfW - 6} 538H${Math.max(left + 12, cx - halfW - 30)}`, warm, 'warm');

      box(cx - halfW, 596, boxW, 64, '#eef1ea', '#7c897c');
      text(cx, 622, 'Expansion tank', width < 310 ? 18 : 20, 600);
      text(cx, 646, 'Expansion + fill / level', width < 310 ? 14.5 : 16);
      text(cx, 681, 'REAR / ENGINE AREA', 15, 600, '#46574c');

      explanation.textContent = selected.text;
      host.dataset.coolingCondition = String(state.condition);
      if (row)
        [...row.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === state.condition)));
    },
    signal,
  );
  row = buttons(
    controls,
    conditions.map(({ label }, i) => ({
      label,
      action: () => {
        state.condition = i;
        redraw();
      },
    })),
    signal,
  );
  redraw();
  return () => {};
}
