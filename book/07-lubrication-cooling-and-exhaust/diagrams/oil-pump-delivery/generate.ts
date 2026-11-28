import { readFile, writeFile } from 'node:fs/promises';

const SCALE = 0.61;
const TX = -64.5;
const TY = -31.0;
const mapPoint = (x: number, y: number) => [(x * SCALE + TX).toFixed(1), (y * SCALE + TY).toFixed(1)] as const;

// A second composition of the same authored section, not differently shaped gears.
for (let i = 0; i < 2; i++) {
  const source = await readFile(new URL(`../../images/oil-overlap-${i}.svg`, import.meta.url), 'utf8');
  const anchor = (badge: number) => {
    const match = source.match(
      new RegExp(`<path data-badge-leader="${badge}" d="M[\\d.]+ [\\d.]+L([\\d.]+) ([\\d.]+)"[^>]*\\/>`),
    );
    if (!match) throw Error(`Missing source callout anchor ${badge} in oil-overlap-${i}.svg`);
    return mapPoint(Number(match[1]), Number(match[2]));
  };
  const [x1, y1] = anchor(1);
  const [x2, y2] = anchor(2);
  const [x3, y3] = anchor(3);

  const content = source
    .slice(source.indexOf('>') + 1, source.lastIndexOf('</svg>'))
    .replace(/<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>/g, '')
    .replace(/<g\b[^>]*\bdata-wide-(?:only|badges)="true"[^>]*>[\s\S]*?<\/g>/g, '')
    .replace(/<text\b[\s\S]*?<\/text>/g, (text) => (/data-motion-label|Active tooth width/.test(text) ? text : ''));

  const [leftPortX, portY] = mapPoint(164, 347);
  const [rightPortX] = mapPoint(646, 347);
  const rightColor = i ? '#4f7c66' : '#176b53';
  const portStubs = `<g fill="none" stroke-width="3.5" stroke-linecap="butt">
    <path d="M14 ${portY}H${leftPortX}" stroke="#2c7895"/>
    <path d="M${rightPortX} ${portY}H346" stroke="${rightColor}"/>
  </g>
  <rect x="12" y="${(Number(portY) - 4).toFixed(1)}" width="3" height="8" rx="1" fill="#2c7895"/>
  <rect x="345" y="${(Number(portY) - 4).toFixed(1)}" width="3" height="8" rx="1" fill="${rightColor}"/>`;

  const badges = `<g fill="none" stroke="#176b53" stroke-width="1.6"><path d="M76 98L${x1} ${y1}M278 276L${x2} ${y2}M284 112L${x3} ${y3}"/></g>
  <g fill="#176b53"><circle cx="${x1}" cy="${y1}" r="3"/><circle cx="${x2}" cy="${y2}" r="3"/><circle cx="${x3}" cy="${y3}" r="3"/></g>
  <g fill="white" stroke="#176b53" stroke-width="1.6"><circle cx="76" cy="98" r="11.5"/><circle cx="278" cy="276" r="11.5"/><circle cx="284" cy="112" r="11.5"/></g>
  <g fill="#176b53" font-family="Arial,sans-serif" font-size="15" font-weight="600" text-anchor="middle" dominant-baseline="central"><text x="76" y="98">1</text><text x="278" y="276">2</text><text x="284" y="112">3</text></g>`;

  // Use a clipped group, so the book's responsive SVG rule cannot resize an
  // embedded SVG viewport and expose content outside the selected section.
  const detail = `<defs><clipPath id="oil-detail-clip"><rect x="10" y="80" width="340" height="226"/></clipPath></defs><g clip-path="url(#oil-detail-clip)"><g transform="translate(${TX} ${TY}) scale(${SCALE})">${content}</g></g>${portStubs}${badges}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="515" viewBox="0 0 360 515" role="img" aria-labelledby="title desc">
<title id="title">${i ? 'Less' : 'More'} gear overlap</title><desc id="desc">Both gears remain mechanically driven. A hydraulic pressure difference between pump pressure and valve-regulated pressure moves the lower gear and its pistons axially against the spring seated on the right bore end wall, changing engaged tooth width. Cropped enlargement of the same schematic section.</desc>
<rect width="360" height="515" fill="white"/>${detail}
<g font-family="Arial,sans-serif" fill="#243e34" font-size="16">
<text x="16" y="29" font-size="23" font-weight="bold">${i ? 'Less' : 'More'} overlap</text>
<text x="16" y="52" font-size="14.5" fill="#466153">${i ? 'Regulated pressure drops · gear slides right' : 'Higher regulated pressure + spring hold left'}</text>
<text x="12" y="73" font-size="12.5" fill="#465f52">Chain drive</text>
<path d="M23 77V91" fill="none" stroke="#82988b" stroke-width="1.5"/>
<text x="157" y="73" font-size="14" font-weight="600" fill="#176b53" text-anchor="middle">Fixed gear</text>
<text x="14" y="226" font-size="12.5" font-weight="600" fill="#2c7895">Pump</text>
<text x="14" y="244" font-size="12.5" font-weight="600" fill="#2c7895">pressure →</text>
<text x="346" y="226" font-size="12.5" font-weight="600" fill="${rightColor}" text-anchor="end">${i ? 'Regulated →' : '← Regulated'}</text>
<text x="346" y="244" font-size="12" fill="${rightColor}" text-anchor="end">${i ? '(reduced)' : '(higher)'}</text>
<line x1="16" y1="316" x2="344" y2="316" stroke="#d6dfd9" stroke-width="1"/>
<text x="16" y="342">1 Control piston · 2 Sliding gear</text>
<text x="16" y="368">3 Spring piston and spring</text>
<text x="16" y="406" font-size="15.5" font-weight="600" fill="#a9632a">DME → valve → regulated pressure</text>
<text x="16" y="434" font-size="15.5">Pump pressure and regulated pressure</text>
<text x="16" y="458" font-size="15.5">act on opposite sides of the assembly.</text>
<text x="16" y="492" font-size="14.5" fill="#526b5d">Housing, passages and travel illustrative.</text>
</g></svg>`;
  await writeFile(new URL(`../../images/oil-overlap-narrow-${i}.svg`, import.meta.url), svg);
}
