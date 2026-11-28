import { scalePoint } from 'd3';
import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel, slider } from '../../../../interactive/ui.ts';

const years = [2008, 2009, 2010, 2011, 2012] as const;
type YearKey = (typeof years)[number];
type EvidenceMode = 'calendar' | 'labels';

const evidence: Record<
  YearKey,
  {
    calendar: [string, string][];
    labels: [string, string][];
    explanation: string;
  }
> = {
  2008: {
    calendar: [
      ['19 November', 'Revised range announced'],
      ['Next: February 2009', 'Customer availability'],
    ],
    labels: [
      ['08/08 · publication', 'UK launch brochure'],
      ['Not an arrival date', 'The revision reaches 2009'],
    ],
    explanation:
      'Porsche announced the revised Boxster range on 19 November 2008. The launch brochure is marked 08/08, but that publication date does not make the revised car a 2008 model. A contemporary Porsche SE report confirms availability since February 2009.',
  },
  2009: {
    calendar: [
      ['February · Porsche SE', 'Range reported available'],
      ['31 August · build date', 'Extra roof-drain filters fitted'],
      ['6 November · Netherlands', 'Spyder announced'],
    ],
    labels: [
      ['2009 · launch range', '2.9, S and optional PDK'],
      ['08/08 · early catalogue', 'Some option dates qualified'],
    ],
    explanation:
      'Porsche SE’s April 2009 report states that the revised ordinary range has been available since February. This does not date an individual delivery. The early UK catalogue gives April for sports exhaust and May for the manual locking differential as earliest planned availability, rather than verified delivery dates. From 31 August 2009, Porsche fitted extra roof-compartment drain filters on the line (with a retrofit for earlier cars). The Dutch Spyder announcement follows in November.',
  },
  2010: {
    calendar: [
      ['January', 'UK reference brochure'],
      ['February · Netherlands', 'Planned Spyder introduction'],
    ],
    labels: [
      ['01/10 · publication', 'UK ordinary / Spyder books'],
      ['2011 · later heading', 'Porsche Classic: Spyder'],
    ],
    explanation:
      'The January 2010 UK ordinary-model brochure documents the book’s reference 2.9. Porsche’s November 2009 Dutch Spyder release plans February 2010 market introduction; it is not a record of first delivery. The later Porsche Classic “2011” heading is a different label and does not change that planned calendar date. Neither publication date establishes a European numerical model year.',
  },
  2011: {
    calendar: [
      ['2 February', 'Black Edition announced'],
      ['March · Netherlands', 'Announced availability'],
    ],
    labels: [
      ['03/2011 · UK list', 'Model year starts 1 March'],
      ['2012 · US model label', 'PCNA Black Edition release'],
    ],
    explanation:
      'Porsche’s Dutch release announced the Black Edition on 2 February 2011 for planned availability from March in that market. The UK price list says its model year begins on 1 March 2011 without supplying a numerical year there. PCNA expressly calls the car a 2012 model. These statements can coexist.',
  },
  2012: {
    calendar: [
      ['12 January · Netherlands', 'New 981 announced'],
      ['14 April · Netherlands', 'Announced 981 dealer date'],
    ],
    labels: [
      ['2012 · US model year', '987 · outgoing specification'],
      ['January 2012 · release', '981 · new generation'],
    ],
    explanation:
      'The US technical sheet headed “2012 Porsche Boxster” describes the outgoing 987 range. Porsche’s Dutch release of 12 January 2012 describes the new 981 and plans a dealer introduction on 14 April in that market. This is a prospective date, not a record of first customer delivery. A brochure date or first registration in 2012 cannot establish the generation by itself.',
  },
};

function splitLines(content: string, maxCharacters: number): string[] {
  const words = content.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxCharacters) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { year: 2010, mode: 'calendar' });
  if (!years.includes(state.year as YearKey)) state.year = 2010;
  if (state.mode !== 'calendar' && state.mode !== 'labels') state.mode = 'calendar';
  const { stage, controls, explanation } = panel(host, {
    title: 'A year is not a specification',
    description:
      'Choose a calendar year (with the slider or by clicking a year node). Compare dated events with the labels used by contemporary documents and later summaries.',
    note: 'European chronology, with US model-year labels identified separately. An earliest planned option date is not proof of the first delivered car. No complete annual UK equipment history is implied.',
  });
  stage.style.height = '380px';
  let modeButtons: HTMLDivElement;
  let yearSlider: ReturnType<typeof slider> | undefined;

  const selectYear = (year: YearKey) => {
    if (yearSlider) {
      yearSlider.set(year, true);
    } else {
      state.year = year;
      redraw();
    }
  };

  const redraw = svgDiagram(
    stage,
    'Boxster calendar events and evidence labels from 2008 to 2012',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const currentYear = state.year as YearKey;
      const currentMode = state.mode as EvidenceMode;
      const entry = evidence[currentYear];
      const selectedTitle = `${currentYear} · ${currentMode === 'calendar' ? 'Calendar events' : 'Evidence labels'}`;
      svg.attr('aria-label', selectedTitle);
      svg.append('title').text(selectedTitle);
      svg.append('desc').text(entry.explanation);

      const compact = width < 360;
      const padX = compact ? 26 : 32;
      const point = scalePoint<number>()
        .domain(years)
        .range([padX, width - padX]);
      const px = (y: YearKey) => point(y)!;

      // Heading
      svg
        .append('text')
        .attr('x', 8)
        .attr('y', 28)
        .attr('font-size', compact ? 20 : 23)
        .attr('font-weight', 700)
        .attr('fill', '#243e34')
        .text(selectedTitle);

      // Subtle vertical indicator dropping from the selected year down through the range span strip
      const activeX = px(currentYear);
      svg
        .append('line')
        .attr('x1', activeX)
        .attr('x2', activeX)
        .attr('y1', 64)
        .attr('y2', 184)
        .attr('stroke', '#243e34')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '3 3')
        .attr('opacity', 0.28);

      // Main 2008–2012 axis spine
      svg
        .append('line')
        .attr('x1', px(2008))
        .attr('x2', px(2012))
        .attr('y1', 64)
        .attr('y2', 64)
        .attr('stroke', '#9ba99f')
        .attr('stroke-width', 3);

      // Clickable year nodes (circle + label + transparent hit area) synced with slider
      for (const year of years) {
        const x = px(year);
        const isSelected = year === currentYear;
        const node = svg
          .append('g')
          .attr('class', 'timeline-year-node')
          .style('cursor', 'pointer')
          .on('click', () => selectYear(year));
        node.append('title').text(`Select ${year}`);
        node
          .append('rect')
          .attr('x', x - 24)
          .attr('y', 42)
          .attr('width', 48)
          .attr('height', 56)
          .attr('fill', 'transparent');
        if (isSelected) {
          node
            .append('circle')
            .attr('cx', x)
            .attr('cy', 64)
            .attr('r', 13)
            .attr('fill', '#dce9e1')
            .attr('stroke', '#176b53')
            .attr('stroke-width', 1.5);
        }
        node
          .append('circle')
          .attr('cx', x)
          .attr('cy', 64)
          .attr('r', isSelected ? 8 : 5.5)
          .attr('fill', isSelected ? '#176b53' : '#637e6d');
        node
          .append('text')
          .attr('class', 'year')
          .attr('x', x)
          .attr('y', 92)
          .attr('text-anchor', 'middle')
          .attr('font-size', compact ? 16 : 19)
          .attr('font-weight', isSelected ? 700 : 400)
          .attr('fill', isSelected ? '#176b53' : '#243e34')
          .text(String(year));
      }

      // Subtle range-timeline span cue along the 2008-2012 axis
      const spanFont = compact ? 12.5 : 13.5;
      // Row 1: 987.2 ordinary (2009–2012) and 981 transition (2012)
      const x987Start = px(2009);
      const x987End = px(2012) - 8;
      svg
        .append('rect')
        .attr('x', x987Start)
        .attr('y', 104)
        .attr('width', Math.max(20, x987End - x987Start))
        .attr('height', 5)
        .attr('rx', 2.5)
        .attr('fill', '#176b53')
        .attr('opacity', 0.8);
      svg
        .append('text')
        .attr('x', x987Start)
        .attr('y', 123)
        .attr('font-size', spanFont)
        .attr('font-weight', 600)
        .attr('fill', '#176b53')
        .text('987.2 ordinary');

      const x981Start = px(2012) - 6;
      const x981Right = width - 8;
      svg
        .append('rect')
        .attr('x', x981Start)
        .attr('y', 104)
        .attr('width', Math.max(14, x981Right - x981Start))
        .attr('height', 5)
        .attr('rx', 2.5)
        .attr('fill', '#ad622d');
      svg
        .append('text')
        .attr('x', x981Right)
        .attr('y', 123)
        .attr('text-anchor', 'end')
        .attr('font-size', spanFont)
        .attr('font-weight', 700)
        .attr('fill', '#ad622d')
        .text('981');

      // Rows 2 and 3: Spyder (from 2010) and Black Edition (from 2011) run concurrently,
      // so each keeps its own lane rather than hiding the later Spyder years.
      const xSpyder = px(2010);
      const xBlack = px(2011);
      svg
        .append('rect')
        .attr('x', xSpyder)
        .attr('y', 132)
        .attr('width', Math.max(20, px(2012) - xSpyder))
        .attr('height', 4)
        .attr('rx', 2)
        .attr('fill', '#2165a6')
        .attr('opacity', 0.75);
      svg
        .append('text')
        .attr('x', xSpyder)
        .attr('y', 150)
        .attr('font-size', spanFont)
        .attr('font-weight', 600)
        .attr('fill', '#2165a6')
        .text('Spyder');

      svg
        .append('rect')
        .attr('x', xBlack)
        .attr('y', 158)
        .attr('width', Math.max(18, px(2012) - xBlack))
        .attr('height', 4)
        .attr('rx', 2)
        .attr('fill', '#425b4f');
      svg
        .append('text')
        .attr('x', xBlack)
        .attr('y', 176)
        .attr('font-size', spanFont)
        .attr('font-weight', 600)
        .attr('fill', '#425b4f')
        .text(width >= 280 ? 'Black Edition' : 'Black Ed.');

      // Dynamic height evidence cards (zero text overflow or excessive internal voids)
      const cardX = 4;
      const cardW = width - 8;
      const textX = 18;
      const cardFont = compact ? 17 : 19;
      const lineHeight = compact ? 22 : 25;
      const maxCharacters = Math.max(16, Math.floor((cardW - 28) / (cardFont * 0.58)));
      const padTop = 14;
      const ascent = Math.round(cardFont * 0.84);
      const sectionGap = 6;
      const padBottom = 14;
      const cardGap = 11;
      const cardFill = currentMode === 'calendar' ? '#e1e8df' : '#ede0d0';
      const accentFill = currentMode === 'calendar' ? '#176b53' : '#ad622d';

      let cursorY = 192;
      for (const [date, title] of entry[currentMode]) {
        const dateLines = splitLines(date, maxCharacters);
        const titleLines = splitLines(title, maxCharacters);
        const dateFirstY = cursorY + padTop + ascent;
        const titleFirstY = dateFirstY + dateLines.length * lineHeight + sectionGap;
        const lastBaselineY = titleFirstY + (titleLines.length - 1) * lineHeight;
        const cardH = Math.ceil(lastBaselineY - cursorY + Math.round(cardFont * 0.32) + padBottom);

        svg
          .append('rect')
          .attr('x', cardX)
          .attr('y', cursorY)
          .attr('width', cardW)
          .attr('height', cardH)
          .attr('rx', 5)
          .attr('fill', cardFill);
        svg
          .append('rect')
          .attr('x', cardX)
          .attr('y', cursorY)
          .attr('width', 5)
          .attr('height', cardH)
          .attr('rx', 2)
          .attr('fill', accentFill);

        const dateText = svg
          .append('text')
          .attr('x', textX)
          .attr('y', dateFirstY)
          .attr('font-size', cardFont)
          .attr('font-weight', 700)
          .attr('fill', '#243e34');
        dateLines.forEach((value, i) =>
          dateText
            .append('tspan')
            .attr('x', textX)
            .attr('dy', i ? lineHeight : 0)
            .text(value),
        );

        const titleText = svg
          .append('text')
          .attr('x', textX)
          .attr('y', titleFirstY)
          .attr('font-size', cardFont)
          .attr('fill', '#243e34');
        titleLines.forEach((value, i) =>
          titleText
            .append('tspan')
            .attr('x', textX)
            .attr('dy', i ? lineHeight : 0)
            .text(value),
        );

        cursorY += cardH + cardGap;
      }

      const totalHeight = Math.max(300, Math.ceil(cursorY + 6));
      const heightPx = `${totalHeight}px`;
      if (stage.style.height !== heightPx) stage.style.height = heightPx;
      svg.attr('viewBox', `0 0 ${width} ${totalHeight}`).attr('height', totalHeight);

      explanation.textContent = entry.explanation;
      modeButtons
        ?.querySelectorAll('button')
        .forEach((button, index) =>
          button.setAttribute('aria-pressed', String(currentMode === (index === 0 ? 'calendar' : 'labels'))),
        );
      Object.assign(host.dataset, { selectedYear: currentYear, evidenceView: currentMode });
    },
    signal,
  );
  yearSlider = slider(controls, {
    label: 'Calendar year',
    min: 2008,
    max: 2012,
    step: 1,
    value: state.year,
    signal,
    onChange: (value) => {
      state.year = value;
      redraw();
    },
  });
  modeButtons = buttons(
    controls,
    [
      {
        label: 'Calendar events',
        action: () => {
          state.mode = 'calendar';
          redraw();
        },
      },
      {
        label: 'Evidence labels',
        action: () => {
          state.mode = 'labels';
          redraw();
        },
      },
    ],
    signal,
  );
  redraw();
  return () => {};
}
