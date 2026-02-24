import { Router } from 'express';
import * as treeService from '../services/tree.service.js';

const router = Router();

/** GET /api/trees/:id/search?q=term — search nodes by label/description */
router.get('/:id/search', (req, res) => {
  const tree = treeService.getTree(req.params.id);
  if (!tree) {
    res.status(404).json({ error: `Tree "${req.params.id}" not found` });
    return;
  }

  const q = (req.query.q as string) ?? '';
  if (!q.trim()) {
    res.json({ matchingNodeIds: [] });
    return;
  }

  const matchingNodeIds = treeService.searchNodes(tree, q);
  res.json({ matchingNodeIds });
});

export default router;
