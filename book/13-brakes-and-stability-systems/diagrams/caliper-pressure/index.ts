import { scaleLinear } from 'd3';
import { clamp } from '../../../../interactive/math.ts';
import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { panel, slider } from '../../../../interactive/ui.ts';

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { input: 0 });
  state.input ??= 0;
  const { stage, controls, explanation } = panel(host, {
    title: 'Four pistons, two pads',
    description: 'Raise hydraulic pressure to see opposing pistons squeeze the disc. The caliper body stays fixed.',
    note: 'Conceptual Boxster 2.9 fixed-caliper cutaway. Piston sizes, passages and clearances are schematic; pad take-up is omitted. The percentage is a display scale, not bar, pedal travel or a vehicle limit.',
  });
  stage.style.height = '490px';
  const redraw = svgDiagram(
    stage,
    'Four-piston fixed caliper with pads on both sides of the disc',
    (svg, { width, height }) => {
      svg.selectAll('*').remove();
      const cx = width / 2;
      const top = 78;
      const bottom = 282;
      const pressure = clamp(state.input / 100);
      // Released/applied states, not a pedal-travel or seal-compliance simulation.
      const gap = pressure === 0 ? 14 : 0;
      const colour = scaleLinear([0, 1], ['#a9c2de', '#1d5fbf'])(pressure);
      const ink = '#22272d';
      const forceColour = '#9d3e2c';
      const text = (x: number, y: number, content: string | number, anchor = 'middle', size = 15, fill = '#363c44') =>
        svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('text-anchor', anchor)
          .attr('font-size', size)
          .attr('fill', fill)
          .text(content);
      const line = (d: string, stroke = '#526159', strokeWidth = 1.5) =>
        svg.append('path').attr('d', d).attr('fill', 'none').attr('stroke', stroke).attr('stroke-width', strokeWidth);
      svg.append('title').text('Four-piston aluminium monobloc fixed caliper');
      svg
        .append('desc')
        .text(
          `Two pistons on each side press a pad against a ventilated disc. Connected fluid chambers share pressure p. Each piston force is p times its area; each pad receives p times the sum of its two piston areas. ${pressure === 0 ? 'Released, with exaggerated pad clearances.' : `Applied at ${Math.round(pressure * 100)} percent of an illustrative pressure range; arrows point inward.`}`,
        );

      // Clean one-piece monobloc cutaway polygon with machined bore cavities and smooth outer walls.
      const outerX = 132;
      const boreBackX = 114;
      const cheekInnerX = 56;
      const archInnerX = 110;
      const archY = top + 18;
      const caliperPath = [
        `M${cx - outerX},${top + 12}`,
        `Q${cx - outerX},${top - 10} ${cx - archInnerX},${top - 10}`,
        `H${cx + archInnerX}`,
        `Q${cx + outerX},${top - 10} ${cx + outerX},${top + 12}`,
        `V${bottom}`,
        `H${cx + cheekInnerX}`,
        `V264 H${cx + boreBackX} V230 H${cx + cheekInnerX}`,
        `V186 H${cx + boreBackX} V152 H${cx + cheekInnerX}`,
        `V136 H${cx + archInnerX} V${archY}`,
        `H${cx - archInnerX} V136 H${cx - cheekInnerX}`,
        `V152 H${cx - boreBackX} V186 H${cx - cheekInnerX}`,
        `V230 H${cx - boreBackX} V264 H${cx - cheekInnerX}`,
        `V${bottom} H${cx - outerX} Z`,
      ].join(' ');
      svg.append('path').attr('d', caliperPath).attr('fill', ink);

      // Functional hydraulic gallery inside the monobloc bridge and outer walls.
      const galleryX = 123;
      line(
        `M${cx},48 V${top + 4} M${cx - galleryX},247 V${top + 4} H${cx + galleryX} V247 M${cx - galleryX},169 H${cx - boreBackX + 1} M${cx - galleryX},247 H${cx - boreBackX + 1} M${cx + galleryX},169 H${cx + boreBackX - 1} M${cx + galleryX},247 H${cx + boreBackX - 1}`,
        colour,
        5,
      );

      text(cx - 56, 22, 'One-piece');
      text(cx - 56, 44, 'fixed body');
      line(`M${cx - 56},51 V${top - 11}`);
      text(cx + 12, 38, 'Fluid pressure p', 'start');
      text(cx + 12, 60, `${Math.round(pressure * 100)}% relative`, 'start');

      // Two disc faces with a ventilation channel between them.
      svg
        .append('rect')
        .attr('x', cx - 13)
        .attr('y', 112)
        .attr('width', 26)
        .attr('height', 192)
        .attr('fill', '#9ba5b3');
      svg
        .append('rect')
        .attr('x', cx - 4)
        .attr('y', 112)
        .attr('width', 8)
        .attr('height', 192)
        .attr('fill', '#eef1f4');
      for (let y = 124; y < 300; y += 30) line(`M${cx - 4},${y} H${cx + 4}`, '#9ba5b3', 4);

      for (const side of [-1, 1]) {
        const liningX = side < 0 ? cx - 26 - gap : cx + 13 + gap;
        const backingX = side < 0 ? cx - 32 - gap : cx + 26 + gap;
        svg
          .append('rect')
          .attr('x', liningX)
          .attr('y', 132)
          .attr('width', 13)
          .attr('height', 152)
          .attr('fill', '#b0764d');
        svg.append('rect').attr('x', backingX).attr('y', 132).attr('width', 6).attr('height', 152).attr('fill', ink);

        for (const [i, y] of [169, 247].entries()) {
          const pistonBack = cx + side * (78 + gap);
          const padBack = cx + side * (32 + gap);
          const chamberWidth = boreBackX - (78 + gap);
          const chamberX = side < 0 ? cx - boreBackX : pistonBack;
          // Recessed bore cavity background + pressurised fluid behind piston.
          svg
            .append('rect')
            .attr('x', side < 0 ? cx - boreBackX : cx + cheekInnerX)
            .attr('y', y - 17)
            .attr('width', boreBackX - cheekInnerX)
            .attr('height', 34)
            .attr('fill', '#eef1f4');
          svg
            .append('rect')
            .attr('x', chamberX)
            .attr('y', y - 17)
            .attr('width', chamberWidth)
            .attr('height', 34)
            .attr('fill', colour);
          // Grey piston remains solid; blue fluid acts only on its back pressure face.
          svg
            .append('rect')
            .attr('x', Math.min(pistonBack, padBack))
            .attr('y', y - 15)
            .attr('width', 46)
            .attr('height', 30)
            .attr('rx', 2)
            .attr('fill', '#9ba5b3')
            .attr('stroke', '#526159');
          // Schematic square-cut piston seals recessed into the bore mouth walls.
          for (const sy of [y - 19.5, y + 15.5]) {
            svg
              .append('rect')
              .attr('x', side < 0 ? cx - cheekInnerX - 9 : cx + cheekInnerX + 4)
              .attr('y', sy)
              .attr('width', 5)
              .attr('height', 4)
              .attr('rx', 0.8)
              .attr('fill', '#697871')
              .attr('stroke', '#dce3df')
              .attr('stroke-width', 0.7);
          }
          // Highlight the piston pressure face where fluid pressure acts.
          line(`M${pistonBack},${y - 14} V${y + 14}`, '#163d7a', 2);

          if (i === 0) {
            // A₁ sits cleanly on the middle caliper bridge, pointing directly at upper pressure face.
            const lx = cx + side * 86;
            text(lx, 214, 'A₁', 'middle', 14, '#f1f3f2');
            line(`M${lx},199 L${pistonBack},184`, '#dce5e1', 1.3);
            svg.append('circle').attr('cx', pistonBack).attr('cy', 184).attr('r', 2.2).attr('fill', '#dce5e1');
          } else {
            // A₂ sits below the caliper wall, pointing directly up to the lower pressure face.
            const lx = cx + side * 86;
            text(lx, bottom + 22, 'A₂', 'middle', 14, '#363c44');
            line(`M${lx},${bottom + 7} L${pistonBack},262`, '#526159', 1.3);
            svg.append('circle').attr('cx', pistonBack).attr('cy', 262).attr('r', 2.2).attr('fill', '#163d7a');
          }

          if (pressure > 0) {
            const tip = padBack;
            const tail = tip + side * 36 * pressure;
            const arrowSize = 2 + 4 * pressure;
            line(`M${tail},${y} H${tip}`, forceColour, 1 + 3 * pressure);
            svg
              .append('path')
              .attr(
                'd',
                `M${tip},${y} L${tip + side * arrowSize},${y - arrowSize} L${tip + side * arrowSize},${y + arrowSize} Z`,
              )
              .attr('fill', forceColour);
          }
        }
      }

      // Subtle pad backing-plate & friction-lining callouts in the upper bridge cavity.
      text(cx - 56, 117, 'Backing', 'end', 12.5, '#526159');
      line(`M${cx - 52},114 L${cx - 29 - gap},131`, '#526159', 1.1);
      text(cx + 56, 117, 'Lining', 'start', 12.5, '#526159');
      line(`M${cx + 52},114 L${cx + 19.5 + gap},131`, '#526159', 1.1);

      // Bracket 2 pistons cleanly clear of the Pad leaders.
      for (const side of [-1, 1]) {
        const outer = cx + side * 126;
        const inner = cx + side * 78;
        const mid = cx + side * 102;
        line(`M${outer},${bottom + 30} V${bottom + 36} H${inner} V${bottom + 30}`, '#526159', 1.3);
        text(mid, bottom + 54, '2 pistons');
      }
      text(cx - 52, bottom + 78, 'Pad');
      text(cx + 52, bottom + 78, 'Pad');
      line(`M${cx - 52},${bottom + 62} L${cx - 22 - gap},286`);
      line(`M${cx + 52},${bottom + 62} L${cx + 22 + gap},286`);
      text(cx, bottom + 106, 'Ventilated disc');
      line(`M${cx},${bottom + 88} V307`);
      text(cx, height - 34, 'Each pad: F = p(A₁ + A₂)');
      text(cx, height - 10, pressure === 0 ? 'Released: gaps exaggerated' : 'Arrows: inward piston force');
      explanation.textContent =
        pressure === 0
          ? 'Released: the pads have a tiny running clearance, shown enlarged here. Raising pressure switches to the applied state; pad take-up is not simulated.'
          : `The pads are in contact at ${Math.round(pressure * 100)}% of the display range. Connected chambers share pressure p. Each piston pushes with F = pA, so equal pressure need not mean equal piston force. Each pad receives the sum from its two pistons (areas A₁ and A₂).`;
      host.dataset.relativePressure = String(pressure);
    },
    signal,
  );
  slider(controls, {
    label: 'Relative hydraulic pressure',
    value: state.input,
    format: (v) => `${v}%`,
    signal,
    onChange: (value) => {
      state.input = value;
      redraw();
    },
  });
  return () => {};
}
