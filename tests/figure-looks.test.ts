import assert from 'node:assert/strict';
import { test } from 'vite-plus/test';
import { looks } from '../interactive/three/looks/catalogue';
import { settings } from '../interactive/three/looks/settings';
import { PANELS } from '../interactive/three/looks/shaders';

const themes = ['light', 'dark'] as const;
/** Every value in a look's settings, with the names that lead to it. */
const values = (item: unknown, path: string): [string, unknown][] =>
  item && typeof item === 'object'
    ? Object.entries(item).flatMap(([name, value]) => values(value, `${path}.${name}`))
    : [[path, item]];

test('the settings of every look can be drawn in both colour themes', () => {
  for (const { id } of looks)
    for (const theme of themes) {
      const look = settings[id](theme);
      const where = `${id} (${theme})`;
      assert.ok(look.studio.panels.length <= PANELS, `${where} has more light panels than the shader reads`);
      for (const [path, value] of values(look, where)) {
        if (typeof value === 'number') assert.ok(Number.isFinite(value), path);
        // The only word that is not a colour says whether the picture is light or dark.
        else if (!path.endsWith('.tone')) assert.match(String(value), /^#[\da-f]{6}$/, path);
      }
    }
});
