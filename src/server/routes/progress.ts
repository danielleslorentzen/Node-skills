import { Router } from 'express';
import * as treeService from '../services/tree.service.js';
import * as progressService from '../services/progress.service.js';

const router = Router();

function loadTreeOrFail(treeId: string, res: any) {
  const tree = treeService.getTree(treeId);
  if (!tree) {
    res.status(404).json({ error: `Tree "${treeId}" not found` });
    return null;
  }
  return tree;
}

/** GET /api/progress/:treeId — get progress with computed node states */
router.get('/:treeId', (req, res) => {
  const tree = loadTreeOrFail(req.params.treeId, res);
  if (!tree) return;

  const progress = progressService.getProgress(tree);
  const nodeStates = progressService.computeNodeStates(tree, progress);
  const issues = treeService.getTreeIssues(tree);
  res.json({ tree, progress, nodeStates, issues });
});

/** POST /api/progress/:treeId/unlock — unlock a node */
router.post('/:treeId/unlock', (req, res) => {
  const tree = loadTreeOrFail(req.params.treeId, res);
  if (!tree) return;

  const { nodeId } = req.body;
  if (!nodeId) {
    res.status(400).json({ error: 'Missing nodeId in request body' });
    return;
  }

  const error = progressService.unlockNode(tree, nodeId);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const progress = progressService.getProgress(tree);
  const nodeStates = progressService.computeNodeStates(tree, progress);
  res.json({ progress, nodeStates });
});

/** POST /api/progress/:treeId/respec — de-allocate a leaf node */
router.post('/:treeId/respec', (req, res) => {
  const tree = loadTreeOrFail(req.params.treeId, res);
  if (!tree) return;

  const { nodeId } = req.body;
  if (!nodeId) {
    res.status(400).json({ error: 'Missing nodeId in request body' });
    return;
  }

  const error = progressService.respecNode(tree, nodeId);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const progress = progressService.getProgress(tree);
  const nodeStates = progressService.computeNodeStates(tree, progress);
  res.json({ progress, nodeStates });
});

/** POST /api/progress/:treeId/reset — reset all progress */
router.post('/:treeId/reset', (req, res) => {
  const tree = loadTreeOrFail(req.params.treeId, res);
  if (!tree) return;

  progressService.resetProgress(tree);
  const progress = progressService.getProgress(tree);
  const nodeStates = progressService.computeNodeStates(tree, progress);
  res.json({ progress, nodeStates });
});

export default router;
