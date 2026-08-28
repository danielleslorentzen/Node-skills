import type { SkillTree, SkillNode, NodeState, Category } from '@shared/types.js';
import {
  drawNodes,
  TIER_RADIUS,
  LABEL_MAX_WIDTH,
  labelExtentBelow,
} from './nodes.js';
import { drawAnimations } from './animation.js';
import type { LayoutGeometry, TreeLayout } from './layout.js';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export type NodeEventCallback = (nodeId: string | null) => void;

/** Clear space between the outermost node labels and the category titles */
const CATEGORY_LABEL_GAP = 30;
/** Category title type */
const CATEGORY_FONT = "600 15px 'Segoe UI', system-ui, sans-serif";
const CATEGORY_FONT_SIZE = 15;
/**
 * Sectors pointing sideways get their title anchored by its near edge so the
 * text runs outward, away from the tree. Below this |cos| the sector is close
 * enough to vertical that centering the title reads better.
 */
const SIDEWAYS_COS = 0.3;
/** Nudge sideways titles clear of the ring they're anchored on */
const CATEGORY_TITLE_INSET = 4;

function withAlpha(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export class SkillTreeCanvas {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  camera: Camera = { x: 0, y: 0, zoom: 1 };

  // Data (set externally via setData)
  private tree: SkillTree | null = null;
  private positions: Record<string, { x: number; y: number }> = {};
  private geometry: LayoutGeometry | null = null;
  private nodeStates: Record<string, NodeState> = {};
  private categoryMap: Record<string, Category> = {};
  private searchMatchIds: Set<string> = new Set();
  private hoveredNodeId: string | null = null;

  // Callbacks
  private onClickCb: NodeEventCallback = () => {};
  private onHoverCb: NodeEventCallback = () => {};

  // Pan state
  private isPanning = false;
  private panStart = { x: 0, y: 0 };
  private camStart = { x: 0, y: 0 };

  // Render loop
  private rafId = 0;
  private running = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    this.bindEvents();
    this.start();
  }

  /* ---------- public API ---------- */

  setData(
    tree: SkillTree,
    layout: TreeLayout,
    nodeStates: Record<string, NodeState>,
  ) {
    this.tree = tree;
    this.positions = layout.positions;
    this.geometry = layout.geometry;
    this.nodeStates = nodeStates;
    this.categoryMap = {};
    for (const cat of tree.categories) this.categoryMap[cat.id] = cat;
  }

  /**
   * Radius for the ring of category titles: outside the last ring of nodes,
   * clear of however far those nodes' own labels reach.
   */
  private categoryLabelRadius(): number {
    if (!this.geometry) return 0;
    const { bands, maxRadius } = this.geometry;
    const outerTier = bands.length ? bands[bands.length - 1].tier : 'basic';
    return maxRadius + labelExtentBelow(outerTier) + CATEGORY_LABEL_GAP;
  }

  /**
   * Where each category title sits, and the box it occupies. Titles on the
   * left and right of the tree are anchored by their inner edge so their
   * width extends outward instead of back across the outermost nodes.
   */
  private categoryTitles(ctx: CanvasRenderingContext2D) {
    if (!this.geometry) return [];
    const r = this.categoryLabelRadius();
    const halfH = CATEGORY_FONT_SIZE / 2;

    const prevFont = ctx.font;
    ctx.font = CATEGORY_FONT;

    const titles = this.geometry.sectors.flatMap((sector) => {
      const cat = this.categoryMap[sector.categoryId];
      if (!cat) return [];

      const text = cat.label.toUpperCase();
      const width = ctx.measureText(text).width;
      const cos = Math.cos(sector.center);
      let x = r * cos;
      const y = r * Math.sin(sector.center);

      let align: CanvasTextAlign = 'center';
      let x0 = x - width / 2;
      if (cos > SIDEWAYS_COS) {
        align = 'left';
        x += CATEGORY_TITLE_INSET;
        x0 = x;
      } else if (cos < -SIDEWAYS_COS) {
        align = 'right';
        x -= CATEGORY_TITLE_INSET;
        x0 = x - width;
      }

      return [{
        text,
        color: cat.color,
        x,
        y,
        align,
        box: { x0, y0: y - halfH, x1: x0 + width, y1: y + halfH },
      }];
    });

    ctx.font = prevFont;
    return titles;
  }

  setNodeStates(states: Record<string, NodeState>) {
    this.nodeStates = states;
  }

  setSearchMatchIds(ids: Set<string>) {
    this.searchMatchIds = ids;
  }

  setHoveredNode(id: string | null) {
    this.hoveredNodeId = id;
  }

  onNodeClick(cb: NodeEventCallback) {
    this.onClickCb = cb;
  }

  onNodeHover(cb: NodeEventCallback) {
    this.onHoverCb = cb;
  }

  zoomToFit() {
    if (!this.tree || this.tree.nodes.length === 0) return;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const grow = (x0: number, y0: number, x1: number, y1: number) => {
      minX = Math.min(minX, x0);
      maxX = Math.max(maxX, x1);
      minY = Math.min(minY, y0);
      maxY = Math.max(maxY, y1);
    };

    // Nodes, each with the box its label can occupy underneath it
    for (const node of this.tree.nodes) {
      const p = this.positions[node.id];
      if (!p) continue;
      const r = TIER_RADIUS[node.tier];
      const half = LABEL_MAX_WIDTH / 2;
      grow(p.x - Math.max(r, half), p.y - r, p.x + Math.max(r, half), p.y + labelExtentBelow(node.tier));
    }

    // Category titles sit outside everything; measure them so the wide ones
    // (which stick out horizontally) aren't clipped at the edges.
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const title of this.categoryTitles(this.ctx)) {
      grow(title.box.x0, title.box.y0, title.box.x1, title.box.y1);
    }
    this.ctx.restore();

    const padding = 24;
    const w = (maxX - minX) + padding * 2;
    const h = (maxY - minY) + padding * 2;
    const cw = this.canvas.width / this.dpr;
    const ch = this.canvas.height / this.dpr;

    this.camera.x = (minX + maxX) / 2;
    this.camera.y = (minY + maxY) / 2;
    this.camera.zoom = Math.min(cw / w, ch / h, 2);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
  }

  /* ---------- coordinate transforms ---------- */

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const cw = this.canvas.width / this.dpr;
    const ch = this.canvas.height / this.dpr;
    return {
      x: (wx - this.camera.x) * this.camera.zoom + cw / 2,
      y: (wy - this.camera.y) * this.camera.zoom + ch / 2,
    };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const cw = this.canvas.width / this.dpr;
    const ch = this.canvas.height / this.dpr;
    return {
      x: (sx - cw / 2) / this.camera.zoom + this.camera.x,
      y: (sy - ch / 2) / this.camera.zoom + this.camera.y,
    };
  }

  /* ---------- hit testing ---------- */

  nodeAtScreen(sx: number, sy: number): string | null {
    if (!this.tree) return null;
    const world = this.screenToWorld(sx, sy);

    // Test in reverse draw order so top-drawn nodes are hit first
    for (let i = this.tree.nodes.length - 1; i >= 0; i--) {
      const node = this.tree.nodes[i];
      const pos = this.positions[node.id];
      if (!pos) continue;
      const r = TIER_RADIUS[node.tier] + 4; // slight tolerance
      const dx = world.x - pos.x;
      const dy = world.y - pos.y;
      if (dx * dx + dy * dy <= r * r) return node.id;
    }
    return null;
  }

  /* ---------- internal ---------- */

  private resize = () => {
    this.dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * this.dpr;
    this.canvas.height = rect.height * this.dpr;
  };

  private handleResize = () => {
    this.resize();
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);

    this.canvas.addEventListener('mousedown', (e) => {
      this.isPanning = true;
      this.panStart = { x: e.clientX, y: e.clientY };
      this.camStart = { x: this.camera.x, y: this.camera.y };
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isPanning) {
        const dx = e.clientX - this.panStart.x;
        const dy = e.clientY - this.panStart.y;
        this.camera.x = this.camStart.x - dx / this.camera.zoom;
        this.camera.y = this.camStart.y - dy / this.camera.zoom;
      }

      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const hit = this.nodeAtScreen(sx, sy);
      if (hit !== this.hoveredNodeId) {
        this.hoveredNodeId = hit;
        this.onHoverCb(hit);
        this.canvas.style.cursor = hit ? 'pointer' : (this.isPanning ? 'grabbing' : 'grab');
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (this.isPanning) {
        const dx = Math.abs(e.clientX - this.panStart.x);
        const dy = Math.abs(e.clientY - this.panStart.y);
        // Only treat as click if barely moved
        if (dx < 4 && dy < 4) {
          const rect = this.canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const hit = this.nodeAtScreen(sx, sy);
          this.onClickCb(hit);
        }
      }
      this.isPanning = false;
      if (!this.hoveredNodeId) {
        this.canvas.style.cursor = 'grab';
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const worldBefore = this.screenToWorld(sx, sy);

      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.camera.zoom = Math.max(0.15, Math.min(4, this.camera.zoom * factor));

      const worldAfter = this.screenToWorld(sx, sy);
      this.camera.x -= worldAfter.x - worldBefore.x;
      this.camera.y -= worldAfter.y - worldBefore.y;
    }, { passive: false });
  }

  private start() {
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  /**
   * Draw the category sectors: a soft colored wedge per category × tier band,
   * faint ring guides, and the category name outside the outermost ring.
   * All radii come from the layout so the guides always match the nodes.
   */
  private drawArcBackgrounds(ctx: CanvasRenderingContext2D) {
    if (!this.tree || !this.geometry) return;

    const { bands, sectors, ringRadii, maxRadius } = this.geometry;
    if (sectors.length === 0) return;

    const sectorAngle = sectors[0].end - sectors[0].start;
    const inset = sectorAngle * 0.08;

    for (const sector of sectors) {
      const cat = this.categoryMap[sector.categoryId];
      if (!cat) continue;

      const arcStart = sector.start + inset;
      const arcEnd = sector.end - inset;

      // Tier bands get progressively stronger toward the outside, so the
      // advanced end of each category reads as the "deeper" part of the tree.
      bands.forEach((band, i) => {
        ctx.beginPath();
        ctx.arc(0, 0, band.outer, arcStart, arcEnd);
        ctx.arc(0, 0, band.inner, arcEnd, arcStart, true);
        ctx.closePath();
        ctx.fillStyle = withAlpha(cat.color, 0.04 + i * 0.022);
        ctx.fill();
      });

      // Sector divider running out along the category's leading edge
      const outer = bands.length ? bands[bands.length - 1].outer : maxRadius;
      const inner = bands.length ? bands[0].inner : 0;
      ctx.beginPath();
      ctx.moveTo(inner * Math.cos(sector.start), inner * Math.sin(sector.start));
      ctx.lineTo(outer * Math.cos(sector.start), outer * Math.sin(sector.start));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Faint concentric ring guides, one per ring of nodes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (const r of ringRadii) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    this.drawCategoryLabels(ctx);
  }

  /** Category names ringing the outside of the tree, in each category's color */
  private drawCategoryLabels(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.font = CATEGORY_FONT;
    ctx.textBaseline = 'middle';

    for (const title of this.categoryTitles(ctx)) {
      ctx.textAlign = title.align;
      ctx.fillStyle = withAlpha(title.color, 0.72);
      ctx.fillText(title.text, title.x, title.y);
    }
    ctx.restore();
  }

  private render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, w, h);

    // Subtle radial gradient in center
    const grd = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.5);
    grd.addColorStop(0, 'rgba(20, 28, 50, 0.4)');
    grd.addColorStop(1, 'rgba(6, 8, 13, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    if (!this.tree) return;

    // Apply camera transform (DPR + camera)
    const cw = w / this.dpr;
    const ch = h / this.dpr;
    ctx.setTransform(
      this.dpr * this.camera.zoom, 0,
      0, this.dpr * this.camera.zoom,
      this.dpr * (cw / 2 - this.camera.x * this.camera.zoom),
      this.dpr * (ch / 2 - this.camera.y * this.camera.zoom),
    );

    const time = performance.now() / 1000;

    // Arc backgrounds (behind everything)
    this.drawArcBackgrounds(ctx);

    // Animations (behind nodes)
    const catColor = (id: string) => {
      const node = this.tree!.nodes.find(n => n.id === id);
      return this.categoryMap[node?.category ?? '']?.color ?? '#fff';
    };
    drawAnimations(ctx, this.positions, time, catColor);

    // Nodes
    drawNodes(
      ctx,
      this.tree.nodes,
      this.positions,
      this.nodeStates,
      this.categoryMap,
      time,
      this.searchMatchIds,
      this.hoveredNodeId,
      this.camera.zoom,
    );
  }
}
