import assert from 'node:assert/strict';
import { test } from 'vite-plus/test';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { placeMarker } from '../interactive/three/marker-layout';
import {
  layoutPosterBadges,
  POSTER_BADGE_RADIUS,
  POSTER_ENDPOINT_CLEARANCE,
  POSTER_LEADER_CLEARANCE,
  segmentDistance,
  type Point,
} from '../scripts/poster-badge-layout';

test('a component badge leaves room for the title in a focused phone view', () => {
  const title = { left: 12, top: 12, right: 197, bottom: 50 };
  const point = placeMarker({ x: 73, y: 73 }, 342, 340, [], title);
  assert.ok(point);
  const nearestX = Math.max(title.left, Math.min(point.x, title.right));
  const nearestY = Math.max(title.top, Math.min(point.y, title.bottom));
  assert.ok(Math.hypot(point.x - nearestX, point.y - nearestY) >= 16);
});

test('a wide title and clustered targets retain separate badges inside a small phone canvas', () => {
  const points: { x: number; y: number }[] = [];
  const title = { left: 12, top: 12, right: 268, bottom: 100 };
  for (let i = 0; i < 10; i++) {
    const point = placeMarker({ x: 50 + i * 3, y: 35 }, 280, 340, points, title);
    assert.ok(point, 'The available canvas has room for all ten badges');
    assert.ok(point.x >= 14 && point.x <= 266 && point.y >= 116 && point.y <= 326);
    for (const other of points) assert.ok(Math.hypot(point.x - other.x, point.y - other.y) >= 28);
    points.push(point);
  }
});

test('an unavailable label position does not silently fall back over an occupied area', () => {
  assert.equal(placeMarker({ x: 40, y: 40 }, 100, 100, [], { left: 0, top: 0, right: 100, bottom: 100 }), undefined);
});

test('poster badges reserve every leader endpoint and keep clear of other leaders', () => {
  // A tight cluster, as in the electrical poster where badge 4 used to hide leader 8's endpoint.
  const anchors: Point[] = [
    { x: 300, y: 200 },
    { x: 318, y: 214 },
    { x: 292, y: 232 },
    { x: 330, y: 186 },
    { x: 306, y: 248 },
    { x: 340, y: 230 },
    { x: 284, y: 176 },
    { x: 322, y: 172 },
  ];
  const badges = layoutPosterBadges(anchors);
  for (const [i, badge] of badges.entries()) {
    for (const anchor of anchors)
      assert.ok(Math.hypot(badge.x - anchor.x, badge.y - anchor.y) >= POSTER_ENDPOINT_CLEARANCE);
    for (const [j, other] of badges.entries()) {
      if (i === j) continue;
      assert.ok(Math.hypot(badge.x - other.x, badge.y - other.y) >= 2 * POSTER_BADGE_RADIUS);
      assert.ok(segmentDistance(badge, anchors[j]!, other) >= POSTER_LEADER_CLEARANCE);
    }
  }
});

test('generated component posters never cover a leader endpoint or another leader with a badge', async () => {
  const book = resolve(import.meta.dirname, '../book');
  let checked = 0;
  for (const chapter of await readdir(book)) {
    const diagrams = join(book, chapter, 'diagrams');
    for (const id of await readdir(diagrams).catch(() => [])) {
      // Procedural component tours own a model.ts; their posters come from render-component-posters.
      const model = await readFile(join(diagrams, id, 'model.ts'), 'utf8').catch(() => '');
      if (!model.includes('export function createAssembly')) continue;
      const svg = await readFile(join(diagrams, id, 'poster.svg'), 'utf8');
      const leaders = [
        ...svg.matchAll(/<path d="M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)" stroke="#526159" stroke-width="1.5"\/>/g),
      ].map((m) => ({ from: { x: Number(m[1]), y: Number(m[2]) }, to: { x: Number(m[3]), y: Number(m[4]) } }));
      const badges = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="16" fill="#34443e"/g)].map((m) => ({
        x: Number(m[1]),
        y: Number(m[2]),
      }));
      assert.ok(badges.length > 0 && badges.length === leaders.length, `${id} pairs each badge with a leader`);
      for (const [i, badge] of badges.entries())
        for (const [j, leader] of leaders.entries()) {
          // Endpoint dot radius 2.5 plus a 1 px margin; other leaders need 1 px clear of the badge.
          const endpoint = Math.hypot(badge.x - leader.from.x, badge.y - leader.from.y);
          assert.ok(endpoint >= POSTER_BADGE_RADIUS + 3.5, `${id}: badge ${i + 1} covers endpoint ${j + 1}`);
          if (i !== j)
            assert.ok(
              segmentDistance(badge, leader.from, leader.to) >= POSTER_BADGE_RADIUS + 1,
              `${id}: badge ${i + 1} covers leader ${j + 1}`,
            );
        }
      checked++;
    }
  }
  assert.equal(checked, 14);
});
