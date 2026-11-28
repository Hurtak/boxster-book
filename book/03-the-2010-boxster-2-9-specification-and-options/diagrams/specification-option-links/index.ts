import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel } from '../../../../interactive/ui.ts';

const relationships = [
  {
    button: 'PDK + Chrono',
    first: ['PDK', '7-speed · 250'],
    join: 'AND',
    second: ['Sport Chrono', '639 or Plus 640'],
    outcome: 'BOTH ENABLE ↓',
    resultLabel: 'FUNCTIONS',
    result: ['Launch Control', 'SPORT PLUS shift strategy'],
    explanation:
      'These functions need both PDK and Sport Chrono (639 or Plus 640); either option alone is insufficient. Basic Sport Chrono does not require PCM. Plus 640 does, as shown in the next relationship. This pairing does not establish PASM.',
  },
  {
    button: 'Chrono Plus + PCM',
    first: ['Sport Chrono Plus', 'Option 640'],
    join: 'REQUIRES ↓',
    second: ['PCM with navigation', 'P23'],
    outcome: 'ADDS IN PCM ↓',
    resultLabel: 'ADDED WITH PLUS',
    result: ['Lap-time display', 'Personal memory in PCM'],
    explanation:
      'Sport Chrono Plus 640 is offered only with PCM. Plus adds a lap-time performance display and a personal memory function in PCM to the basic Chrono package. PCM alone does not prove Plus is fitted, and this dependency establishes neither PDK nor PASM.',
  },
  {
    button: 'Differential + wheels',
    first: ['Locking rear differential', 'Option 220'],
    join: 'REQUIRES ↓',
    second: ['18- or 19-inch', 'wheel option'],
    outcome: 'CATALOGUE NOTE ↓',
    resultLabel: 'EVIDENCE LIMIT',
    result: ['Larger wheels alone', 'do not establish option 220'],
    caution: true,
    explanation:
      'The January 2010 UK catalogue requires 18- or 19-inch wheels for differential 220. Larger wheels do not prove the differential is fitted, and the omission of an earlier manual-only condition does not establish PDK eligibility. Check the dated specification and factory record; the differential chapter owns the publication-by-publication comparison.',
  },
];

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { relationship: 0 });
  state.relationship = Number.isFinite(state.relationship)
    ? Math.max(0, Math.min(relationships.length - 1, Math.trunc(state.relationship)))
    : 0;
  const { stage, controls, explanation } = panel(host, {
    title: 'Read the relationship, then check the car',
    description:
      'Choose a relationship. “AND” combines two options to enable a function; “requires” points from an option to its catalogue prerequisite.',
    note: 'Selected relationships for the Boxster 2.9: January 2010 UK brochure, pp. 54, 56–57 and 107; launch-edition comparison, 08/08, p. 107. This is a reading aid, not a complete configurator or an individual build record.',
  });
  stage.style.height = '350px';
  explanation.setAttribute('aria-live', 'polite');
  let row: HTMLDivElement;
  const redraw = svgDiagram(
    stage,
    'Selected factory option relationships for the 2010 Boxster 2.9',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const index = Number.isFinite(state.relationship)
        ? Math.max(0, Math.min(relationships.length - 1, Math.trunc(state.relationship)))
        : 0;
      state.relationship = index;
      const relationship = relationships[index];
      svg.attr('aria-label', `${relationship.button}: ${relationship.explanation}`);
      svg.append('title').text(relationship.button);
      svg.append('desc').text(relationship.explanation);
      const cardWidth = Math.min(560, width - 20);
      const margin = (width - cardWidth) / 2;
      const narrow = width < 360;
      const titleSize = narrow ? 20 : 22;
      const bodySize = narrow ? 18 : 20;
      const text = (
        x: number,
        y: number,
        value: string | number,
        size = bodySize,
        colour: string = '#233e32',
        weight: string | number = 400,
      ) =>
        svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('text-anchor', 'middle')
          .attr('font-size', size)
          .attr('font-weight', weight)
          .attr('fill', colour)
          .text(value);

      [relationship.first, relationship.second].forEach((lines, cardIndex) => {
        const y = 4 + cardIndex * 116;
        svg
          .append('rect')
          .attr('x', margin)
          .attr('y', y)
          .attr('width', cardWidth)
          .attr('height', 76)
          .attr('rx', 6)
          .attr('fill', '#e1e8df')
          .attr('stroke', '#b7c7b9')
          .attr('stroke-width', 1.5);
        text(width / 2, y + 31, lines[0], titleSize, '#233e32', 600);
        text(width / 2, y + 59, lines[1], bodySize, '#233e32', 400);
      });

      text(width / 2, 106, relationship.join, 16, '#3b5649', 700);
      text(width / 2, 223, relationship.outcome, 16, relationship.caution ? '#8c5323' : '#176b53', 700);

      const resultBox = svg
        .append('rect')
        .attr('x', margin)
        .attr('y', 238)
        .attr('width', cardWidth)
        .attr('height', 104)
        .attr('rx', 6)
        .attr('fill', relationship.caution ? '#f4eadc' : '#176b53')
        .attr('stroke', relationship.caution ? '#b5763c' : '#125441')
        .attr('stroke-width', relationship.caution ? 2 : 1.5);
      if (relationship.caution) {
        resultBox.attr('stroke-dasharray', '6 4');
      }

      const labelColour = relationship.caution ? '#8c5323' : '#d8ece3';
      const resultColour = relationship.caution ? '#3a2614' : '#ffffff';
      text(width / 2, 262, relationship.resultLabel, 14, labelColour, 700);
      text(width / 2, 293, relationship.result[0], titleSize, resultColour, 600);
      text(width / 2, 323, relationship.result[1], bodySize, resultColour, 400);

      explanation.textContent = relationship.explanation;
      row
        ?.querySelectorAll('button')
        .forEach((button, i) => button.setAttribute('aria-pressed', String(i === state.relationship)));
      host.dataset.specificationRelationship = String(state.relationship);
    },
    signal,
  );
  row = buttons(
    controls,
    relationships.map((relationship, index) => ({
      label: relationship.button,
      action: () => {
        state.relationship = index;
        redraw();
      },
    })),
    signal,
  );
  redraw();
  return () => {};
}
