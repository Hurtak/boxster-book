import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { panel } from '../../../../interactive/ui.ts';

interface Situation {
  name: string;
  observed: string[];
  decision: string[];
  manual: string[];
  pdk: string[];
  text: string;
  systems: string;
  pdkObserved?: string[];
  pdkDecision?: string[];
  transmission?: Record<string, string>;
}
const situations: Record<string, Situation> = {
  acceleration: {
    name: 'Accelerating',
    observed: ['Pedal-position signal', 'Engine speed + load inputs'],
    decision: ['DME engine controller', 'Sets torque within limits'],
    manual: ['Throttle, injectors, ignition', 'change combustion torque'],
    pdk: ['Throttle, injectors, ignition', 'change combustion torque'],
    text: 'Pedal position expresses the driver’s demand; DME combines it with engine inputs and operating limits to control engine torque. DME controls the engine actuators; the transmission carries the resulting torque.',
    transmission: {
      manual: 'In the manual car, the driver chooses the gear and controls clutch engagement to carry drive.',
      pdk: 'With optional PDK, transmission control manages its clutches and selected gear to carry drive.',
    },
    systems: 'dme',
  },
  shift: {
    name: 'Changing gear',
    observed: ['Driver’s next-gear intent', 'Road + engine speed cues'],
    pdkObserved: ['Driver request or auto logic', 'Speed + current gear state'],
    decision: ['Driver', 'Chooses clutch + lever motion'],
    pdkDecision: ['PDK control ↔ DME', 'Coordinates clutch handover'],
    manual: ['Clutch releases / re-engages', 'Selector engages new ratio'],
    pdk: ['Clutches + gear selectors', 'transfer drive to new ratio', 'Engine torque is coordinated'],
    text: 'With the manual gearbox the driver disengages the clutch, selects the ratio and re-engages drive. PDK controls clutch and gear actions and coordinates engine torque with DME. Torque treatment varies with shift and mode; no universal torque cut or measured overlap is implied.',
    systems: 'driver',
  },
  grip: {
    name: 'Grip correction',
    observed: ['Wheel speeds + steering angle', 'Yaw rate + acceleration'],
    decision: ['PSM compares intended', 'and actual vehicle motion'],
    manual: ['Hydraulics → wheel calipers', 'brake selected wheels', 'DME can reduce engine torque'],
    pdk: ['Hydraulics → wheel calipers', 'brake selected wheels', 'DME can reduce engine torque'],
    text: 'This selected example assumes PSM identifies a need for correction. It can target individual wheel brakes and request engine-torque reduction from DME as required. The arrows show functional roles, not a guaranteed pair of interventions. Tyre grip still limits the result; selecting PDK does not predict a gearshift.',
    systems: 'psm,dme',
  },
  braking: {
    name: 'Urgent braking',
    observed: ['Sudden accelerator release', 'Brake input + wheel speeds'],
    decision: ['PSM braking functions', 'Each has its own conditions'],
    manual: ['Prefill: pads ready at discs', 'Assist: boosts brake pressure', 'ABS: modulates wheel pressure'],
    pdk: ['Prefill: pads ready at discs', 'Assist: boosts brake pressure', 'ABS: modulates wheel pressure'],
    text: 'This normal-mode example assumes PSM is on and combines rapid accelerator release with urgent braking. Prefill brings pads into light contact with the discs. Hydraulic brake assist adds pressure when emergency pedal actuation is detected; ABS regulates pressure when a wheel tends to lock. PSM OFF deactivates the additional braking functions; SPORT with Sport Chrono Package Plus also disables hydraulic brake assist. ABS and ordinary vacuum assistance remain separate. No stopping distance is calculated.',
    systems: 'psm',
  },
  impact: {
    name: 'Impact assessment',
    observed: ['Crash-sensing inputs', 'Impact direction + severity'],
    decision: ['Restraint controller', 'Assesses event and criteria'],
    manual: ['If triggered: pretensioners', 'remove belt slack; inflators', 'fill the selected airbags'],
    pdk: ['If triggered: pretensioners', 'remove belt slack; inflators', 'fill the selected airbags'],
    text: 'Crash restraint uses its own sensing and assessment. Pretensioners and airbag inflators act only when the relevant criteria are met. Front, seat-thorax and door-head bags have different roles; six installed bags does not mean all deploy together. The fixed structure below needs no deployment. No crash outcome is simulated.',
    systems: 'restraint',
  },
};

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { scenario: 'acceleration', transmission: 'manual' });
  if (!situations[state.scenario]) state.scenario = 'acceleration';
  if (!['manual', 'pdk'].includes(state.transmission)) state.transmission = 'manual';
  const { stage, controls, explanation } = panel(host, {
    title: 'Follow the input, decision and physical action',
    description: 'Choose a situation, then compare standard manual control with optional PDK.',
    note: 'Driving examples assume normal modes and PSM on. Arrows show functional roles, not timing or intervention calibration. PASM, Sport Chrono and PSM OFF conditions are explained in the text.',
  });
  stage.style.height = '700px';
  const redraw = svgDiagram(
    stage,
    'Inputs, decisions and physical actions for the chosen situation, with permanent passive structure shown separately',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const item = situations[state.scenario];
      const isPdk = state.transmission === 'pdk';
      const rows = [
        {
          title: '1  INPUTS / OBSERVATION',
          lines: (isPdk && item.pdkObserved) || item.observed,
          colour: '#e8eef4',
        },
        {
          title: '2  DECIDE / REQUEST',
          lines: (isPdk && item.pdkDecision) || item.decision,
          colour: '#e3ede4',
        },
        { title: '3  PHYSICAL ACTION', lines: isPdk ? item.pdk : item.manual, colour: '#f1e8dc' },
      ];
      const boxWidth = Math.min(width - 16, 420);
      const x = Math.round((width - boxWidth) / 2);
      const cx = width / 2;
      const label = (
        value: string | number,
        tx: number,
        ty: number,
        size: number,
        weight = 'normal',
        anchor = 'start',
        fill = '#173f32',
      ) =>
        svg
          .append('text')
          .attr('x', tx)
          .attr('y', ty)
          .attr('font-size', size)
          .attr('font-weight', weight)
          .attr('text-anchor', anchor)
          .attr('fill', fill)
          .text(value);
      const wrap = (lines: string[], size = 19, maxW = boxWidth - 28) => {
        const measure = label('', 0, 0, size).attr('visibility', 'hidden');
        const wrapped = [];
        for (const line of lines) {
          let current = '';
          for (const word of line.split(' ')) {
            const next = current ? `${current} ${word}` : word;
            measure.text(next);
            if (current && measure.node()!.getComputedTextLength() > maxW) {
              wrapped.push(current);
              current = word;
            } else current = next;
          }
          wrapped.push(current);
        }
        measure.remove();
        return wrapped;
      };
      const arrowDown = (ax: number, top: number) =>
        svg
          .append('path')
          .attr('d', `M${ax} ${top + 6}v20m-6-6 6 6 6-6`)
          .attr('stroke', '#6a8b78')
          .attr('stroke-width', 2.5)
          .attr('fill', 'none');
      const arrowFork = (top: number, halfSpan: number) => {
        const mid = top + 14;
        svg
          .append('path')
          .attr(
            'd',
            `M${cx} ${top + 5}V${mid}M${cx - halfSpan} ${mid}H${cx + halfSpan}M${cx - halfSpan} ${mid}v14m-5-5 5 5 5-5M${cx + halfSpan} ${mid}v14m-5-5 5 5 5-5`,
          )
          .attr('stroke', '#6a8b78')
          .attr('stroke-width', 2.5)
          .attr('stroke-linejoin', 'round')
          .attr('fill', 'none');
      };
      svg.append('title').text(`${item.name} · ${isPdk ? 'optional PDK' : 'standard manual'}`);
      svg
        .append('desc')
        .text(
          `${item.text} Permanent passive structure: passenger cell, reinforced windscreen frame and fixed rear rollover bars.`,
        );
      label(item.name, cx, 30, 23, 'bold', 'middle');
      label(
        isPdk ? 'Optional seven-speed PDK' : 'Standard six-speed manual',
        cx,
        58,
        17,
        'normal',
        'middle',
        '#4b6659',
      );
      let y = 78;
      const isPdkShift = state.scenario === 'shift' && isPdk;
      const isGrip = state.scenario === 'grip';
      const branchHalf = Math.round(boxWidth * 0.25);

      rows.forEach((row, i) => {
        if (isPdkShift && i === 1) {
          // Visual cooperative link between PDK control and DME on PDK shifts.
          const subLines = wrap(['Coordinates clutch handover'], 18);
          const chipW = Math.min(136, Math.floor((boxWidth - 72) / 2));
          const cardHeight = 98 + subLines.length * 24;
          svg
            .append('rect')
            .attr('x', x)
            .attr('y', y)
            .attr('width', boxWidth)
            .attr('height', cardHeight)
            .attr('rx', 10)
            .attr('fill', row.colour)
            .attr('stroke', '#a8baad');
          label(row.title, x + 14, y + 25, 16, 'bold');
          const chipY = y + 40;
          const leftChipX = cx - 22 - chipW;
          const rightChipX = cx + 22;
          for (const [cx0, text] of [
            [leftChipX, 'PDK control'],
            [rightChipX, 'DME'],
          ] as const) {
            svg
              .append('rect')
              .attr('x', cx0)
              .attr('y', chipY)
              .attr('width', chipW)
              .attr('height', 32)
              .attr('rx', 6)
              .attr('fill', '#ffffff')
              .attr('stroke', '#6a8b78')
              .attr('stroke-width', 1.5);
            label(text, cx0 + chipW / 2, chipY + 21, 16, 'bold', 'middle');
          }
          svg
            .append('path')
            .attr(
              'd',
              `M${leftChipX + chipW + 4} ${chipY + 16}H${rightChipX - 4}m-5-4 5 4-5 4M${leftChipX + chipW + 9} ${chipY + 12}l-5 4 5 4`,
            )
            .attr('stroke', '#1e6250')
            .attr('stroke-width', 2)
            .attr('fill', 'none');
          subLines.forEach((line, j) => label(line, cx, y + 96 + j * 24, 18, 'normal', 'middle'));
          y += cardHeight;
          arrowFork(y, branchHalf);
          y += 35;
          return;
        }
        if (isGrip && i === 2) {
          // Visual dual-branch action card: wheel calipers + DME torque reduction.
          const pad = 12;
          const gap = 10;
          const subW = Math.floor((boxWidth - pad * 2 - gap) / 2);
          const leftLines = wrap(['Brake selected wheels'], 16, subW - 16);
          const rightLines = wrap(['Can reduce engine torque'], 16, subW - 16);
          const subH = 42 + Math.max(leftLines.length, rightLines.length) * 21;
          const cardHeight = 44 + subH + 12;
          svg
            .append('rect')
            .attr('x', x)
            .attr('y', y)
            .attr('width', boxWidth)
            .attr('height', cardHeight)
            .attr('rx', 10)
            .attr('fill', row.colour)
            .attr('stroke', '#a8baad');
          label(row.title, x + 14, y + 25, 16, 'bold');
          const boxes = [
            { bx: x + pad, heading: 'Calipers', lines: leftLines },
            { bx: x + pad + subW + gap, heading: 'DME', lines: rightLines },
          ];
          for (const b of boxes) {
            svg
              .append('rect')
              .attr('x', b.bx)
              .attr('y', y + 40)
              .attr('width', subW)
              .attr('height', subH)
              .attr('rx', 7)
              .attr('fill', '#faf7f2')
              .attr('stroke', '#b9aa96')
              .attr('stroke-width', 1.25);
            label(b.heading, b.bx + 10, y + 63, 16, 'bold');
            b.lines.forEach((line, j) => label(line, b.bx + 10, y + 86 + j * 21, 16));
          }
          y += cardHeight;
          return;
        }
        const lines = wrap(row.lines);
        const cardHeight = 73 + (lines.length - 1) * 27;
        svg
          .append('rect')
          .attr('x', x)
          .attr('y', y)
          .attr('width', boxWidth)
          .attr('height', cardHeight)
          .attr('rx', 10)
          .attr('fill', row.colour)
          .attr('stroke', '#a8baad');
        label(row.title, x + 14, y + 25, 16, 'bold');
        lines.forEach((line, j) => label(line, x + 14, y + 56 + j * 27, 19));
        y += cardHeight;
        if (i < 2) {
          if (isGrip && i === 1) {
            arrowFork(y, branchHalf);
            y += 35;
          } else {
            arrowDown(cx, y);
            y += 34;
          }
        }
      });

      if (state.scenario === 'acceleration') {
        arrowDown(cx, y);
        y += 34;
        const driveLines = wrap([
          isPdk ? 'PDK controls clutches + gear' : 'Driver controls clutch + gear',
          'Drive passes to the rear wheels',
        ]);
        const driveHeight = 73 + (driveLines.length - 1) * 27;
        svg
          .append('rect')
          .attr('x', x)
          .attr('y', y)
          .attr('width', boxWidth)
          .attr('height', driveHeight)
          .attr('rx', 10)
          .attr('fill', '#edf2ec')
          .attr('stroke', '#9db2a3');
        label('TRANSMISSION · TORQUE ROUTE', x + 14, y + 25, 16, 'bold');
        driveLines.forEach((line, j) => label(line, x + 14, y + 56 + j * 27, 19));
        y += driveHeight;
      } else if (state.scenario === 'braking' || state.scenario === 'impact') {
        y += 14;
        const cueLines = wrap(['Same functional path with manual or PDK'], 15, boxWidth - 28);
        const cueH = 20 + cueLines.length * 19;
        svg
          .append('rect')
          .attr('x', x)
          .attr('y', y)
          .attr('width', boxWidth)
          .attr('height', cueH)
          .attr('rx', 7)
          .attr('fill', '#f4f7f3')
          .attr('stroke', '#b9c9be')
          .attr('stroke-dasharray', '5 4');
        cueLines.forEach((line, j) => label(line, cx, y + 23 + j * 19, 15, 'normal', 'middle', '#4b6659'));
        y += cueH;
      }

      // Unlinked passive structure block stays visually separate from active control flow.
      y += 26;
      const fixedLines = wrap(['Passenger cell', 'Reinforced windscreen frame', 'Fixed rear rollover bars']);
      const fixedHeight = 73 + (fixedLines.length - 1) * 27;
      svg
        .append('rect')
        .attr('x', x)
        .attr('y', y)
        .attr('width', boxWidth)
        .attr('height', fixedHeight)
        .attr('rx', 8)
        .attr('fill', '#f5f7f2')
        .attr('stroke', '#b4c1b8');
      label('ALWAYS PRESENT · STRUCTURE', x + 14, y + 25, 16, 'bold');
      fixedLines.forEach((line, j) => label(line, x + 14, y + 56 + j * 27, 19));
      stage.style.height = `${y + fixedHeight + 10}px`;
      explanation.textContent = [item.text, item.transmission?.[state.transmission]].filter(Boolean).join(' ');
      host.dataset.protectionScenario = state.scenario;
      host.dataset.protectionTransmission = state.transmission;
      host.dataset.protectionSystems = state.scenario === 'shift' && isPdk ? 'pdk,dme' : item.systems;
      host.dataset.protectionDeploys = 'not-predicted';
      host.dataset.protectionFixedStructure = 'present';
    },
    signal,
  );
  function selectControl(label: string | null, key: string, choices: string[][]) {
    const wrapper = document.createElement('div');
    wrapper.className = 'diagram-slider';
    wrapper.style.display = 'block';
    const caption = document.createElement('label');
    caption.textContent = label;
    caption.htmlFor = `protection-system-${key}`;
    const input = document.createElement('select');
    input.id = caption.htmlFor;
    input.style.cssText = 'display:block;width:100%;min-height:44px;margin-top:6px;font:inherit;';
    for (const [value, title] of choices) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = title;
      input.append(option);
    }
    input.value = state[key as 'scenario' | 'transmission'];
    input.addEventListener(
      'change',
      () => {
        state[key as 'scenario' | 'transmission'] = input.value;
        redraw();
      },
      { signal },
    );
    wrapper.append(caption, input);
    controls.append(wrapper);
  }
  selectControl(
    'Situation',
    'scenario',
    Object.entries(situations).map(([key, value]) => [key, value.name]),
  );
  selectControl('Transmission', 'transmission', [
    ['manual', 'Standard six-speed manual'],
    ['pdk', 'Optional seven-speed PDK'],
  ]);
  return () => {};
}
