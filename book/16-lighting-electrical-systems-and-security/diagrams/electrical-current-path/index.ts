import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel } from '../../../../interactive/ui.ts';

const faults = ['intact', 'fuse', 'earth'];

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { connected: true, lamps: 1, fault: 'intact' });
  state.connected ??= true;
  state.lamps ??= 1;
  state.fault ??= 'intact';
  if (!faults.includes(state.fault)) state.fault = 'intact';
  const { stage, controls, explanation } = panel(host, {
    title: 'Current needs a complete loop',
    description: 'Change the switch, add a parallel lamp, or open either side of the circuit.',
    note: 'Ideal 12 V source; each fitted lamp is a 24 W resistive load at 12 V. Arrows show conventional current from + to − around the external circuit. No arrow means no current; voltage may still be present. Wiring resistance, fuse timing and Porsche lamp ratings are not modelled. This is a teaching circuit, not a vehicle wiring diagram.',
  });
  stage.style.height = '526px';
  let rows: [HTMLDivElement, () => number][] = [];
  const redraw = svgDiagram(
    stage,
    'Battery, fuse, switch, parallel lamps and earth return',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const powered = state.connected && state.fault === 'intact';
      const current = powered ? state.lamps * 2 : 0;
      const fuseOpen = state.fault === 'fuse';
      const earthOpen = state.fault === 'earth';
      const diagramWidth = Math.min(width, 460);
      const offsetX = (width - diagramWidth) / 2;
      const left = offsetX + 34;
      const earth = offsetX + 114;
      const right = offsetX + diagramWidth - 20;
      const centre = (earth + right) / 2;
      const fuse = offsetX + Math.max(130, Math.round(diagramWidth * 0.38));
      const sw = right - 54;
      const topY = 94;
      const lamp1Y = 180;
      const lamp2Y = 304;
      const earthY = 414;
      const lampR = 22;
      const ink = '#243d32';
      const feed = '#a96b24';
      const back = '#39765b';
      const idle = '#79877d';
      const absent = '#a9b5ab';
      const fault = '#b74e3c';
      const afterFuse = fuseOpen ? idle : feed;
      const afterSwitch = fuseOpen || !state.connected ? idle : feed;
      const branchReturn = earthOpen ? idle : back;

      const label = (
        x: number,
        y: number,
        value: string | number,
        size = 17,
        colour: string = ink,
        anchor = 'middle',
        weight: string | number = 'normal',
      ) =>
        svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('text-anchor', anchor)
          .attr('font-size', size)
          .attr('font-weight', weight)
          .attr('fill', colour)
          .text(value);
      const wire = (d: string, colour: string = feed, dash?: string | null) =>
        svg
          .append('path')
          .attr('d', d)
          .attr('fill', 'none')
          .attr('stroke', colour)
          .attr('stroke-width', 3.5)
          .attr('stroke-dasharray', dash ?? null)
          .attr('stroke-linejoin', 'round')
          .attr('stroke-linecap', 'round');
      const arrow = (x: number, y: number, direction: 'right' | 'down' | 'left' | 'up', colour: string) => {
        if (!powered) return;
        const angles = { right: 0, down: 90, left: 180, up: 270 };
        svg
          .append('path')
          .attr('d', 'M-5.5 -5.5L3 0L-5.5 5.5')
          .attr('transform', `translate(${x},${y}) rotate(${angles[direction]})`)
          .attr('fill', 'none')
          .attr('stroke', colour)
          .attr('stroke-width', 3)
          .attr('stroke-linecap', 'round')
          .attr('stroke-linejoin', 'round')
          .attr('class', 'current-arrow');
      };
      const openings = [!state.connected && 'switch', fuseOpen && 'fuse', earthOpen && 'shared earth return'].filter(
        Boolean,
      );
      const reason = powered
        ? `Each fitted lamp has 12 V across it and draws 24 W ÷ 12 V = 2 A. ${state.lamps === 2 ? 'The two parallel currents add: 2 A + 2 A = 4 A in the shared feed and return.' : 'One fitted lamp gives 2 A in the shared feed and return. The dashed second branch is not connected.'}`
        : `The ${openings.join(' and ')} ${openings.length > 1 ? 'are' : 'is'} open. There is no complete loop: ${state.lamps === 2 ? 'both fitted lamps are off' : 'the fitted lamp is off'}, and supply current is 0 A. An open circuit does not mean that every point is at zero voltage.`;
      svg.append('title').text(`Supply current: ${current} A`);
      svg.append('desc').text(reason);
      label(
        width / 2,
        22,
        powered ? 'Conventional current: + → −' : 'Open circuit: no current arrows',
        16,
        ink,
        'middle',
        600,
      );

      // Upstream of the fuse stays live (+12 V); downstream segments turn muted when de-energised.
      wire(`M${left} 200V${topY}H${fuse - 19}`, feed);
      wire(`M${fuse + 19} ${topY}H${sw - 18}`, afterFuse);
      wire(`M${sw + 18} ${topY}H${right}V${lamp1Y}`, afterSwitch);
      wire(`M${right} ${lamp1Y}V${lamp2Y}`, state.lamps === 2 ? afterSwitch : absent, state.lamps === 2 ? null : '5 6');
      svg
        .append('rect')
        .attr('x', fuse - 19)
        .attr('y', topY - 10)
        .attr('width', 38)
        .attr('height', 20)
        .attr('rx', 3)
        .attr('fill', '#f1f5ef')
        .attr('stroke', fuseOpen ? fault : back)
        .attr('stroke-width', 2);
      wire(
        fuseOpen
          ? `M${fuse - 19} ${topY}H${fuse - 6}M${fuse + 6} ${topY}H${fuse + 19}`
          : `M${fuse - 19} ${topY}H${fuse + 19}`,
        fuseOpen ? fault : feed,
      );
      // Recognizable hinged contact blade with contact terminals.
      if (state.connected) {
        wire(`M${sw - 18} ${topY}L${sw + 18} ${topY - 2}`, afterSwitch);
        wire(`M${sw} ${topY - 1}V${topY - 9}M${sw - 6} ${topY - 9}H${sw + 6}`, afterSwitch);
      } else {
        wire(`M${sw - 18} ${topY}L${sw + 13} ${topY + 20}`, fault);
        wire(`M${sw + 18} ${topY - 5}V${topY + 2}`, idle);
      }
      for (const x of [sw - 18, sw + 18])
        svg
          .append('circle')
          .attr('cx', x)
          .attr('cy', topY)
          .attr('r', 3.5)
          .attr('fill', '#f8faf7')
          .attr('stroke', state.connected ? back : fault)
          .attr('stroke-width', 2);
      label(fuse, 48, 'Fuse', 16, ink, 'middle', 600);
      label(fuse, 68, fuseOpen ? 'open' : 'intact', 15, fuseOpen ? fault : ink);
      label(sw, 48, 'Switch', 16, ink, 'middle', 600);
      label(sw, 68, state.connected ? 'closed' : 'open', 15, state.connected ? ink : fault);
      arrow((fuse + 19 + sw - 18) / 2, topY, 'right', feed);
      arrow(right, 134, 'down', feed);

      // Shared earth return bus: upper section is isolated if earth is open; lower section meets battery −.
      wire(`M${earth} ${lamp1Y}V382`, branchReturn);
      wire(`M${earth} 406V${earthY}H${left}V222`, back);
      if (earthOpen) wire(`M${earth} 382L${earth + 10} 388M${earth} 406L${earth - 10} 400`, fault);
      else wire(`M${earth} 382V406`, back);
      // Chassis earth symbol below the intact return node.
      svg
        .append('path')
        .attr(
          'd',
          `M${earth} ${earthY}V${earthY + 12}M${earth - 11} ${earthY + 12}H${earth + 11}M${earth - 7} ${earthY + 17}H${earth + 7}M${earth - 3.5} ${earthY + 22}H${earth + 3.5}`,
        )
        .attr('fill', 'none')
        .attr('stroke', back)
        .attr('stroke-width', 2.2)
        .attr('stroke-linecap', 'round');
      arrow(earth, 358, 'down', back);
      arrow((earth + left) / 2, earthY, 'left', back);
      arrow(left, 330, 'up', back);

      for (const [number, y] of [
        [1, lamp1Y],
        [2, lamp2Y],
      ]) {
        const present = number <= state.lamps;
        const rightColour = present ? afterSwitch : absent;
        const leftColour = present ? branchReturn : absent;
        const lampStroke = present ? (powered ? feed : idle) : absent;
        // Split each lamp branch into feed-brown (+12 V right) and earth-return green (0 V left).
        wire(`M${earth} ${y}H${centre - lampR}`, leftColour, present ? null : '5 6');
        wire(`M${centre + lampR} ${y}H${right}`, rightColour, present ? null : '5 6');
        svg
          .append('circle')
          .attr('cx', centre)
          .attr('cy', y)
          .attr('r', lampR)
          .attr('fill', present && powered ? '#fff0a7' : '#f1f5ef')
          .attr('stroke', lampStroke)
          .attr('stroke-width', 3)
          .attr('stroke-dasharray', present ? null : '5 6');
        wire(
          `M${centre - 15} ${y - 15}L${centre + 15} ${y + 15}M${centre - 15} ${y + 15}L${centre + 15} ${y - 15}`,
          lampStroke,
        );
        if (present) {
          svg.append('circle').attr('cx', earth).attr('cy', y).attr('r', 4).attr('fill', leftColour);
          svg.append('circle').attr('cx', right).attr('cy', y).attr('r', 4).attr('fill', rightColour);
          arrow((centre + lampR + right) / 2, y, 'left', feed);
          arrow((earth + centre - lampR) / 2, y, 'left', back);
        }
        label(
          centre,
          y + 44,
          present ? `Lamp ${number}: ${powered ? 'on' : 'off'}` : 'Lamp 2 absent',
          17,
          ink,
          'middle',
          600,
        );
        label(
          centre,
          y + 66,
          present ? (powered ? '24 W · 12 V · 2 A' : '0 A · no complete loop') : 'Dashed = not connected',
          15,
        );
      }

      // Long plate is the positive battery terminal; short plate is negative.
      wire(`M${left - 16} 200H${left + 16}M${left - 8} 222H${left + 8}`, back);
      const batteryLabelX = (left + earth) / 2 + 2;
      label(batteryLabelX, 152, 'Battery', 16, ink, 'middle', 600);
      label(left - 22, 205, '+', 17, ink, 'middle', 600);
      label(left - 22, 229, '−', 17, ink, 'middle', 600);
      label(batteryLabelX, 260, '12 V', 16, ink, 'middle', 600);
      label(batteryLabelX, 282, 'ideal', 15, ink);
      label(
        earth + 20,
        398,
        earthOpen ? 'Earth open' : 'Shared earth return',
        17,
        earthOpen ? fault : back,
        'start',
        600,
      );
      label(earth + 20, 420, earthOpen ? 'No return to battery −' : 'Back to battery −', 15, ink, 'start');
      label(width / 2, 478, `Supply current: ${current} A`, 22, ink, 'middle', 600);
      label(
        width / 2,
        506,
        powered && state.lamps === 2
          ? '2 A + 2 A = 4 A total'
          : powered
            ? '24 W ÷ 12 V = 2 A'
            : 'A break anywhere stops this loop',
        17,
      );
      explanation.textContent = reason;
      host.dataset.electricalCurrent = String(current);
      host.dataset.electricalLamps = String(state.lamps);
      host.dataset.electricalFault = state.fault;
      host.dataset.electricalSwitch = state.connected ? 'closed' : 'open';
      for (const [row, selected] of rows)
        [...row.children].forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected())));
    },
    signal,
  );
  const switchRow = buttons(
    controls,
    [
      {
        label: 'Switch closed',
        action: () => {
          state.connected = true;
          redraw();
        },
      },
      {
        label: 'Switch open',
        action: () => {
          state.connected = false;
          redraw();
        },
      },
    ],
    signal,
  );
  const lampRow = buttons(
    controls,
    [
      {
        label: 'One lamp',
        action: () => {
          state.lamps = 1;
          redraw();
        },
      },
      {
        label: 'Two parallel lamps',
        action: () => {
          state.lamps = 2;
          redraw();
        },
      },
    ],
    signal,
  );
  const faultRow = buttons(
    controls,
    [
      {
        label: 'Intact circuit',
        action: () => {
          state.fault = 'intact';
          redraw();
        },
      },
      {
        label: 'Open fuse',
        action: () => {
          state.fault = 'fuse';
          redraw();
        },
      },
      {
        label: 'Open earth',
        action: () => {
          state.fault = 'earth';
          redraw();
        },
      },
    ],
    signal,
  );
  rows = [
    [switchRow, () => (state.connected ? 0 : 1)],
    [lampRow, () => state.lamps - 1],
    [faultRow, () => faults.indexOf(state.fault)],
  ];
  redraw();
  return () => {};
}
