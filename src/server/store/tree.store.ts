import fs from 'fs';
import path from 'path';
import { SkillTree } from '@shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');

/** Load a single tree by ID from data/{id}.json */
export function loadTree(treeId: string): SkillTree | null {
  const filePath = path.join(DATA_DIR, `${treeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as SkillTree;
}

/** List all available tree IDs + names by scanning data/*.json */
export function listTrees(): Array<{ id: string; name: string; description: string }> {
  if (!fs.existsSync(DATA_DIR)) return [];
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json') && f !== 'progress.json');
  return files.map(f => {
    const raw = fs.readFileSync(path.join(DATA_DIR, f), 'utf-8');
    const tree = JSON.parse(raw) as SkillTree;
    return { id: tree.id, name: tree.name, description: tree.description };
  });
}
