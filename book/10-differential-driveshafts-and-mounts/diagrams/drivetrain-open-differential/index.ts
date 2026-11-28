import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel, slider } from '../../../../interactive/ui.ts';
import { differentialSpeeds, openDifferentialTorque } from './model.ts';

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, {
    view: 'speed',
    carrierRpm: 300,
    differencePercent: 20,
    leftCapacityNm: 100,
    requestedNm: 800,
  });
  state.view ??= 'speed';
  state.carrierRpm ??= 300;
  state.differencePercent ??= 20;
  state.leftCapacityNm ??= 100;
  state.requestedNm ??= 800;
  const { stage, controls, explanation } = panel(host, {
    title: 'One differential, two different questions',
    description:
      'See how the carrier and bevel gears connect the outputs, then compare speed averaging with the torque ceiling.',
    note: 'Ideal symmetrical open differential. Functional section, not measured Porsche gear geometry. Speed is prescribed; torque is a separate steady-state limit. No losses, inertia, brake intervention or limited-slip friction. All values are illustrative.',
  });
  stage.style.height = '580px';
  let viewButtons: HTMLDivElement;
  const groups: Record<string, HTMLDivElement> = {};
  const redraw = svgDiagram(
    stage,
    'Open differential: carrier and cross-pin carry the spider pinions, which mesh with both output side gears',
    (svg, { width: stageWidth }) => {
      svg.selectAll('*').remove();
      // The 318-unit painted shaft span needs 12-unit side margins. Scale the whole
      // figure together on the shared SVG surface's 280-unit minimum-width stage.
      const w = Math.max(342, stageWidth);
      const height = (580 * stageWidth) / w;
      stage.style.height = `${height}px`;
      svg.attr('viewBox', `0 0 ${w} 580`).attr('height', height);
      const ink = '#243e35',
        green = '#176b53',
        orange = '#9a4e22',
        pale = '#eef3ee';
      const text = (x: number, y: number, value: string | number, size = 20, fill = ink, anchor = 'middle') =>
        svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('text-anchor', anchor)
          .attr('font-size', size)
          .attr('fill', fill)
          .text(value);
      const rect = (x: number, y: number, width: number, height: number, fill = pale) =>
        svg
          .append('rect')
          .attr('x', x)
          .attr('y', y)
          .attr('width', width)
          .attr('height', height)
          .attr('rx', 12)
          .attr('fill', fill)
          .attr('stroke', '#c9d5cc');
      const line = (d: string, color: string = ink, width = 2) =>
        svg
          .append('path')
          .attr('d', d)
          .attr('fill', 'none')
          .attr('stroke', color)
          .attr('stroke-width', width)
          .attr('stroke-linecap', 'round')
          .attr('stroke-linejoin', 'round');
      const rpm = (value: number) => String(Number(value.toFixed(1)));
      const signedRpm = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${rpm(Math.abs(value))}`;
      const center = w / 2;
      const diagramW = Math.min(w - 24, 480);
      const cardW = (diagramW - 14) / 2;
      const left = center - diagramW / 2;
      const cx = [left + cardW / 2, center + 7 + cardW / 2];
      const { leftRpm, rightRpm } = differentialSpeeds(state.carrierRpm, state.differencePercent);
      const { eachNm, totalNm, unusedNm } = openDifferentialTorque(state.requestedNm, state.leftCapacityNm);
      host.dataset.drivetrainView = state.view;
      host.dataset.drivetrainLeftRpm = String(leftRpm);
      host.dataset.drivetrainRightRpm = String(rightRpm);
      host.dataset.drivetrainCarrierRpm = String(state.carrierRpm);
      host.dataset.drivetrainEachNm = String(eachNm);
      host.dataset.drivetrainTotalNm = String(totalNm);

      text(center, 22, 'Ring gear drives the carrier', 19);
      text(
        center,
        50,
        state.view === 'speed' ? `Carrier: ${state.carrierRpm} rpm` : `Axle request: ${state.requestedNm} Nm`,
        23,
        green,
      );
      line(`M${center},58V78M${center - 5},73L${center},79L${center + 5},73`, green, 2.5);
      // Schematic toothed ring-gear flange bolted to the left side of the carrier;
      // split in section so the left output shaft passes through its centre.
      const carrierLeft = center - 122;
      const carrierW = 244;
      for (const [topY, botY] of [
        [81, 136],
        [206, 261],
      ] as const) {
        svg
          .append('rect')
          .attr('x', carrierLeft - 11)
          .attr('y', topY)
          .attr('width', 11)
          .attr('height', botY - topY)
          .attr('rx', 2)
          .attr('fill', '#c4d9cc')
          .attr('stroke', green)
          .attr('stroke-width', 2);
        for (let ty = topY + 6; ty <= botY - 6; ty += 11) {
          line(`M${carrierLeft - 16},${ty}H${carrierLeft - 11}`, green, 3);
        }
      }
      text(carrierLeft - 12, 74, 'Ring gear', 14, green, 'start');

      // Functional bevel-gear section: the carrier takes the cross-pin around
      // the output axis; the pinions can also turn about that cross-pin.
      rect(carrierLeft, 84, carrierW, 178, '#f6f8f5').attr('stroke', green).attr('stroke-width', 3);
      line(`M${center},87V259`, '#6c7b72', 5);
      for (const sign of [-1, 1]) {
        const sideX = center + sign * 84;
        line(`M${center + sign * 151},171H${sideX}`, green, 12);
        svg
          .append('polygon')
          .attr(
            'points',
            `${center + sign * 84},121 ${center + sign * 64},121 ${center + sign * 34},151 ${center + sign * 34},191 ${center + sign * 64},221 ${center + sign * 84},221`,
          )
          .attr('fill', '#dbeae1')
          .attr('stroke', green)
          .attr('stroke-width', 2.5)
          .attr('stroke-linejoin', 'round');
      }
      // Spider pinions: wide base near the outer carrier wall, narrow bevel nose inward.
      // Each pinion shares its 45-degree pitch face with both side gears.
      for (const top of [true, false]) {
        const outerY = top ? 115 : 227;
        const rimY = top ? 121 : 221;
        const innerY = top ? 151 : 191;
        svg
          .append('polygon')
          .attr(
            'points',
            `${center - 64},${outerY} ${center + 64},${outerY} ${center + 64},${rimY} ${center + 34},${innerY} ${center - 34},${innerY} ${center - 64},${rimY}`,
          )
          .attr('fill', '#f1dbc9')
          .attr('stroke', orange)
          .attr('stroke-width', 2.5)
          .attr('stroke-linejoin', 'round');
        // Interleaved teeth cross each shared face: side-gear teeth enter the
        // pinion and pinion teeth enter the side gear, so the mesh reads as one
        // continuous drive path rather than two separate parts.
        for (const sign of [-1, 1]) {
          const x0 = center + sign * 64;
          const x1 = center + sign * 34;
          const length = Math.hypot(x1 - x0, innerY - rimY);
          const ux = (x1 - x0) / length;
          const uy = (innerY - rimY) / length;
          const nx = -sign / Math.SQRT2;
          const ny = (top ? -1 : 1) / Math.SQRT2;
          const point = (along: number, depth: number) =>
            `${(x0 + ux * along + nx * depth).toFixed(1)},${(rimY + uy * along + ny * depth).toFixed(1)}`;
          const tooth = (t: number, into: 1 | -1, fill: string, stroke: string) => {
            const a = t * length - 3;
            const b = t * length + 3;
            const root = -1.4 * into;
            const tip = 4.5 * into;
            svg
              .append('path')
              .attr('data-differential-tooth', into > 0 ? 'side-gear' : 'pinion')
              .attr('d', `M${point(a, root)}L${point(a + 1.2, tip)}L${point(b - 1.2, tip)}L${point(b, root)}`)
              .attr('fill', fill)
              .attr('stroke', stroke)
              .attr('stroke-width', 1.4)
              .attr('stroke-linejoin', 'round');
          };
          for (const t of [0.2, 0.5, 0.8]) tooth(t, 1, '#dbeae1', green);
          for (const t of [0.35, 0.65]) tooth(t, -1, '#f1dbc9', orange);
        }
        // Curved spin arrows when output speeds differ from the carrier.
        if (state.view === 'speed' && state.differencePercent !== 0) {
          const arcY = top ? 132 : 210;
          if (top) {
            line(`M${center - 22},${arcY + 3}Q${center},${arcY - 7} ${center + 22},${arcY + 3}`, orange, 2);
            line(`M${center + 16},${arcY - 2}L${center + 23},${arcY + 3}L${center + 15},${arcY + 6}`, orange, 2);
          } else {
            line(`M${center + 22},${arcY - 3}Q${center},${arcY + 7} ${center - 22},${arcY - 3}`, orange, 2);
            line(`M${center - 16},${arcY + 2}L${center - 23},${arcY - 3}L${center - 15},${arcY - 6}`, orange, 2);
          }
        }
      }
      // Labels sit in the open spaces of the schematic, away from the meshes.
      svg
        .append('rect')
        .attr('x', center - 62)
        .attr('y', 89)
        .attr('width', 124)
        .attr('height', 21)
        .attr('fill', '#f6f8f5');
      text(center, 105, 'Spider pinions', 16, orange);
      svg
        .append('rect')
        .attr('x', center - 33)
        .attr('y', 159)
        .attr('width', 66)
        .attr('height', 24)
        .attr('rx', 4)
        .attr('fill', '#f6f8f5');
      text(center, 176, 'Cross-pin', 14, '#526159');
      svg
        .append('rect')
        .attr('x', center - 34)
        .attr('y', 250)
        .attr('width', 68)
        .attr('height', 22)
        .attr('rx', 4)
        .attr('fill', '#fff');
      text(center, 266, 'Carrier', 15, green);
      line(`M${center - 78},221L${center - 88},279M${center + 78},221L${center + 88},279`, green, 1.5);
      text(center - 88, 298, 'Left side gear', 16, green);
      text(center + 88, 298, 'Right side gear', 16, green);

      for (const [i, x] of cx.entries()) {
        const cardX = left + i * (cardW + 14);
        rect(cardX, 314, cardW, 118);
        text(x, 338, i ? 'Right output' : 'Left output', 18);
        if (state.view === 'speed') {
          const value = [leftRpm, rightRpm][i];
          const delta = value - state.carrierRpm;
          text(x, 375, `${rpm(value)} rpm`, 27, i ? orange : green);
          text(x, 407, `${signedRpm(delta)} vs carrier`, 16);
        } else {
          const capacity = i ? 600 : state.leftCapacityNm;
          const barX = cardX + 14;
          const barW = cardW - 28;
          const barY = 407;
          const barH = 13;
          text(x, 370, `${eachNm} Nm`, 26, green);
          text(x, 396, `Capacity: ${capacity} Nm`, 15);
          svg
            .append('rect')
            .attr('x', barX)
            .attr('y', barY)
            .attr('width', barW)
            .attr('height', barH)
            .attr('rx', 4)
            .attr('fill', '#fff')
            .attr('stroke', '#c9d5cc');
          if (capacity > 0) {
            svg
              .append('rect')
              .attr('x', barX)
              .attr('y', barY)
              .attr('width', (barW * capacity) / 600)
              .attr('height', barH)
              .attr('rx', 4)
              .attr('fill', '#d6e3db');
          }
          if (eachNm > 0) {
            svg
              .append('rect')
              .attr('x', barX)
              .attr('y', barY)
              .attr('width', (barW * eachNm) / 600)
              .attr('height', barH)
              .attr('rx', 4)
              .attr('fill', green);
          }
        }
      }
      if (state.view === 'speed') {
        text(
          center,
          461,
          state.differencePercent === 0
            ? 'Pinions do not spin on the cross-pin.'
            : 'Pinions also spin on the cross-pin.',
          18,
        );
        text(
          center,
          489,
          state.differencePercent === 0
            ? 'Both side gears turn with the carrier.'
            : 'One side gains what the other loses.',
          18,
        );
        text(center, 525, `${rpm(leftRpm)} + ${rpm(rightRpm)} = 2 × ${state.carrierRpm}`, 23, green);
        explanation.textContent = `The ring gear is attached to the carrier. The carrier carries the cross-pin and spider pinions around the output-shaft axis. The side gears are fixed to their respective output shafts; each pinion meshes with both side gears. ${state.differencePercent === 0 ? 'At equal output speeds, the pinions have no rotation relative to their cross-pin.' : 'The pinions also spin on the cross-pin, allowing equal and opposite speed offsets relative to the carrier.'} Carrier ${state.carrierRpm} rpm; left ${rpm(leftRpm)} rpm; right ${rpm(rightRpm)} rpm. Their average is always ${state.carrierRpm} rpm. These prescribed speeds do not predict slip or vehicle speed.`;
      } else {
        text(center, 461, 'Both outputs get equal torque.', 20);
        text(center, 494, `Total sustained: ${totalNm} Nm`, 23, green);
        text(center, 525, 'Each ≤ the lower tyre capacity', 20);
        explanation.textContent = `The freely turning spider pinions cannot sustain a torque difference between these equal-sized side gears in the ideal steady case. With ${state.requestedNm} Nm requested at the axle, the left tyre's ${state.leftCapacityNm} Nm limit and the right tyre's 600 Nm limit allow ${eachNm} Nm per output, ${totalNm} Nm total. The remaining ${unusedNm} Nm of the request cannot be sustained here. This is a steady, unbraked limit; no wheel speeds are predicted in this view.`;
      }
      text(center, 563, 'Cross-pin fixed to carrier; pinions free to spin.', 16);
      Object.entries(groups).forEach(([view, group]) => {
        group.hidden = view !== state.view;
      });
      viewButtons
        ?.querySelectorAll('button')
        .forEach((button, i) =>
          button.setAttribute('aria-pressed', String((i === 0 ? 'speed' : 'grip') === state.view)),
        );
    },
    signal,
  );
  viewButtons = buttons(
    controls,
    [
      {
        label: 'Speed averaging',
        action: () => {
          state.view = 'speed';
          redraw();
        },
      },
      {
        label: 'Unequal grip',
        action: () => {
          state.view = 'grip';
          redraw();
        },
      },
    ],
    signal,
  );
  for (const view of ['speed', 'grip']) {
    groups[view] = document.createElement('div');
    controls.append(groups[view]);
  }
  slider(groups.speed, {
    label: 'Carrier speed',
    min: 50,
    max: 600,
    step: 10,
    value: state.carrierRpm,
    format: (value) => `${value} rpm`,
    signal,
    onChange: (value) => {
      state.carrierRpm = value;
      redraw();
    },
  });
  slider(groups.speed, {
    label: 'Speed difference about the mean',
    min: 0,
    max: 100,
    step: 5,
    value: state.differencePercent,
    format: (value) => `±${value}%`,
    signal,
    onChange: (value) => {
      state.differencePercent = value;
      redraw();
    },
  });
  slider(groups.grip, {
    label: 'Left tyre torque capacity',
    min: 0,
    max: 600,
    step: 25,
    value: state.leftCapacityNm,
    format: (value) => `${value} Nm`,
    signal,
    onChange: (value) => {
      state.leftCapacityNm = value;
      redraw();
    },
  });
  slider(groups.grip, {
    label: 'Requested axle torque',
    min: 0,
    max: 1200,
    step: 50,
    value: state.requestedNm,
    format: (value) => `${value} Nm`,
    signal,
    onChange: (value) => {
      state.requestedNm = value;
      redraw();
    },
  });
  redraw();
  return () => {};
}
