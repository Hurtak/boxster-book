import { readFile, writeFile } from 'node:fs/promises';

// Phone compositions of the three authored intake states. The photo-guided
// assembly is reused unchanged at a reduced scale; callouts, flap sections and
// labels are redrawn natively so their text stays readable in a narrow column.
const WIDTH = 360;
const SCALE = 336 / 720;
const SOURCE_LEFT = 40;
const SOURCE_TOP = 95;
const states = ['Low range', 'Above 3,800 rpm', 'Above 5,500 rpm'] as const;
const stages = ['Idle and low speed', 'Mid-range stage', 'Upper-range stage'] as const;
const summaries = [
  'Both held closed by vacuum',
  'Distribution vented; tuning closed',
  'Both vented; both passages open',
] as const;

const parse = (source: string, name: string) => {
  const start = source.indexOf('<g stroke="#2c4337"');
  const end = source.indexOf('</g><g font-family="Arial,sans-serif" fill="#243e34"><text x="449"');
  if (start < 0 || end < 0) throw Error(`Unexpected intake assembly markup in ${name}`);
  const callouts: { badge: [number, number]; target: [number, number]; number: string }[] = [];
  const assembly = `${source.slice(start, end)}</g>`.replace(
    /<path d="M[\d.]+ [\d.]+L[\d.]+ [\d.]+" stroke="#82998a"[^>]*\/><circle cx="([\d.]+)" cy="([\d.]+)" r="4"[^>]*\/><circle cx="([\d.]+)" cy="([\d.]+)" r="18"[^>]*\/><text[^>]*>(\d)<\/text>/g,
    (_, tx: string, ty: string, bx: string, by: string, number: string) => {
      callouts.push({ target: [Number(tx), Number(ty)], badge: [Number(bx), Number(by)], number });
      return '';
    },
  );
  if (callouts.length !== 4) throw Error(`Expected four intake callouts in ${name}`);
  const flap = (kind: string) => {
    const match = source.match(new RegExp(`<g data-flap="${kind}" data-open="(true|false)">`));
    if (!match) throw Error(`Missing ${kind} flap in ${name}`);
    return match[1] === 'true';
  };
  return { assembly, callouts, distribution: flap('distribution'), tuning: flap('tuning') };
};

const map = ([x, y]: readonly [number, number], top: number) =>
  [(x - SOURCE_LEFT) * SCALE + 12, (y - SOURCE_TOP) * SCALE + top] as const;
const f = (value: number) => value.toFixed(1);

const assemblyAt = (source: ReturnType<typeof parse>, top: number) => {
  const translateX = 12 - SOURCE_LEFT * SCALE;
  const translateY = top - SOURCE_TOP * SCALE;
  const leaders = source.callouts
    .map(({ badge, target }) => {
      const [bx, by] = map(badge, top);
      const [tx, ty] = map(target, top);
      return `<path d="M${f(bx)} ${f(by)}L${f(tx)} ${f(ty)}"/>`;
    })
    .join('');
  const dots = source.callouts
    .map(({ target }) => {
      const [tx, ty] = map(target, top);
      return `<circle cx="${f(tx)}" cy="${f(ty)}" r="3"/>`;
    })
    .join('');
  const badges = source.callouts
    .map(({ badge, number }) => {
      const [bx, by] = map(badge, top);
      return `<circle cx="${f(bx)}" cy="${f(by)}" r="12" fill="#fff" stroke="#176b53" stroke-width="1.6"/><text x="${f(bx)}" y="${f(by + 5.5)}" text-anchor="middle" font-size="15" font-weight="600" fill="#176b53">${number}</text>`;
    })
    .join('');
  const [labelX, labelY] = map([426, 488], top);
  return `<g transform="translate(${f(translateX)} ${f(translateY)}) scale(${SCALE.toFixed(4)})">${source.assembly}</g>
<g fill="none" stroke="#82998a" stroke-width="1.4">${leaders}</g><g fill="#176b53">${dots}</g>
<g font-family="Arial,sans-serif">${badges}</g>
<text x="${f(labelX)}" y="${f(labelY)}" font-family="Arial,sans-serif" font-size="14" fill="#243e34">From throttle</text>`;
};

// The same passage, wall and flap shapes as the wide frames' enlarged sections.
const passage = (cx: number, cy: number, open: boolean, scale: number) =>
  `<g transform="translate(${f(cx)} ${f(cy)}) scale(${scale})" stroke-linejoin="round">
<rect x="-96" y="-24" width="192" height="48" fill="#e7eeea"/>
<rect x="-96" y="-36" width="192" height="12" rx="2" fill="#b4c8b9" stroke="#2c4337" stroke-width="2.2"/>
<rect x="-96" y="24" width="192" height="12" rx="2" fill="#b4c8b9" stroke="#2c4337" stroke-width="2.2"/>
<path d="M-96 -24V24 M96 -24V24" stroke="#8aa394" stroke-width="2" stroke-dasharray="5 4" fill="none"/>
${
  open
    ? '<path d="M-80 -14H80" stroke="#2c7895" stroke-width="3.2" fill="none" marker-end="url(#air-arrow)"/><path d="M80 14H-80" stroke="#2c7895" stroke-width="3.2" fill="none" marker-end="url(#air-arrow)"/><rect x="-26" y="-3" width="52" height="6" rx="3" fill="#176b53"/><circle r="5" fill="#fff" stroke="#176b53" stroke-width="2.5"/>'
    : '<rect x="-4" y="-23" width="8" height="46" rx="2" fill="#d5ad85" stroke="#a9632a" stroke-width="2.5"/><circle r="5.5" fill="#a9632a" stroke="#6f3f19" stroke-width="1.5"/>'
}
</g>`;
const stateWord = (open: boolean) =>
  `<tspan fill="${open ? '#176b53' : '#a9632a'}" font-weight="700">${open ? 'OPEN' : 'CLOSED'}</tspan>`;

const flapRow = (top: number, kind: 'distribution' | 'tuning', open: boolean) => {
  const cy = top + 58;
  return `<g data-flap="${kind}" data-open="${open}" font-family="Arial,sans-serif">
<text x="16" y="${top + 18}" font-size="17" font-weight="600" fill="#243e34">${kind === 'distribution' ? 'Distribution flap' : 'Tuning flap'}</text>
<text x="344" y="${top + 18}" text-anchor="end" font-size="17">${stateWord(open)}</text>
${passage(180, cy, open, 0.85)}
<text x="90" y="${cy + 5}" text-anchor="end" font-size="15" fill="#526b5d">Bank 1–3</text>
<text x="270" y="${cy + 5}" font-size="15" fill="#526b5d">Bank 4–6</text>
<text x="180" y="${top + 112}" text-anchor="middle" font-size="14.5" fill="#526b5d">${open ? 'Actuator vented' : 'Vacuum applied'}</text>
</g>`;
};

const marker =
  '<defs><marker id="air-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#2c7895"/></marker></defs>';
const parsed = await Promise.all(
  states.map(async (_, i) => {
    const name = `intake-state-${i}.svg`;
    return parse(await readFile(new URL(`../../images/${name}`, import.meta.url), 'utf8'), name);
  }),
);

for (const [i, source] of parsed.entries()) {
  const height = 600;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-labelledby="title desc">
<title id="title">Photo-guided 2.9 intake assembly — ${states[i]}</title>
<desc id="desc">Narrow composition of the same photo-guided intake assembly, with callouts 1 centre distributor, 2 three-runner bank modules, 3 oval sleeves and clamps and 4 vacuum units. Below it, enlarged longitudinal bank-to-bank flap sections show distribution ${source.distribution ? 'open' : 'closed'} and tuning ${source.tuning ? 'open' : 'closed'}. Internal routes and dimensions are illustrative.</desc>
${marker}
<rect width="${WIDTH}" height="${height}" fill="#fff"/>
<g font-family="Arial,sans-serif" fill="#243e34"><text x="16" y="29" font-size="23" font-weight="600">${states[i]}</text><text x="16" y="51" font-size="14.5" fill="#526b5d">Photo-guided assembly · enlarged flap sections</text></g>
${assemblyAt(source, 64)}
<line x1="16" y1="266" x2="344" y2="266" stroke="#d6dfd9"/>
<text x="16" y="291" font-family="Arial,sans-serif" font-size="15" font-weight="600" fill="#243e34">Flap sections · bank ↔ bank cutaways</text>
${flapRow(304, 'distribution', source.distribution)}
${flapRow(432, 'tuning', source.tuning)}
<text x="16" y="584" font-family="Arial,sans-serif" font-size="13.5" fill="#526b5d">Internal routes and dimensions are illustrative.</text>
</svg>
`;
  await writeFile(new URL(`../../images/intake-state-narrow-${i}.svg`, import.meta.url), svg);
}

// Static phone poster: the assembly and key, then all three states as rows.
const key = ['Centre distributor', 'Three-runner bank modules', 'Oval sleeves and clamps', 'Vacuum units and valves']
  .map(
    (label, i) =>
      `<circle cx="28" cy="${318 + i * 24}" r="10" fill="#fff" stroke="#176b53" stroke-width="1.6"/><text x="28" y="${323 + i * 24}" text-anchor="middle" font-size="13" font-weight="600" fill="#176b53">${i + 1}</text><text x="46" y="${323 + i * 24}" font-size="15">${label}</text>`,
  )
  .join('');
const stateBlocks = parsed
  .map((source, i) => {
    const top = 436 + i * 156;
    const cell = (cx: number, label: string, open: boolean) =>
      `<text x="${cx}" y="${top + 50}" text-anchor="middle" font-size="14.5" font-weight="600" fill="#243e34">${label}</text>${passage(cx, top + 76, open, 0.6)}<text x="${cx}" y="${top + 116}" text-anchor="middle" font-size="14.5">${stateWord(open)}</text>`;
    return `<g data-poster-state="${i}" font-family="Arial,sans-serif">
<rect x="12" y="${top}" width="336" height="146" rx="6" fill="#f9faf8" stroke="#c7d5cb" stroke-width="1.4"/>
<text x="24" y="${top + 24}" font-size="17" font-weight="600" fill="#243e34">${states[i]}</text>
<text x="336" y="${top + 24}" text-anchor="end" font-size="14" fill="#526b5d">${stages[i]}</text>
${cell(96, 'Distribution', source.distribution)}
${cell(264, 'Tuning', source.tuning)}
<text x="180" y="${top + 137}" text-anchor="middle" font-size="14" fill="#526b5d">${summaries[i]}</text>
</g>`;
  })
  .join('\n');
const posterHeight = 436 + 3 * 156 + 52;
const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${posterHeight}" viewBox="0 0 ${WIDTH} ${posterHeight}" role="img" aria-labelledby="title desc">
<title id="title">2010 Boxster 2.9 resonance intake assembly and all three flap states</title>
<desc id="desc">Narrow composition of the photo-guided 2.9 intake assembly with numbered key: 1 centre distributor, 2 three-runner bank modules, 3 oval sleeves and clamps, 4 vacuum units. Below the key, three rows compare the published switching states using longitudinal bank-to-bank flap cutaways: low range has both flaps closed by vacuum; above 3,800 rpm opens the distribution flap while the tuning flap stays closed; above 5,500 rpm opens both flaps. Internal cutaway routes and dimensions are illustrative.</desc>
${marker}
<rect width="${WIDTH}" height="${posterHeight}" fill="#fff"/>
<g font-family="Arial,sans-serif" fill="#243e34"><text x="16" y="30" font-size="21" font-weight="600">Two flaps change the intake</text><text x="16" y="56" font-size="21" font-weight="600">connections</text><text x="16" y="78" font-size="14" fill="#526b5d">2010 Boxster 2.9 · photo-guided assembly</text></g>
${assemblyAt(parsed[0]!, 92)}
<g font-family="Arial,sans-serif" fill="#243e34">${key}</g>
<text x="16" y="424" font-family="Arial,sans-serif" font-size="15" font-weight="600" fill="#243e34">Switching states · bank ↔ bank cutaways</text>
${stateBlocks}
<text x="16" y="${posterHeight - 30}" font-family="Arial,sans-serif" font-size="13.5" fill="#526b5d">Visible proportions follow part photographs;</text>
<text x="16" y="${posterHeight - 12}" font-family="Arial,sans-serif" font-size="13.5" fill="#526b5d">internal cutaways and axes are illustrative.</text>
</svg>
`;
await writeFile(new URL('./poster-narrow.svg', import.meta.url), poster);
