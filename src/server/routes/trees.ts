import { Router } from 'express';
import * as treeService from '../services/tree.service.js';

const router = Router();

/** GET /api/trees — list all available skill trees */
router.get('/', (_req, res) => {
  res.json(treeService.listTrees());
});

/** GET /api/trees/:id — get full tree definition */
router.get('/:id', (req, res) => {
  const tree = treeService.getTree(req.params.id);
  if (!tree) {
    res.status(404).json({ error: `Tree "${req.params.id}" not found` });
    return;
  }
  res.json(tree);
});

export default router;
