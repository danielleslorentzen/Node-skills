import fs from 'fs';
import path from 'path';
import { UserProgress } from '@shared/types.js';

const PROGRESS_FILE = path.resolve(process.cwd(), 'data', 'progress.json');

type ProgressMap = Record<string, UserProgress>;

function readAll(): ProgressMap {
  if (!fs.existsSync(PROGRESS_FILE)) return {};
  const raw = fs.readFileSync(PROGRESS_FILE, 'utf-8');
  return JSON.parse(raw) as ProgressMap;
}

function writeAll(data: ProgressMap): void {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

/** Get progress for a tree, returning a default if none exists */
export function getProgress(treeId: string): UserProgress {
  const all = readAll();
  return all[treeId] ?? { treeId, unlockedNodeIds: [] };
}

/** Overwrite progress for a tree */
export function saveProgress(progress: UserProgress): void {
  const all = readAll();
  all[progress.treeId] = progress;
  writeAll(all);
}

/** Delete progress for a tree */
export function resetProgress(treeId: string): void {
  const all = readAll();
  delete all[treeId];
  writeAll(all);
}
