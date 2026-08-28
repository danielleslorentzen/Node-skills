import type { SkillTree, NodeTier } from '@shared/types.js';

export interface Point {
  x: number;
  y: number;
}

/** A tier's radial band — used for the arc backgrounds behind the nodes */
export interface TierBand {
  tier: NodeTier;
  inner: number;
  outer: number;
}

/** One category's angular slice of the circle */
export interface Sector {
  categoryId: string;
  start: number;
  end: number;
  center: number;
}

/** Everything the renderer needs to draw guides that match the node placement */
export interface LayoutGeometry {
  /** Radius of every ring, innermost first */
  ringRadii: number[];
  bands: TierBand[];
  sectors: Sector[];
  /** Distance from origin to the outermost ring */
  maxRadius: number;
}

export interface TreeLayout {
  positions: Record<string, Point>;
  geometry: LayoutGeometry;
}

/** Tiers ordered from inner (beginner) to outer (advanced) */
const TIER_ORDER: NodeTier[] = ['basic', 'notable', 'keystone'];

/** Radius of the innermost ring — leaves the center clear for the start node */
const FIRST_RING = 170;
/** Radial distance between sub-rings within the same tier */
const RING_STEP = 104;
/** Extra radial distance when stepping up to the next tier */
const BAND_GAP = 118;
/** Preferred world-space distance between neighbouring nodes in a category */
const TARGET_ARC_GAP = 118;
/** Minimum world-space distance across a boundary between two categories */
const MIN_BOUNDARY_GAP = 96;
/** Fraction of a category's sector actually used, leaving gaps between categories */
const SECTOR_FILL = 0.84;
/** Nodes beyond this count in one tier of one category spill onto another sub-ring */
const MAX_PER_RING = 3;

/** Split `n` items across `rings`, giving the extras to the roomier outer rings */
function ringSizes(n: number, rings: number): number[] {
  const base = Math.floor(n / rings);
  const remainder = n % rings;
  return Array.from({ length: rings }, (_, i) => base + (i >= rings - remainder ? 1 : 0));
}

/**
 * Concentric category layout.
 *
 * Each category owns an equal angular sector. Within a sector, nodes advance
 * outward by tier: basics near the center, then notables, then keystones. A
 * tier holding more nodes than fit on one arc spills onto additional sub-rings,
 * and every ring's radius is pushed out far enough that neighbouring nodes stay
 * at least MIN_ARC_GAP apart. The start node sits at the center.
 */
export function computeRingLayout(tree: SkillTree): TreeLayout {
  const positions: Record<string, Point> = {};
  positions[tree.startNodeId] = { x: 0, y: 0 };

  const categoryIds = tree.categories.map(c => c.id);
  const numCats = categoryIds.length || 1;
  const sectorAngle = (2 * Math.PI) / numCats;
  const usable = sectorAngle * SECTOR_FILL;

  // Each category's sector starts at the top (-π/2) and proceeds clockwise
  const sectors: Sector[] = categoryIds.map((categoryId, i) => {
    const start = (2 * Math.PI * i) / numCats - Math.PI / 2;
    return { categoryId, start, end: start + sectorAngle, center: start + sectorAngle / 2 };
  });
  const sectorCenter: Record<string, number> = {};
  for (const s of sectors) sectorCenter[s.categoryId] = s.center;

  // Group non-start nodes by tier → category, preserving authoring order
  const grouped: Record<string, Record<string, string[]>> = {};
  for (const tier of TIER_ORDER) grouped[tier] = {};
  for (const node of tree.nodes) {
    if (node.id === tree.startNodeId) continue;
    const tierGroup = grouped[node.tier];
    if (!tierGroup) continue;
    (tierGroup[node.category] ??= []).push(node.id);
  }

  // Chop each category's nodes into sub-rings, tier by tier, and record the
  // busiest ring so we know how much room each one needs.
  interface RingPlan {
    tier: NodeTier;
    /** categoryId → node ids on this ring, in order */
    byCategory: Record<string, string[]>;
    maxNodes: number;
  }
  const plans: RingPlan[] = [];

  for (const tier of TIER_ORDER) {
    const byCat = grouped[tier];
    const counts = Object.values(byCat).map(ids => ids.length);
    if (counts.length === 0) continue;

    const ringCount = Math.max(1, Math.ceil(Math.max(...counts) / MAX_PER_RING));
    const tierPlans: RingPlan[] = Array.from({ length: ringCount }, () => ({
      tier,
      byCategory: {},
      maxNodes: 0,
    }));

    for (const [catId, ids] of Object.entries(byCat)) {
      let offset = 0;
      ringSizes(ids.length, ringCount).forEach((size, ringIdx) => {
        const slice = ids.slice(offset, offset + size);
        offset += size;
        if (slice.length === 0) return;
        tierPlans[ringIdx].byCategory[catId] = slice;
        tierPlans[ringIdx].maxNodes = Math.max(tierPlans[ringIdx].maxNodes, slice.length);
      });
    }

    plans.push(...tierPlans.filter(p => p.maxNodes > 0));
  }

  // Assign a radius to every ring: step outward, then push further out if the
  // busiest category on that ring needs more room. A ring's nodes sit at a
  // uniform TARGET_ARC_GAP pitch centered in the sector, so the radius has to
  // cover that whole run *and* still leave MIN_BOUNDARY_GAP before the
  // neighbouring category's run begins.
  const ringRadii: number[] = [];
  let prevRadius = 0;
  let prevTier: NodeTier | null = null;

  plans.forEach((plan, i) => {
    const step = prevTier !== null && prevTier !== plan.tier ? BAND_GAP : RING_STEP;
    let r = i === 0 ? FIRST_RING : prevRadius + step;
    const required =
      (MIN_BOUNDARY_GAP + (plan.maxNodes - 1) * TARGET_ARC_GAP) / sectorAngle;
    r = Math.max(r, required);
    ringRadii.push(r);
    prevRadius = r;
    prevTier = plan.tier;
  });

  // Place the nodes: evenly pitched and centered within the category's sector
  plans.forEach((plan, ringIdx) => {
    const r = ringRadii[ringIdx];
    for (const [catId, ids] of Object.entries(plan.byCategory)) {
      const center = sectorCenter[catId] ?? 0;
      // Never let a run spill past the sector, however tight the ring
      const pitch =
        ids.length > 1
          ? Math.min(TARGET_ARC_GAP / r, usable / (ids.length - 1))
          : 0;
      ids.forEach((id, idx) => {
        const angle = center + (idx - (ids.length - 1) / 2) * pitch;
        positions[id] = {
          x: Math.round(r * Math.cos(angle) * 10) / 10,
          y: Math.round(r * Math.sin(angle) * 10) / 10,
        };
      });
    }
  });

  // Tier bands for the background arcs: span each tier's rings, meeting their
  // neighbours halfway so the bands tile without overlapping.
  const bands: TierBand[] = [];
  for (const tier of TIER_ORDER) {
    const radii = plans
      .map((p, i) => (p.tier === tier ? ringRadii[i] : null))
      .filter((r): r is number => r !== null);
    if (radii.length === 0) continue;

    const first = radii[0];
    const last = radii[radii.length - 1];
    const prev = bands[bands.length - 1];
    const inner = prev ? prev.outer : Math.max(60, first - RING_STEP * 0.55);
    bands.push({ tier, inner, outer: last + RING_STEP * 0.55 });
  }

  return {
    positions,
    geometry: {
      ringRadii,
      bands,
      sectors,
      maxRadius: ringRadii.length ? ringRadii[ringRadii.length - 1] : 0,
    },
  };
}
