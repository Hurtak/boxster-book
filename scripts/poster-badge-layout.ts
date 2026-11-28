export interface Point {
  x: number;
  y: number;
}

export const POSTER_BADGE_RADIUS = 16;
const BADGE_SPACING = 38;
// A badge must not hide any leader's endpoint dot (radius 2.5) or the leader
// itself; another part's leader must not pass underneath a badge.
export const POSTER_ENDPOINT_CLEARANCE = 24;
export const POSTER_LEADER_CLEARANCE = 19;
const MARGIN = 18;

const OFFSETS = [
  [0, -28],
  [-38, -22],
  [38, -22],
  [-40, 24],
  [40, 24],
  [0, 38],
  [-64, -36],
  [64, -36],
  [-64, 36],
  [64, 36],
  [-78, 0],
  [78, 0],
  [0, -58],
  [0, 58],
] as const;

export function segmentDistance(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length)) : 0;
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

// Place numbered badges in part order. Strict placement reserves every leader
// endpoint and keeps badges and leaders apart; progressively relaxed passes are
// used only when a dense assembly leaves no strict position on the canvas.
export function layoutPosterBadges(anchors: readonly Point[], width = 600, height = 400): Point[] {
  const badges: Point[] = [];
  for (const anchor of anchors) {
    const inBounds = ({ x, y }: Point) => x >= MARGIN && x <= width - MARGIN && y >= MARGIN && y <= height - MARGIN;
    const spaced = (point: Point) =>
      badges.every((badge) => Math.hypot(point.x - badge.x, point.y - badge.y) >= BADGE_SPACING);
    const clearOfEndpoints = (point: Point) =>
      anchors.every((other) => Math.hypot(point.x - other.x, point.y - other.y) >= POSTER_ENDPOINT_CLEARANCE);
    const clearOfLeaders = (point: Point) =>
      badges.every(
        (badge, other) =>
          segmentDistance(point, anchors[other]!, badge) >= POSTER_LEADER_CLEARANCE &&
          segmentDistance(badge, anchor, point) >= POSTER_LEADER_CLEARANCE,
      );
    const tiers = [
      (point: Point) => inBounds(point) && spaced(point) && clearOfEndpoints(point) && clearOfLeaders(point),
      (point: Point) => inBounds(point) && spaced(point) && clearOfEndpoints(point),
      (point: Point) => inBounds(point) && spaced(point),
    ];
    let chosen: Point | undefined;
    for (const free of tiers) {
      chosen = OFFSETS.map(([dx, dy]) => ({ x: anchor.x + dx, y: anchor.y + dy })).find(free);
      if (chosen) break;
      let bestDistance = Infinity;
      for (let y = 20; y <= height - 20; y += 12)
        for (let x = 20; x <= width - 20; x += 12) {
          const distance = (x - anchor.x) ** 2 + (y - anchor.y) ** 2;
          if (distance < bestDistance && free({ x, y })) {
            chosen = { x, y };
            bestDistance = distance;
          }
        }
      if (chosen) break;
    }
    badges.push(
      chosen ?? {
        x: Math.max(MARGIN, Math.min(width - MARGIN, anchor.x)),
        y: Math.max(MARGIN, Math.min(height - MARGIN, anchor.y)),
      },
    );
  }
  return badges;
}
