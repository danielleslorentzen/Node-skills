import express from 'express';
import cors from 'cors';
import treesRouter from './routes/trees.js';
import progressRouter from './routes/progress.js';
import searchRouter from './routes/search.js';
import { API_PORT } from '@shared/ports.js';
import * as treeService from './services/tree.service.js';
import { formatIssues, hasErrors } from '@shared/validate.js';

const app = express();
const PORT = API_PORT;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/trees', treesRouter);
app.use('/api/progress', progressRouter);
app.use('/api/search', searchRouter);

/**
 * Validate every dataset in data/ once at startup so a malformed tree is
 * obvious immediately, rather than silently rendering a wrong-looking graph.
 */
function reportDatasetIssues(): void {
  const trees = treeService.listTrees();
  if (trees.length === 0) {
    console.warn('No skill trees found in data/ — add a data/<id>.json to get started.');
    return;
  }

  let clean = 0;
  for (const { id } of trees) {
    const tree = treeService.getTree(id);
    if (!tree) continue;
    const issues = treeService.getTreeIssues(tree);
    if (issues.length === 0) {
      clean++;
      continue;
    }
    const report = formatIssues(id, issues);
    if (hasErrors(issues)) console.error(report);
    else console.warn(report);
  }

  console.log(`Loaded ${trees.length} tree(s): ${trees.map(t => t.id).join(', ')}` +
    (clean === trees.length ? ' — all clean' : ''));
}

app.listen(PORT, () => {
  console.log(`Skill-tree API running at http://localhost:${PORT}`);
  reportDatasetIssues();
});

export default app;
