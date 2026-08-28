import { describe, it, expect } from 'vitest';
import type { SkillTree } from '@shared/types.js';
import { searchNodes } from '../../src/server/services/tree.service.js';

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
  };
}

describe('tree.service', () => {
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
