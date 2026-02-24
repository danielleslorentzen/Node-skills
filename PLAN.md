# Skill Tree Visualization Tool — Implementation Plan

## Concept

A generalized skill-tree visualization and progression tracker inspired by
Path of Exile's passive skill tree. Users define a **skill tree** (a directed
graph of learnable abilities) and track their progress through it. The tool
enforces PoE's core UX constraint: **you can only unlock a node that is
connected to an already-unlocked node**, building outward from a starting point.

The system is domain-agnostic — the same engine powers a Cooking tree, a
Language tree, a Music tree, etc. During development we use **Cooking** as the
prototype domain.

---

## Key UX Patterns (from Path of Exile)

| PoE Pattern | Our Equivalent |
|---|---|
| Connected-path allocation | Can only unlock nodes adjacent to an unlocked node |
| Node hierarchy (basic → notable → keystone) | Three tiers: **basic**, **notable**, **keystone** — visually sized differently |
| Spatial clustering ("suburbs & roads") | Skill **groups/clusters** with connector nodes between them |
| Color-coded regions | Each cluster gets a category color |
| Search & highlight | Full-text search across all nodes, matching nodes glow/highlight |
| Zoom & pan | Canvas-based viewport with zoom/pan controls |
| Respec | Ability to de-allocate nodes (leaf-first, preserving connectivity) |

---

## Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| Runtime | **Node.js 18+** | Repo name; JS everywhere |
| Language | **TypeScript** | Type safety for the graph data model |
| Backend framework | **Express** | Minimal, well-known |
| Database | **SQLite via better-sqlite3** | Zero-config, portable, good for single-user / prototype |
| Frontend rendering | **HTML Canvas + vanilla TS** | Full control over PoE-style rendering; no heavy framework needed |
| Build tool | **Vite** | Fast dev server, handles TS compilation for both client & server |
| Testing | **Vitest** | Pairs with Vite, fast |

---

## Data Model

### SkillTree (defines a domain)
```
id            UUID
name          string          "Cooking Fundamentals"
description   string
categories    Category[]      color-coded groupings
nodes         Node[]
edges         Edge[]
startNodeId   UUID            the root node (always unlocked)
```

### Node
```
id            UUID
treeId        UUID (FK)
label         string          "Knife Skills"
description   string          what this skill covers
tier          enum            "basic" | "notable" | "keystone"
category      string          maps to a Category for color
x, y          number          position on the canvas
metadata      JSON            domain-specific extras (e.g. links, resources)
```

### Edge
```
id            UUID
treeId        UUID (FK)
sourceId      UUID (FK → Node)
targetId      UUID (FK → Node)
```

### UserProgress
```
id            UUID
treeId        UUID (FK)
userId        string          simple identifier for now
unlockedNodes UUID[]          set of unlocked node IDs
```

---

## API Endpoints

### Skill Trees
```
GET    /api/trees              list all trees
POST   /api/trees              create a tree (full payload with nodes + edges)
GET    /api/trees/:id          get a tree with all nodes & edges
PUT    /api/trees/:id          update a tree
DELETE /api/trees/:id          delete a tree
```

### Progress
```
GET    /api/progress/:treeId/:userId       get user's unlocked nodes
POST   /api/progress/:treeId/:userId/unlock   unlock a node (validates adjacency)
POST   /api/progress/:treeId/:userId/respec   de-allocate a leaf node
POST   /api/progress/:treeId/:userId/reset    reset all progress
```

### Search
```
GET    /api/trees/:id/search?q=knife       returns matching node IDs
```

---

## Frontend Architecture

### Canvas Renderer
- **Viewport**: pan (click-drag) + zoom (scroll wheel) with smooth transitions
- **Node rendering**: circles sized by tier (basic=small, notable=medium, keystone=large)
  with category-based fill colors and a border glow for state
- **Edge rendering**: curved lines connecting nodes, dimmed for locked paths,
  bright for unlocked paths
- **Node states & visual cues**:
  - `unlocked` — solid fill, bright border
  - `available` — outlined, subtle pulse animation (adjacent to an unlocked node)
  - `locked` — dimmed, semi-transparent
- **Interaction**: click an `available` node → calls unlock API → animates transition
- **Search**: text input highlights matching nodes with a pulsing glow (PoE-style),
  dims everything else
- **Tooltip/detail panel**: hover a node to see description, tier, and resources

### Layout
```
┌─────────────────────────────────────────────┐
│  [Search box]              [Zoom +/-] [Reset]│
│                                              │
│          ┌──────────────────────┐            │
│          │                      │            │
│          │   Canvas viewport    │            │
│          │   (pan & zoom)       │            │
│          │                      │            │
│          └──────────────────────┘            │
│                                              │
│  ┌─────────────────────────────────────────┐ │
│  │ Detail Panel: [selected node info]      │ │
│  └─────────────────────────────────────────┘ │
│  Progress: ██████░░░░ 12/30 nodes unlocked   │
└─────────────────────────────────────────────┘
```

---

## Prototype Skill Tree: Cooking

A ~30-node tree organized into clusters:

| Cluster | Color | Example Nodes |
|---|---|---|
| **Foundations** | 🔵 Blue | *Kitchen Safety* (start), *Knife Skills*, *Mise en Place*, *Reading Recipes* |
| **Heat & Technique** | 🔴 Red | *Boiling & Blanching*, *Sautéing*, *Roasting*, *Grilling*, **Braising** (notable), **Temperature Mastery** (keystone) |
| **Flavor** | 🟢 Green | *Salt & Seasoning*, *Acid & Fat Balance*, *Herb Identification*, **Flavor Profiling** (keystone) |
| **Baking** | 🟡 Yellow | *Measuring & Ratios*, *Dough Basics*, *Pastry*, **Bread Making** (notable) |
| **World Cuisines** | 🟣 Purple | *Italian Basics*, *Asian Wok Technique*, *French Sauces*, **Fusion Cooking** (keystone) |

Connections flow outward from *Kitchen Safety* through Foundations, branching
into the other clusters — mirroring PoE's "start node → suburbs" pattern.

---

## Project Structure

```
Node-skills/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── src/
│   ├── server/
│   │   ├── index.ts              Express app entry
│   │   ├── db/
│   │   │   ├── schema.ts         SQLite table definitions
│   │   │   └── connection.ts     DB init & connection
│   │   ├── routes/
│   │   │   ├── trees.ts          skill tree CRUD
│   │   │   ├── progress.ts       user progress endpoints
│   │   │   └── search.ts         search endpoint
│   │   ├── services/
│   │   │   ├── tree.service.ts   tree business logic
│   │   │   └── progress.service.ts  unlock validation, respec logic
│   │   └── models/
│   │       └── types.ts          shared TS interfaces
│   ├── client/
│   │   ├── index.html            entry HTML
│   │   ├── main.ts               app bootstrap
│   │   ├── renderer/
│   │   │   ├── canvas.ts         core canvas setup, pan/zoom
│   │   │   ├── nodes.ts          node drawing (tier-based sizing, state colors)
│   │   │   ├── edges.ts          edge drawing (curved paths, state dimming)
│   │   │   └── animation.ts      pulse, glow, unlock transition effects
│   │   ├── ui/
│   │   │   ├── search.ts         search bar + highlight logic
│   │   │   ├── detail-panel.ts   node detail sidebar/panel
│   │   │   └── progress-bar.ts   progress indicator
│   │   ├── api.ts                fetch wrappers for backend
│   │   └── state.ts              client-side state management
│   └── shared/
│       └── types.ts              types shared between client & server
├── data/
│   └── cooking-tree.json         prototype cooking skill tree definition
├── tests/
│   ├── server/
│   │   ├── tree.service.test.ts
│   │   └── progress.service.test.ts
│   └── client/
│       └── renderer.test.ts
└── README.md                     (only if explicitly requested)
```

---

## Implementation Phases

### Phase 1 — Scaffold & Data Model
- Initialize Node project (package.json, tsconfig, vite config)
- Define shared TypeScript types
- Set up SQLite schema + connection
- Seed the Cooking prototype tree (data/cooking-tree.json)

### Phase 2 — API
- Express server with tree CRUD routes
- Progress endpoints with adjacency validation
- Search endpoint
- Unit tests for services (unlock logic, respec logic)

### Phase 3 — Canvas Renderer
- Canvas setup with pan/zoom viewport
- Node rendering (tier-based sizing, category colors, state visuals)
- Edge rendering (curved paths, state-based styling)
- Hit detection (click/hover on nodes)

### Phase 4 — Interaction & Polish
- Click-to-unlock flow (available nodes → API call → animation)
- Search bar with PoE-style highlight/dim
- Detail panel on hover/click
- Progress bar
- Unlock and glow animations

### Phase 5 — Refinement
- Respec (leaf-node de-allocation)
- Minimap or zoom-to-fit button
- Responsive layout
- Additional tests
