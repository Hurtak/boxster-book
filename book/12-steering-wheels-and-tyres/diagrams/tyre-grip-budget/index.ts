import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel, slider } from '../../../../interactive/ui.ts';

// A constant circular force envelope, not a tyre or whole-car simulation.
export function gripBudget(longitudinal: number, lateral: number, capacity: number) {
  if (![longitudinal, lateral, capacity].every(Number.isFinite) || longitudinal < 0 || lateral < 0 || capacity <= 0) {
    throw new RangeError('Force demands must be finite and non-negative; capacity must be positive');
  }
  const resultant = Math.hypot(longitudinal, lateral);
  return {
    resultant,
    remainingLateral: Math.sqrt(Math.max(0, capacity ** 2 - longitudinal ** 2)),
    within: resultant <= capacity + 1e-10,
  };
}

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { longitudinal: 60, lateral: 60, capacity: 100 });
  const bounded = (value: unknown, fallback: number, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  state.longitudinal = bounded(state.longitudinal, 60, 0, 120);
  state.lateral = bounded(state.lateral, 60, 0, 120);
  state.capacity = bounded(state.capacity, 100, 40, 100);
  const { stage, controls, explanation } = panel(host, {
    title: 'One tyre, a shared grip budget',
    description:
      'Change the force demands and the available capacity. The marker shows the requested combination, even outside the circle.',
    note: 'Illustrative force units at one tyre. Constant circular envelope, fixed wheel load and no transient response. These controls are not pedal travel, steering angle, slip or a Porsche calibration. A real tyre can have an asymmetric envelope; this diagram does not predict the forces actually delivered or a slide.',
  });
  stage.style.height = '416px';
  let longitudinal, lateral, capacity;
  const redraw = svgDiagram(
    stage,
    'Requested longitudinal and lateral tyre forces against a circular teaching envelope',
    (svg, { width }) => {
      const result = gripBudget(state.longitudinal, state.lateral, state.capacity);
      const ink = '#243a32',
        green = '#17654c',
        muted = '#64766d',
        demand = result.within ? green : '#885c2c';
      const cx = width / 2,
        cy = 204,
        scale = Math.min((width - 88) / 2, 118) / 120;
      const extent = 128 * scale;
      const x = cx + state.lateral * scale,
        y = cy - state.longitudinal * scale;
      const maxLatX = cx + result.remainingLateral * scale;
      const label = (
        lx: number,
        ly: number,
        text: string | number,
        colour: string = ink,
        size = 16,
        anchor = 'middle',
      ) =>
        svg
          .append('text')
          .attr('x', lx)
          .attr('y', ly)
          .attr('text-anchor', anchor)
          .attr('font-size', size)
          .attr('fill', colour)
          .text(text);
      svg.selectAll('*').remove();
      svg
        .append('desc')
        .text(
          `Demand: ${state.longitudinal} longitudinal and ${state.lateral} lateral units. Resultant ${result.resultant.toFixed(1)} against capacity ${state.capacity}. ${result.within ? 'Within' : 'Outside'} the illustrative envelope. The point is a request, not a simulated delivered force.`,
        );
      // Available capacity circle
      svg
        .append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', state.capacity * scale)
        .attr('fill', '#e0ebe4')
        .attr('stroke', green)
        .attr('stroke-width', 3);
      // Concentric reference rings (50 and 100 units)
      for (const ring of [50, 100]) {
        svg
          .append('circle')
          .attr('cx', cx)
          .attr('cy', cy)
          .attr('r', ring * scale)
          .attr('fill', 'none')
          .attr('stroke', '#8da096')
          .attr('stroke-width', 1)
          .attr('stroke-dasharray', '3 4');
      }
      // Axes
      for (const [x1, y1, x2, y2] of [
        [cx - extent, cy, cx + extent, cy],
        [cx, cy + extent, cx, cy - extent],
      ] as const) {
        svg
          .append('line')
          .attr('x1', x1)
          .attr('y1', y1)
          .attr('x2', x2)
          .attr('y2', y2)
          .attr('stroke', muted)
          .attr('stroke-width', 1.5);
      }
      // Scale ticks and numeric labels (50, 100) along left/bottom axes
      for (const tick of [50, 100]) {
        const tx = cx - tick * scale;
        const ty = cy + tick * scale;
        svg
          .append('line')
          .attr('x1', tx)
          .attr('y1', cy - 4)
          .attr('x2', tx)
          .attr('y2', cy + 4)
          .attr('stroke', muted)
          .attr('stroke-width', 1.5);
        label(tx, cy + 17, tick, muted, 12);
        svg
          .append('line')
          .attr('x1', cx - 4)
          .attr('y1', ty)
          .attr('x2', cx + 4)
          .attr('y2', ty)
          .attr('stroke', muted)
          .attr('stroke-width', 1.5);
        label(cx - 10, ty + 4, tick, muted, 12, 'end');
      }
      // Dashed horizontal guide from demand point to remaining lateral capacity on circle boundary
      if (result.remainingLateral > 0) {
        svg
          .append('line')
          .attr('x1', x)
          .attr('y1', y)
          .attr('x2', maxLatX)
          .attr('y2', y)
          .attr('stroke', green)
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '4 3');
        svg
          .append('circle')
          .attr('cx', maxLatX)
          .attr('cy', y)
          .attr('r', 4.5)
          .attr('fill', '#fff')
          .attr('stroke', green)
          .attr('stroke-width', 2);
        const maxLabelX = Math.min(width - 10, maxLatX + 8);
        const maxAnchor = maxLatX + 74 > width ? 'end' : 'start';
        const maxLabelY = y < cy - 22 ? y - 8 : y - 10;
        label(
          maxAnchor === 'end' ? Math.min(width - 10, maxLatX) : maxLabelX,
          maxLabelY,
          'max lateral',
          green,
          12,
          maxAnchor,
        );
      }
      // Component projections for (Fx, Fy)
      svg
        .append('path')
        .attr('d', `M${cx},${y}H${x}V${cy}`)
        .attr('fill', 'none')
        .attr('stroke', demand)
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5 4');
      // Resultant vector with directional arrowhead
      const dx = x - cx,
        dy = y - cy,
        len = Math.hypot(dx, dy);
      if (len > 12) {
        const ux = dx / len,
          uy = dy / len;
        const headLen = 11,
          headHalf = 5;
        const tipX = x - ux * 5,
          tipY = y - uy * 5;
        const baseX = tipX - ux * headLen,
          baseY = tipY - uy * headLen;
        svg
          .append('line')
          .attr('x1', cx)
          .attr('y1', cy)
          .attr('x2', baseX + ux * 2)
          .attr('y2', baseY + uy * 2)
          .attr('stroke', demand)
          .attr('stroke-width', 4);
        svg
          .append('polygon')
          .attr(
            'points',
            `${tipX},${tipY} ${baseX - uy * headHalf},${baseY + ux * headHalf} ${baseX + uy * headHalf},${baseY - ux * headHalf}`,
          )
          .attr('fill', demand);
      } else {
        svg
          .append('line')
          .attr('x1', cx)
          .attr('y1', cy)
          .attr('x2', x)
          .attr('y2', y)
          .attr('stroke', demand)
          .attr('stroke-width', 4);
      }
      svg.append('circle').attr('cx', x).attr('cy', y).attr('r', 5.5).attr('fill', demand);

      label(cx, 22, '↑ Longitudinal (braking / drive)', ink, width < 380 ? 15 : 16);
      label(cx, 45, `${state.longitudinal} units`, demand, 15);
      label(Math.min(width - 10, cx + extent + 4), cy + 19, 'Cornering →', ink, 14, 'end');
      label(cx, 366, `Cornering demand: ${state.lateral} units`, demand, 16);
      label(
        cx,
        394,
        `Capacity ${state.capacity} · Resultant ${result.resultant.toFixed(1)} (${result.within ? 'within' : 'outside'})`,
        demand,
        width < 380 ? 14 : 15,
      );
      explanation.textContent = `The requested resultant is ${result.resultant.toFixed(1)} units against ${state.capacity} available. With ${state.longitudinal} longitudinal units requested, the circle leaves at most ${result.remainingLateral.toFixed(1)} for cornering. ${result.within ? 'This combination fits the teaching envelope.' : 'The requested combination exceeds the envelope. The tyre cannot supply both requested forces within this model; the actual response is not simulated.'}`;
      Object.assign(host.dataset, {
        gripLongitudinal: state.longitudinal,
        gripLateral: state.lateral,
        gripCapacity: state.capacity,
        gripResultant: result.resultant,
        gripRemaining: result.remainingLateral,
        gripWithin: result.within,
      });
    },
    signal,
  );
  longitudinal = slider(controls, {
    label: 'Longitudinal force demand',
    min: 0,
    max: 120,
    value: state.longitudinal,
    signal,
    format: (value) => `${value} units`,
    onChange: (value) => {
      state.longitudinal = value;
      redraw();
    },
  });
  lateral = slider(controls, {
    label: 'Cornering force demand',
    min: 0,
    max: 120,
    value: state.lateral,
    signal,
    format: (value) => `${value} units`,
    onChange: (value) => {
      state.lateral = value;
      redraw();
    },
  });
  capacity = slider(controls, {
    label: 'Available grip capacity',
    min: 40,
    max: 100,
    value: state.capacity,
    signal,
    format: (value) => `${value} units`,
    onChange: (value) => {
      state.capacity = value;
      redraw();
    },
  });
  const preset = (fx: number, fy: number, limit: number) => {
    Object.assign(state, { longitudinal: fx, lateral: fy, capacity: limit });
    longitudinal.set(fx, false);
    lateral.set(fy, false);
    capacity.set(limit, false);
    redraw();
  };
  buttons(
    controls,
    [
      { label: 'Straight braking', action: () => preset(100, 0, 100) },
      { label: 'Shared demand', action: () => preset(60, 60, 100) },
      { label: 'Too much demand', action: () => preset(60, 90, 100) },
      { label: 'Reduced capacity', action: () => preset(60, 60, 70) },
    ],
    signal,
  );
  redraw();
}
