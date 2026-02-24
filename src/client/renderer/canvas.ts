import type { SkillTree, SkillNode, NodeState, Category } from '@shared/types.js';
import { drawEdges } from './edges.js';
import { drawNodes, TIER_RADIUS } from './nodes.js';
import { drawAnimations } from './animation.js';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export type NodeEventCallback = (nodeId: string | null) => void;

export class SkillTreeCanvas {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  camera: Camera = { x: 0, y: 0, zoom: 1 };

  // Data (set externally via setData)
  private tree: SkillTree | null = null;
  private positions: Record<string, { x: number; y: number }> = {};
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
    positions: Record<string, { x: number; y: number }>,
    nodeStates: Record<string, NodeState>,
  ) {
    this.tree = tree;
    this.positions = positions;
    this.nodeStates = nodeStates;
    this.categoryMap = {};
    for (const cat of tree.categories) this.categoryMap[cat.id] = cat;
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
    for (const node of this.tree.nodes) {
      const p = this.positions[node.id];
      if (!p) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }

    const padding = 80;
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

    // Edges (behind)
    drawEdges(ctx, this.tree.edges, this.positions, this.nodeStates, this.searchMatchIds);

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
