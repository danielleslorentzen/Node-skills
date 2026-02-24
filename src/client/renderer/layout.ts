import type { SkillTree } from '@shared/types.js';

interface LayoutNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  category: string;
}

/**
 * Force-directed layout algorithm.
 *
 * Places nodes by category into radial sectors, then runs a spring-electric
 * simulation to find a balanced layout.  Returns world-space positions.
 */
export function computeLayout(
  tree: SkillTree,
  seed: number = 42,
): Record<string, { x: number; y: number }> {
  // Deterministic pseudo-random (mulberry32)
  let s = seed | 0;
  function rand(): number {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Assign each category an angular sector
  const categories = [...new Set(tree.nodes.map(n => n.category))];
  const catAngle: Record<string, number> = {};
  categories.forEach((cat, i) => {
    catAngle[cat] = (2 * Math.PI * i) / categories.length - Math.PI / 2;
  });

  // Initialise node positions: start node at center, others in their sector
  const layoutNodes: LayoutNode[] = tree.nodes.map(node => {
    if (node.id === tree.startNodeId) {
      return { id: node.id, x: 0, y: 0, vx: 0, vy: 0, category: node.category };
    }
    const angle = catAngle[node.category];
    const r = 150 + rand() * 100;
    return {
      id: node.id,
      x: Math.cos(angle) * r + (rand() - 0.5) * 80,
      y: Math.sin(angle) * r + (rand() - 0.5) * 80,
      vx: 0,
      vy: 0,
      category: node.category,
    };
  });

  const nodeMap = new Map(layoutNodes.map(n => [n.id, n]));

  // Simulation parameters
  const ITERATIONS = 400;
  const REPULSION = 6000;
  const SPRING_LENGTH = 120;
  const SPRING_K = 0.04;
  const DAMPING = 0.88;
  const CATEGORY_PULL = 0.008;
  const CENTER_GRAVITY = 0.002;

  for (let iter = 0; iter < ITERATIONS; iter++) {
    const temp = 1 - iter / ITERATIONS; // cooling schedule

    // --- Repulsion (all pairs) ---
    for (let i = 0; i < layoutNodes.length; i++) {
      for (let j = i + 1; j < layoutNodes.length; j++) {
        const a = layoutNodes[i];
        const b = layoutNodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy || 1;
        const dist = Math.sqrt(distSq);
        const force = (REPULSION * temp) / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;
      }
    }

    // --- Spring attraction (edges) ---
    for (const edge of tree.edges) {
      const a = nodeMap.get(edge.source)!;
      const b = nodeMap.get(edge.target)!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const displacement = dist - SPRING_LENGTH;
      const force = displacement * SPRING_K * temp;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    // --- Category clustering ---
    const catCentroids: Record<string, { sx: number; sy: number; n: number }> = {};
    for (const n of layoutNodes) {
      const c = catCentroids[n.category] ??= { sx: 0, sy: 0, n: 0 };
      c.sx += n.x;
      c.sy += n.y;
      c.n++;
    }
    for (const n of layoutNodes) {
      const c = catCentroids[n.category];
      const cx = c.sx / c.n;
      const cy = c.sy / c.n;
      n.vx += (cx - n.x) * CATEGORY_PULL * temp;
      n.vy += (cy - n.y) * CATEGORY_PULL * temp;
    }

    // --- Center gravity ---
    for (const n of layoutNodes) {
      n.vx -= n.x * CENTER_GRAVITY * temp;
      n.vy -= n.y * CENTER_GRAVITY * temp;
    }

    // --- Integrate ---
    for (const n of layoutNodes) {
      n.vx *= DAMPING;
      n.vy *= DAMPING;
      n.x += n.vx;
      n.y += n.vy;
    }
  }

  const positions: Record<string, { x: number; y: number }> = {};
  for (const n of layoutNodes) {
    positions[n.id] = { x: Math.round(n.x * 10) / 10, y: Math.round(n.y * 10) / 10 };
  }
  return positions;
}
