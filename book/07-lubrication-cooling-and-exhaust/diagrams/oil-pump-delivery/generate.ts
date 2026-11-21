import { readFile, writeFile } from 'node:fs/promises';

const mapPoint = (x: number, y: number) => [(x * 0.68 - 71.6).toFixed(1), (y * 0.68 - 49.6).toFixed(1)] as const;

// A second composition of the same authored section, not differently shaped gears.
for (let i = 0; i < 2; i++) {
  const source = await readFile(new URL(`../../images/oil-overlap-${i}.svg`, import.meta.url), 'utf8');
  const dot1 = source.match(/<path d="M91 302L([\d.]+) ([\d.]+)"[^>]*\/>/);
  const dot3 = source.match(/<path d="M681 258L([\d.]+) ([\d.]+)"[^>]*\/>/);
  if (!dot1 || !dot3) throw Error(`Missing source callout anchors in oil-overlap-${i}.svg`);
  const [x1, y1] = mapPoint(Number(dot1[1]), Number(dot1[2]));
  const [x3, y3] = mapPoint(Number(dot3[1]), Number(dot3[2]));
  const content = source
    .slice(source.indexOf('>') + 1, source.lastIndexOf('</svg>'))
    .replace(/<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>/g, '')
    .replace(/<text\b[\s\S]*?<\/text>/g, (text) =>
      /data-motion-label|Active tooth width|>2<\/text>/.test(text) ? text : '',
    )
    // Remove clipped/replaced leaders so badges 1 and 3 have one state-accurate leader each.
    .replace(/<path d="M37 169H100L134 218"[^>]*\/>/g, '')
    .replace(/<path d="M363 161V183"[^>]*\/>/g, '')
    .replace(/<path d="M91 302L[\d.]+ [\d.]+"[^>]*\/>/g, '')
    .replace(/<circle cx="91" cy="302"[^>]*\/>/g, '')
    .replace(/<path d="M681 258L[\d.]+ [\d.]+"[^>]*\/>/g, '')
    .replace(/<circle cx="681" cy="258"[^>]*\/>/g, '');
  // Use a clipped group, so the book's responsive SVG rule cannot resize an
  // embedded SVG viewport and expose content outside the selected section.
  const detail = `<defs><clipPath id="oil-detail-clip"><rect x="10" y="75" width="340" height="243"/></clipPath></defs><g clip-path="url(#oil-detail-clip)"><g transform="translate(-71.6 -49.6) scale(.68)">${content}</g></g>
  <g fill="white" stroke="#176b53" stroke-width="1.5"><path d="M35 200L${x1} ${y1}M295 122L${x3} ${y3}" fill="none"/><circle cx="35" cy="200" r="12"/><circle cx="295" cy="122" r="12"/></g><g fill="#176b53" font-family="Arial,sans-serif" font-size="16" text-anchor="middle" dominant-baseline="central"><text x="35" y="200">1</text><text x="295" y="122">3</text></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="515" viewBox="0 0 360 515" role="img" aria-labelledby="title desc">
<title id="title">${i ? 'Less' : 'More'} gear overlap</title><desc id="desc">Both gears remain mechanically driven. A hydraulic pressure difference moves the lower gear and its pistons axially, changing engaged width and spring compression. Cropped enlargement of the same schematic section.</desc>
<rect width="360" height="515" fill="white"/>${detail}
<g font-family="Arial,sans-serif" fill="#243e34" font-size="16">
<text x="16" y="29" font-size="23" font-weight="bold">${i ? 'Less' : 'More'} overlap</text>
<text x="16" y="53">Both gears still turn.</text>
<text x="176" y="72" font-size="14" text-anchor="middle">Fixed gear</text>
<text x="16" y="349">1 Control piston · 2 Sliding gear</text>
<text x="16" y="375">3 Spring piston and spring</text>
<text x="16" y="415" fill="#ad622d">DME → valve → pressure difference</text>
<text x="16" y="445">Pump pressure and regulated pressure</text>
<text x="16" y="469">act on opposite sides of the assembly.</text>
<text x="16" y="501" fill="#526b5d">Housing, passages and travel illustrative.</text>
</g></svg>`;
  await writeFile(new URL(`../../images/oil-overlap-narrow-${i}.svg`, import.meta.url), svg);
}
