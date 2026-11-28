import { scaleLinear } from 'd3';
import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel } from '../../../../interactive/ui.ts';

const variants = [
  {
    id: 'boxster',
    label: '2.9',
    title: 'Boxster 2.9',
    ps: 255,
    kw: 188,
    torque: '290 Nm',
    capacity: '2.9 litres',
    injection: 'Multipoint injection',
    roof: 'Powered fabric roof',
    detail:
      'The reference ordinary 2010 model. Its engine injects fuel into the inlet ports; the S uses direct injection. Six-speed manual standard, seven-speed PDK optional.',
  },
  {
    id: 's',
    label: 'S',
    title: 'Boxster S',
    ps: 310,
    kw: 228,
    torque: '360 Nm',
    capacity: '3.4 litres',
    injection: 'Direct fuel injection',
    roof: 'Powered fabric roof',
    detail:
      'The ordinary 2010 S has a larger 3.4-litre engine and 310 PS. It remains a separate engine variant with the ordinary powered roof. Six-speed manual standard, seven-speed PDK optional.',
  },
  {
    id: 'spyder',
    label: 'Spyder',
    title: 'Boxster Spyder',
    ps: 320,
    kw: 235,
    torque: '370 Nm',
    capacity: '3.4 litres',
    injection: 'Direct fuel injection',
    roof: 'Two-piece manual roof',
    detail:
      'Porsche’s November 2009 Dutch announcement scheduled this lightweight production derivative’s market launch for February 2010. Its sunshield and weather protector replace the ordinary powered folding hood; its body and chassis also differ. Six-speed manual standard, seven-speed PDK optional.',
  },
  {
    id: 'black',
    label: 'Black Edition',
    title: 'Boxster S Black Edition',
    ps: 320,
    kw: 235,
    torque: '370 Nm',
    capacity: '3.4 litres',
    injection: 'Direct fuel injection',
    roof: 'Powered fabric roof',
    detail:
      'Porsche’s February 2011 Dutch announcement listed availability from March 2011: 987 cars, a black colour theme and additional equipment. It retains the ordinary powered-roof concept. Six-speed manual standard, seven-speed PDK optional.',
  },
] as const;

type Variant = (typeof variants)[number];
type FeatureKey = 'capacity' | 'torque' | 'injection' | 'roof';

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { variant: 'boxster' });
  if (!variants.some((variant) => variant.id === state.variant)) state.variant = 'boxster';
  const { stage, controls, explanation } = panel(host, {
    title: 'Compare a relative with the 2.9',
    description:
      'Choose a variant. The 2010 2.9 stays visible as the reference for power, engine capacity, peak torque, fuel injection and roof.',
    note: 'Published European peak engine output and torque; both bars use a 320 PS scale. Power alone does not measure acceleration or handling. Special derivatives are comparisons, not the specification of the reference 2010 2.9.',
  });
  stage.style.height = '216px';
  const comparison = document.createElement('table');
  comparison.style.cssText =
    'display:table;width:100%;max-width:100%;overflow:visible;table-layout:fixed;border-collapse:collapse;font-size:16px;line-height:1.35;margin:0 0 4px;white-space:normal';
  comparison.setAttribute('aria-label', 'Engine, torque and roof compared with the reference 2010 Boxster 2.9');
  const header = comparison.createTHead().insertRow();
  const selectedCells: { cell: HTMLTableCellElement; key: FeatureKey }[] = [];
  for (const [index, label] of ['Feature', 'Reference · 2010 2.9', 'Selected'].entries()) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    cell.style.cssText = `text-align:left;vertical-align:top;padding:10px 8px 12px 0;border-bottom:0;font-size:15px;white-space:normal;width:${index === 0 ? 28 : 36}%`;
    header.append(cell);
  }
  const selectedHeading = header.lastElementChild!;
  const body = comparison.createTBody();
  const featureRows: readonly [FeatureKey, string][] = [
    ['capacity', 'Capacity'],
    ['torque', 'Peak torque'],
    ['injection', 'Fuel injection'],
    ['roof', 'Roof'],
  ];
  for (const [key, label] of featureRows) {
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    heading.style.cssText =
      'text-align:left;vertical-align:top;padding:10px 8px 10px 0;border-top:1px solid #c7d2ca;border-bottom:0;font-size:15px;font-weight:600;white-space:normal';
    row.append(heading);
    for (const variant of [variants[0], null] as (Variant | null)[]) {
      const cell = row.insertCell();
      cell.style.cssText =
        'vertical-align:top;padding:10px 8px 10px 0;border-top:1px solid #c7d2ca;border-bottom:0;overflow-wrap:break-word;white-space:normal';
      if (variant) cell.textContent = variant[key];
      else selectedCells.push({ cell, key });
    }
  }
  stage.after(comparison);
  let row: HTMLDivElement;
  const redraw = svgDiagram(
    stage,
    'Selected Boxster variant compared with the 255 PS reference 2.9',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const chartHeight = 216;
      svg.attr('viewBox', `0 0 ${width} ${chartHeight}`).attr('height', chartHeight);
      const selected = variants.find((variant) => variant.id === state.variant) ?? variants[0];
      const difference = selected.ps - 255;
      svg.attr('aria-label', `${selected.title} peak engine output compared with the reference 2010 Boxster 2.9`);
      svg.append('title').text(`${selected.title}: ${selected.kw} kW / ${selected.ps} PS`);
      svg
        .append('desc')
        .text(
          'Both bars start at zero and share a maximum of 320 PS with ticks at 0, 100, 200, 300 and 320 PS. Reference: 188 kW / 255 PS, 290 Nm. Engine capacity, peak torque, fuel injection and roof are compared in the table below.',
        );
      const compact = width < 360;
      const padL = 16;
      const padR = compact ? 52 : 64;
      const barW = Math.max(180, width - padL - padR);
      const power = scaleLinear([0, 320], [0, barW]);
      const text = (x: number, y: number, value: string | number, size = 18, colour = '#243e34') =>
        svg.append('text').attr('x', x).attr('y', y).attr('font-size', size).attr('fill', colour).text(value);

      text(padL, 30, selected.title, compact ? 20 : 24).attr('font-weight', 700);

      // Subtle vertical gridlines and axis
      const axisY = 176;
      for (const tick of [100, 200, 300]) {
        const tx = padL + power(tick);
        svg
          .append('line')
          .attr('x1', tx)
          .attr('x2', tx)
          .attr('y1', 72)
          .attr('y2', axisY)
          .attr('stroke', '#dce4de')
          .attr('stroke-width', 1);
      }

      const bar = (y: number, value: number, colour: string) => {
        svg
          .append('rect')
          .attr('x', padL)
          .attr('y', y)
          .attr('width', barW)
          .attr('height', 20)
          .attr('rx', 3)
          .attr('fill', '#e4eae5');
        svg
          .append('rect')
          .attr('x', padL)
          .attr('y', y)
          .attr('width', power(value))
          .attr('height', 20)
          .attr('rx', 3)
          .attr('fill', colour);
      };

      const labelSize = compact ? 15 : 17;
      text(padL, 64, 'Reference · 188 kW / 255 PS', labelSize, '#425b4f');
      bar(74, 255, '#83978a');

      text(padL, 126, `Selected · ${selected.kw} kW / ${selected.ps} PS`, labelSize, '#243e34').attr(
        'font-weight',
        600,
      );
      if (difference > 0) {
        const badgeText = `+${difference} PS`;
        const badgeW = compact ? 52 : 62;
        const badgeX = width - 12 - badgeW;
        svg
          .append('rect')
          .attr('x', badgeX)
          .attr('y', 107)
          .attr('width', badgeW)
          .attr('height', 24)
          .attr('rx', 12)
          .attr('fill', '#dcebe3');
        text(badgeX + badgeW / 2, 124, badgeText, compact ? 13 : 14, '#176b53')
          .attr('text-anchor', 'middle')
          .attr('font-weight', 700);
      }
      bar(136, selected.ps, '#176b53');

      // Vertical dashed reference line dropping from the 255 PS bar end across the comparison bar
      const refX = padL + power(255);
      svg
        .append('line')
        .attr('x1', refX)
        .attr('x2', refX)
        .attr('y1', 72)
        .attr('y2', axisY)
        .attr('stroke', '#243e34')
        .attr('stroke-width', 1.6)
        .attr('stroke-dasharray', '4 3')
        .attr('opacity', 0.72);

      // Axis baseline and ticks at 0, 100, 200, 300, 320 PS
      svg
        .append('line')
        .attr('x1', padL)
        .attr('x2', padL + barW)
        .attr('y1', axisY)
        .attr('y2', axisY)
        .attr('stroke', '#8c9f93')
        .attr('stroke-width', 1.5);
      const tickFont = compact ? 13 : 15;
      for (const tick of [0, 100, 200, 300, 320]) {
        const tx = padL + power(tick);
        svg
          .append('line')
          .attr('x1', tx)
          .attr('x2', tx)
          .attr('y1', axisY)
          .attr('y2', axisY + 6)
          .attr('stroke', '#8c9f93')
          .attr('stroke-width', 1.5);
      }
      text(padL, 201, '0', tickFont, '#536c5d');
      text(padL + power(100), 201, '100', tickFont, '#536c5d').attr('text-anchor', 'middle');
      text(padL + power(200), 201, '200', tickFont, '#536c5d').attr('text-anchor', 'middle');
      text(padL + power(300) + (compact ? 2 : 0), 201, '300', tickFont, '#536c5d').attr(
        'text-anchor',
        compact ? 'end' : 'middle',
      );
      text(padL + barW + 3, 201, '320 PS', tickFont, '#243e34').attr('font-weight', 600);

      selectedHeading.textContent = `Selected · ${selected.id === 'boxster' ? '2.9' : selected.title.replace('Boxster ', '')}`;
      for (const { cell, key } of selectedCells) cell.textContent = selected[key];
      const injection =
        selected.id === 'boxster'
          ? ''
          : ' Direct injection delivers fuel into the cylinders rather than the 2.9’s inlet ports.';
      explanation.textContent = `${selected.detail}${injection} Published power difference from the reference: ${difference === 0 ? '0 PS' : `+${difference} PS`}.`;
      host.dataset.familyVariant = selected.id;
      host.dataset.familyPowerPs = String(selected.ps);
      row
        ?.querySelectorAll('button')
        .forEach((button, index) => button.setAttribute('aria-pressed', String(variants[index].id === selected.id)));
    },
    signal,
  );
  row = buttons(
    controls,
    variants.map((variant) => ({
      label: variant.label,
      action: () => {
        state.variant = variant.id;
        redraw();
      },
    })),
    signal,
  );
  redraw();
  return () => {};
}
