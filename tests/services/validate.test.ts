import { describe, it, expect } from 'vitest';
import { validateTree, hasErrors, formatIssues } from '../../src/shared/validate.js';
import type { SkillTree, SkillNode } from '../../src/shared/types.js';

function node(over: Partial<SkillNode> = {}): SkillNode {
  return {
    id: 'n1',
    label: 'Node One',
    description: 'desc',
    tier: 'basic',
    category: 'c1',
    ...over,
  };
}

function tree(over: Partial<SkillTree> = {}): SkillTree {
  return {
    id: 't1',
    name: 'Tree One',
    description: 'desc',
    startNodeId: 'n1',
    categories: [{ id: 'c1', label: 'Cat One', color: '#fff' }],
    nodes: [node()],
    ...over,
  };
}

const codes = (t: SkillTree) => validateTree(t).map(i => i.code);

describe('validateTree', () => {
  it('reports nothing for a well-formed tree', () => {
    expect(validateTree(tree())).toEqual([]);
    expect(hasErrors(validateTree(tree()))).toBe(false);
  });

  it('flags a node whose tier the renderer cannot draw', () => {
    const t = tree({ nodes: [node(), node({ id: 'n2', tier: 'legendary' as any })] });
    const issues = validateTree(t);
    expect(codes(t)).toContain('unknown-tier');
    expect(issues.find(i => i.code === 'unknown-tier')?.nodeId).toBe('n2');
    expect(hasErrors(issues)).toBe(true);
  });

  it('flags a node pointing at a category the tree does not define', () => {
    const t = tree({ nodes: [node(), node({ id: 'n2', category: 'ghost' })] });
    expect(codes(t)).toContain('unknown-category');
    expect(hasErrors(validateTree(t))).toBe(true);
  });

  it('flags a startNodeId that matches no node', () => {
    expect(codes(tree({ startNodeId: 'nope' }))).toContain('missing-start-node');
  });

  it('flags a missing startNodeId', () => {
    expect(codes(tree({ startNodeId: '' }))).toContain('no-start-node');
  });

  it('flags duplicate node ids', () => {
    expect(codes(tree({ nodes: [node(), node()] }))).toContain('duplicate-node-id');
  });

  it('flags duplicate category ids', () => {
    const t = tree({
      categories: [
        { id: 'c1', label: 'A', color: '#fff' },
        { id: 'c1', label: 'B', color: '#000' },
      ],
    });
    expect(codes(t)).toContain('duplicate-category-id');
  });

  it('flags nodes with no categories defined at all', () => {
    expect(codes(tree({ categories: [] }))).toContain('no-categories');
  });

  it('warns about a category with no nodes', () => {
    const t = tree({
      categories: [
        { id: 'c1', label: 'Used', color: '#fff' },
        { id: 'c2', label: 'Unused', color: '#000' },
      ],
    });
    const empty = validateTree(t).find(i => i.code === 'empty-category');
    expect(empty?.level).toBe('warning');
    // A warning alone should not mark the tree as broken
    expect(hasErrors(validateTree(t))).toBe(false);
  });

  it('warns about a node with no label', () => {
    const t = tree({ nodes: [node({ label: '' })] });
    const issue = validateTree(t).find(i => i.code === 'node-missing-label');
    expect(issue?.level).toBe('warning');
  });

  it('tolerates an entirely empty tree without throwing', () => {
    const t = tree({ nodes: [], categories: [], startNodeId: '' });
    expect(() => validateTree(t)).not.toThrow();
  });

  it('formats issues into a readable block', () => {
    const t = tree({ startNodeId: 'nope' });
    const text = formatIssues('t1', validateTree(t));
    expect(text).toContain('1 error(s)');
    expect(text).toContain('missing-start-node');
  });
});
