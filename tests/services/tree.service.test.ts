import { describe, it, expect } from 'vitest';
import type { SkillTree } from '@shared/types.js';
import { buildAdjacency, searchNodes } from '../../src/server/services/tree.service.js';

function makeTree(): SkillTree {
  return {
    id: 'test',
    name: 'Test',
    description: '',
    startNodeId: 'A',
    categories: [],
    nodes: [
      { id: 'A', label: 'Knife Skills', description: 'Cutting techniques', tier: 'basic', category: 'c' },
      { id: 'B', label: 'Sautéing', description: 'Pan cooking with fat', tier: 'basic', category: 'c' },
      { id: 'C', label: 'Roasting', description: 'Oven dry heat', tier: 'notable', category: 'c' },
    ],
    edges: [
      { id: 'e1', source: 'A', target: 'B' },
      { id: 'e2', source: 'B', target: 'C' },
    ],
  };
}

describe('tree.service', () => {
  describe('buildAdjacency', () => {
    it('creates an undirected adjacency map', () => {
      const adj = buildAdjacency(makeTree());
      expect(adj.get('A')!.has('B')).toBe(true);
      expect(adj.get('B')!.has('A')).toBe(true);
      expect(adj.get('B')!.has('C')).toBe(true);
      expect(adj.get('A')!.has('C')).toBe(false);
    });
  });

  describe('searchNodes', () => {
    it('finds nodes by label substring (case-insensitive)', () => {
      const ids = searchNodes(makeTree(), 'knife');
      expect(ids).toEqual(['A']);
    });

    it('finds nodes by description substring', () => {
      const ids = searchNodes(makeTree(), 'oven');
      expect(ids).toEqual(['C']);
    });

    it('returns empty for no match', () => {
      const ids = searchNodes(makeTree(), 'xyz');
      expect(ids).toEqual([]);
    });
  });
});
