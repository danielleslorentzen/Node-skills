# Node-Skills

A Path of Exile-inspired skill tree visualization and progression tracker. Build and navigate interactive skill trees rendered on an HTML canvas, with persistent progress tracking.

![Stack](https://img.shields.io/badge/TypeScript-5.3-blue) ![Express](https://img.shields.io/badge/Express-4.18-green) ![Vite](https://img.shields.io/badge/Vite-5.0-purple)

## Features

- **Interactive canvas renderer** — pan, zoom, and click to unlock nodes
- **Force-directed layout** — nodes automatically arrange into a readable graph
- **Skill progression** — unlock skills by traversing the tree from a start node
- **Respec support** — de-allocate leaf nodes to reroute your build
- **Search & filter** — find nodes by name or description
- **Persistent progress** — progress saved to disk between sessions
- **Extensible** — add new skill trees by dropping a JSON file in `data/`

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install & Run

```bash
npm install
npm run dev
```

Open **http://localhost:4311** in your browser. The API server runs on port 4310 and is proxied automatically.

Both ports are defined in `src/shared/ports.ts` and can be overridden with the `CLIENT_PORT` and `PORT` environment variables. They sit off the usual 3000/5173 defaults so the project doesn't collide with other Node apps on the same machine.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start both API server and Vite dev server |
| `npm run build` | Compile TypeScript and bundle the client |
| `npm test` | Run all tests (Vitest) |
| `npm run test:watch` | Run tests in watch mode |

## Project Structure

```
Node-skills/
├── src/
│   ├── client/                 # Vite frontend (vanilla TypeScript, no framework)
│   │   ├── main.ts             # App initialization and event handling
│   │   ├── api.ts              # Fetch wrapper for the REST API
│   │   ├── state.ts            # Reactive global state
│   │   ├── renderer/
│   │   │   ├── canvas.ts       # SkillTreeCanvas — render loop, camera, hit testing
│   │   │   ├── layout.ts       # Force-directed graph layout algorithm
│   │   │   ├── nodes.ts        # Node drawing (circles, triangles, hexagons)
│   │   │   ├── edges.ts        # Edge drawing
│   │   │   └── animation.ts    # Unlock animations
│   │   └── ui/
│   │       ├── detail-panel.ts # Node detail sidebar
│   │       ├── progress-bar.ts # Unlocked node counter
│   │       └── search.ts       # Search input and filtering
│   ├── server/                 # Express API (port 4310)
│   │   ├── index.ts            # Server setup
│   │   ├── routes/             # trees, progress, search
│   │   ├── services/           # Business logic
│   │   └── store/              # JSON file persistence
│   └── shared/
│       └── types.ts            # Shared TypeScript interfaces
├── data/
│   ├── cooking.json            # Example skill tree (30 nodes, 5 categories)
│   ├── woodworking.json        # Second example (14 nodes, 3 categories)
│   ├── norwegian.json          # Top 100 Norwegian words (100 nodes, 7 categories)
│   └── progress.json           # Persisted user progress
└── tests/
    └── services/               # 13 unit tests (Vitest)
```

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/trees` | List all available skill trees |
| GET | `/api/trees/:id` | Get full tree definition |
| GET | `/api/progress/:treeId` | Get tree + progress + computed node states |
| POST | `/api/progress/:treeId/unlock` | Unlock a node `{ nodeId }` |
| POST | `/api/progress/:treeId/respec` | Remove a leaf node `{ nodeId }` |
| POST | `/api/progress/:treeId/reset` | Reset all progress |
| GET | `/api/search/:id/search?q=` | Search nodes by label or description |

## Skill Tree Data Format

Trees are defined as JSON files in the `data/` directory. Drop a file in at
`data/<id>.json` and restart the server — it is picked up automatically, appears
in the tree picker, and gets its own independent progress record.

Select a tree with the `?tree=<id>` query parameter (e.g.
`http://localhost:4311/?tree=woodworking`). With no parameter, the first
available tree opens. The picker in the top-left appears once more than one
dataset exists.

```json
{
  "id": "cooking",
  "name": "Cooking Fundamentals",
  "description": "...",
  "startNodeId": "kitchen-safety",
  "categories": [
    { "id": "foundations", "label": "Foundations", "color": "#4a9eff" }
  ],
  "nodes": [
    {
      "id": "kitchen-safety",
      "label": "Kitchen Safety",
      "description": "Fundamental safety practices in the kitchen.",
      "tier": "basic",
      "category": "foundations"
    }
  ]
}
```

Every node's `category` must match a `categories[].id`, and `startNodeId` must
match a node `id`. Nodes carry no explicit prerequisites — there is no `edges`
field, and progression is expressed by tier and category rather than by links.

### Included datasets

| Tree | Nodes | Categories | Notes |
|---|---|---|---|
| `cooking` | 30 | 5 | Kitchen skills, from safety to world cuisines |
| `woodworking` | 14 | 3 | Shop safety, joinery, finishing |
| `norwegian` | 100 | 7 | The 100 most frequent Norwegian Bokmål words |

The Norwegian tree is generated from the sibling
[WordList_NO](../WordList_NO) project's `output/norwegian_words.json`, taking
`rank` 1–100. Words are grouped by grammatical role, and each category's own
frequency ordering is split into thirds to assign tiers — so every category
reads from its most common words at the centre outward to its least common.

Note that the source list's `pos` field is unreliable for high-frequency
homographs (20 of the top 100 are mis-tagged — `i` as the letter I rather than
the preposition, `får` as *sheep* rather than *gets*), so categories were
assigned by the word's actual function rather than by that field.

### Validation

Datasets are validated on load. The server prints any problems at startup, and
the client shows them in a banner, because both failure modes are otherwise
invisible: an unknown `tier` means the node is never drawn, and an unknown
`category` silently places the node in another category's sector.

```
Tree "broken": 5 error(s), 2 warning(s)
  [error] duplicate-node-id: Duplicate node id "n1"
  [error] unknown-tier: Node "n2" has tier "legendary" — expected one of basic, notable, keystone. It will not be drawn.
  [error] unknown-category: Node "n3" references category "nope", which the tree does not define. It will be placed in the wrong sector.
  [warning] empty-category: Category "unused" has no nodes — it will render as an empty sector
```

Errors mean something renders incorrectly or not at all; warnings mean the tree
is valid but probably not what the author intended. Invalid trees are still
served and drawn — validation reports, it does not block. The rules live in
`src/shared/validate.ts`.

### Node Tiers

The three tiers are fixed and known to the renderer. They set both the node's
shape and its distance from the center.

| Tier | Shape | Radius | Placement |
|---|---|---|---|
| `basic` | Filled circle | 14px | Innermost band |
| `notable` | Ring with inner disc | 22px | Middle band |
| `keystone` | Hexagon | 30px | Outermost band |

### Node States

A node is either `learned` or `unlearned` — there are no prerequisites, so any
node can be learned at any time.

- **Learned** — filled in the category color, with a glow
- **Unlearned** — dark fill with a grey outline

## Architecture Notes

- **Canvas rendering** — no DOM manipulation for the graph; pure 2D canvas with high-DPI support
- **Concentric layout** — each category owns an angular sector; nodes advance
  outward by tier. Ring radii are derived from the node counts rather than
  hardcoded, so a tier holding more nodes than fit on one arc spills onto
  additional sub-rings, and rings push outward until neighbouring nodes clear
  each other. `computeRingLayout` returns the geometry it used, and the canvas
  draws its sector wedges and ring guides from that, so guides cannot drift out
  of sync with node placement
- **Dataset-agnostic** — the server, layout, and renderer are parameterized by
  tree id and derive everything from the JSON. Verified against 1–24 categories
  and 5–210 nodes
- **No frontend framework** — vanilla TypeScript with a simple `subscribe()`-based state pattern

## Troubleshooting

**Canvas is blank:**
```bash
npx kill-port 4310 4311
npm run dev
```
A stale server still holding port 4310 is the usual cause. The Vite client uses
`strictPort`, so if 4311 is taken it fails outright rather than quietly moving to
another port and leaving you on a stale tab.

**Tests failing:** Ensure `data/` directory exists. Tests mock file I/O but the directory must be present for imports to resolve.
