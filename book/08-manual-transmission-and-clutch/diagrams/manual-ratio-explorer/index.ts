import { svgDiagram } from '../../../../interactive/svg.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { buttons, panel, slider } from '../../../../interactive/ui.ts';

export const manualRatios = [3.667, 2.05, 1.407, 1.133, 0.972, 0.841];
const finalDrive = 3.875;
const circumferenceM = 2.1;
const speedScaleKmh = 300;
const torqueScaleNm = 4500;
const whole = (value: number) => Math.round(value).toLocaleString('en-GB');

export function calculateManualRatio(gear: number, rpm: number, torqueNm: number) {
  // Both source ratios have three decimals: their product has at most six.
  const reduction = Number((manualRatios[gear - 1] * finalDrive).toFixed(6));
  const wheelRpm = rpm / reduction;
  return {
    reduction,
    wheelRpm,
    speedKmh: (wheelRpm * circumferenceM * 60) / 1000,
    axleTorqueNm: torqueNm * reduction,
  };
}

export function mount(host: HTMLElement, { state: saved, signal }: DiagramContext) {
  const state = initializeState(saved, { gear: 3, rpm: 3000, torqueNm: 200 });
  state.gear ??= 3;
  state.rpm ??= 3000;
  state.torqueNm ??= 200;
  const { stage, controls, explanation } = panel(host, {
    title: 'Six ratios: speed and torque',
    description:
      'Choose a forward gear and vary engine speed or input torque. A lower gear trades wheel speed for torque; ideal gearing preserves power.',
    note: '2.9 manual ratios: Porsche’s 2010 technical sheet. Fixed illustrative 2.10 m rolling circumference; clutch locked, equal wheel speeds, no slip or losses. Torque is the total after the final drive, before division between the rear wheels. These independent rpm and torque inputs are not an engine map. Road resistance and available engine power are not modelled, so calculated speed is not a top-speed prediction.',
  });
  stage.style.height = '740px';
  let gearRow: HTMLDivElement;
  const redraw = svgDiagram(
    stage,
    'Manual gear ratios comparing ideal road speed, total output torque and conserved power',
    (svg, { width }) => {
      svg.selectAll('*').remove();
      const result = calculateManualRatio(state.gear, state.rpm, state.torqueNm);
      const powerKw = (state.torqueNm * state.rpm * 2 * Math.PI) / 60 / 1000;
      svg
        .append('title')
        .text(
          `Gear ${state.gear}: ${result.speedKmh.toFixed(1)} km/h and ${whole(result.axleTorqueNm)} Nm total after the final drive`,
        );
      svg
        .append('desc')
        .text(
          `At ${whole(state.rpm)} engine rpm and ${state.torqueNm} Nm input, total reduction is ${result.reduction.toFixed(3)}. Ideal input and output power are both ${powerKw.toFixed(1)} kW. Paired bars compare ideal road speed on a fixed 0–300 km/h scale against total axle torque on a fixed 0–4,500 Nm scale using an illustrative 2.10 m rolling circumference. Clutch locked, equal wheel speeds, no slip or losses; this is not an engine map or a top-speed prediction.`,
        );
      const text = (
        x: number,
        y: number,
        value: string | number,
        size = 18,
        anchor = 'middle',
        fill = '#243d32',
        weight?: string,
      ) => {
        const node = svg
          .append('text')
          .attr('x', x)
          .attr('y', y)
          .attr('font-size', size)
          .attr('text-anchor', anchor)
          .attr('fill', fill)
          .text(value);
        if (weight) node.attr('font-weight', weight);
        return node;
      };
      const mid = width / 2;
      const narrow = width < 330;
      text(
        mid,
        26,
        `Gear ${state.gear} · ${manualRatios[state.gear - 1].toFixed(3)} : 1`,
        narrow ? 20 : 22,
        'middle',
        '#243d32',
        '700',
      );
      text(
        mid,
        51,
        `× 3.875 final drive = ${result.reduction.toFixed(3)} total`,
        narrow ? 15 : 17,
        'middle',
        '#4c6155',
      );
      text(mid, 82, 'Ideal road speed', narrow ? 15 : 16, 'middle', '#4c6155');
      text(mid, 118, `${result.speedKmh.toFixed(1)} km/h`, narrow ? 30 : 34, 'middle', '#1d5038', '700');
      text(mid, 144, `${whole(result.wheelRpm)} wheel rpm`, narrow ? 15 : 17);
      text(mid, 184, `${whole(result.axleTorqueNm)} Nm total`, narrow ? 24 : 28, 'middle', '#8f4a1c', '700');
      text(mid, 210, `after final drive · from ${state.torqueNm} Nm`, narrow ? 15 : 17, 'middle', '#4c6155');
      text(
        mid,
        246,
        `${powerKw.toFixed(1)} kW in = ${powerKw.toFixed(1)} kW out`,
        narrow ? 19 : 21,
        'middle',
        '#243d32',
        '600',
      );
      text(mid, 270, 'Ideal power is conserved', narrow ? 15 : 16, 'middle', '#4c6155');
      svg.append('line').attr('x1', 0).attr('x2', width).attr('y1', 286).attr('y2', 286).attr('stroke', '#c2cec5');

      text(
        mid,
        312,
        narrow ? 'Speed vs axle torque by gear' : 'Speed vs total axle torque by gear',
        narrow ? 15 : 19,
        'middle',
        '#243d32',
        '700',
      );
      text(
        mid,
        336,
        `${whole(state.rpm)} rpm · ${state.torqueNm} Nm · fixed scales`,
        narrow ? 14 : 16,
        'middle',
        '#4c6155',
      );

      // Compact two-series legend centered above the paired bars.
      const legendGap = narrow ? 122 : 144;
      const speedLegX = mid - legendGap + 6;
      const torqueLegX = mid + 10;
      svg
        .append('rect')
        .attr('x', speedLegX)
        .attr('y', 349)
        .attr('width', 12)
        .attr('height', 12)
        .attr('rx', 2)
        .attr('fill', '#286449');
      text(speedLegX + 17, 360, 'Speed (km/h)', narrow ? 13 : 14, 'start', '#1d5038', '600');
      svg
        .append('rect')
        .attr('x', torqueLegX)
        .attr('y', 349)
        .attr('width', 12)
        .attr('height', 12)
        .attr('rx', 2)
        .attr('fill', '#b86b35');
      text(torqueLegX + 17, 360, 'Torque (Nm)', narrow ? 13 : 14, 'start', '#8f4a1c', '600');

      const barX = narrow ? 28 : 32;
      const valuePad = 10;
      const valueReserve = narrow ? 78 : 88;
      const barWidth = Math.max(100, width - barX - valueReserve - valuePad);
      const valueX = width - valuePad;
      const chartTop = 398;
      const rowHeight = 44;
      const chartBottom = chartTop + 6 * rowHeight;

      // Fixed 0–300 km/h (top) and 0–4,500 Nm (bottom) share 3 equal divisions.
      const ticks = [0, 1, 2, 3];
      for (const step of ticks) {
        const x = barX + (barWidth * step) / 3;
        const speedTick = step * 100;
        const torqueTick = step * 1500;
        svg
          .append('line')
          .attr('x1', x)
          .attr('x2', x)
          .attr('y1', chartTop)
          .attr('y2', chartBottom)
          .attr('stroke', '#d5ded6');
        text(x, 391, String(speedTick), narrow ? 12 : 13, 'middle', '#1d5038');
        const torqueLabel =
          torqueTick === 0 ? '0' : width < 360 ? `${torqueTick / 1000}k` : torqueTick.toLocaleString('en-GB');
        text(x, chartBottom + 16, torqueLabel, narrow ? 12 : 13, 'middle', '#8f4a1c');
      }

      for (let gear = 1; gear <= 6; gear++) {
        const y = chartTop + (gear - 1) * rowHeight;
        const item = calculateManualRatio(gear, state.rpm, state.torqueNm);
        const selected = gear === state.gear;
        if (selected) {
          svg
            .append('rect')
            .attr('x', 4)
            .attr('y', y + 1)
            .attr('width', width - 8)
            .attr('height', rowHeight - 4)
            .attr('rx', 4)
            .attr('fill', '#e3ece4')
            .attr('stroke', '#b9cbbd')
            .attr('stroke-width', 1);
        }
        text(
          narrow ? 14 : 16,
          y + 26,
          String(gear),
          narrow ? 16 : 18,
          'middle',
          selected ? '#1d5038' : '#243d32',
          selected ? '700' : '400',
        );

        const speedW = Math.min(barWidth, (barWidth * item.speedKmh) / speedScaleKmh);
        const torqueW = Math.min(barWidth, (barWidth * item.axleTorqueNm) / torqueScaleNm);
        svg
          .append('rect')
          .attr('x', barX)
          .attr('y', y + 5)
          .attr('height', 14)
          .attr('width', speedW)
          .attr('rx', 2)
          .attr('fill', selected ? '#286449' : '#95b2a2');
        svg
          .append('rect')
          .attr('x', barX)
          .attr('y', y + 22)
          .attr('height', 14)
          .attr('width', torqueW)
          .attr('rx', 2)
          .attr('fill', selected ? '#b86b35' : '#d5b396');

        const valSize = narrow ? 12 : 13;
        text(
          valueX,
          y + 16,
          `${item.speedKmh.toFixed(1)} km/h`,
          valSize,
          'end',
          selected ? '#1d5038' : '#3f584b',
          selected ? '700' : '400',
        );
        text(
          valueX,
          y + 33,
          `${whole(item.axleTorqueNm)} Nm`,
          valSize,
          'end',
          selected ? '#8f4a1c' : '#734b2a',
          selected ? '700' : '400',
        );
      }

      text(mid, 706, 'Illustrative 2.10 m tyre · lossless', narrow ? 13 : 14, 'middle', '#4c6155');
      text(mid, 728, 'Ideal gearing, not a top-speed forecast', narrow ? 14 : 16, 'middle', '#243d32');

      explanation.textContent = `Gear ${state.gear}: ${state.rpm.toLocaleString('en-GB')} engine rpm ÷ (${manualRatios[state.gear - 1].toFixed(3)} × 3.875) = ${whole(result.wheelRpm)} wheel rpm. Road speed = wheel rpm × 2.10 m × 60 ÷ 1,000 = ${result.speedKmh.toFixed(1)} km/h. Total torque = ${state.torqueNm} Nm × ${result.reduction.toFixed(3)} = ${whole(result.axleTorqueNm)} Nm. Power in kW = torque × rpm × 2π ÷ 60,000: both engine input and total wheel output give ${powerKw.toFixed(1)} kW here. Change rpm to move the speed bars on the fixed 0–300 km/h scale; change torque to move the axle-torque bars on the fixed 0–4,500 Nm scale without changing speed.`;
      Object.assign(host.dataset, {
        manualGear: String(state.gear),
        engineRpm: String(state.rpm),
        engineTorqueNm: String(state.torqueNm),
        roadSpeedKmh: String(result.speedKmh),
        axleTorqueNm: String(result.axleTorqueNm),
        wheelRpm: String(result.wheelRpm),
        totalReduction: String(result.reduction),
      });
      gearRow
        ?.querySelectorAll('button')
        .forEach((button, index) => button.setAttribute('aria-pressed', String(index + 1 === state.gear)));
    },
    signal,
  );
  gearRow = buttons(
    controls,
    manualRatios.map((ratio, index) => ({
      label: `Gear ${index + 1}`,
      action: () => {
        state.gear = index + 1;
        redraw();
      },
    })),
    signal,
  );
  slider(controls, {
    label: 'Engine speed',
    min: 1000,
    max: 7000,
    step: 100,
    value: state.rpm,
    format: (value) => `${whole(value)} rpm`,
    signal,
    onChange: (value) => {
      state.rpm = value;
      redraw();
    },
  });
  slider(controls, {
    label: 'Input engine torque',
    min: 50,
    max: 290,
    step: 10,
    value: state.torqueNm,
    format: (value) => `${value} Nm`,
    signal,
    onChange: (value) => {
      state.torqueNm = value;
      redraw();
    },
  });
  redraw();
  return () => {};
}
