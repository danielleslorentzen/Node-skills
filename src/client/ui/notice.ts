import type { TreeIssue } from '@shared/types.js';

function el(): HTMLElement {
  return document.getElementById('notice') as HTMLElement;
}

export function hideNotice(): void {
  const node = el();
  node.classList.add('hidden');
  node.innerHTML = '';
}

function show(title: string, lines: string[], isError: boolean): void {
  const node = el();
  const items = lines.map(l => `<li>${escapeHtml(l)}</li>`).join('');
  node.innerHTML =
    `<button title="Dismiss">&times;</button>` +
    `<h4>${escapeHtml(title)}</h4>` +
    (items ? `<ul>${items}</ul>` : '');
  node.classList.toggle('error', isError);
  node.classList.remove('hidden');
  node.querySelector('button')?.addEventListener('click', hideNotice);
}

/** Report a failure to load a tree at all */
export function showLoadError(treeId: string, message: string): void {
  show(`Couldn't load tree "${treeId}"`, [message], true);
}

/**
 * Surface dataset problems found by the server's validator. These would
 * otherwise be invisible — an unknown tier silently drops the node, and an
 * unknown category silently puts it in the wrong sector.
 */
export function showIssues(treeId: string, issues: TreeIssue[]): void {
  if (issues.length === 0) {
    hideNotice();
    return;
  }

  const errors = issues.filter(i => i.level === 'error');
  const warnings = issues.filter(i => i.level === 'warning');

  // Log the full set; the banner shows a capped preview to stay readable
  for (const issue of issues) {
    const line = `[${issue.code}] ${issue.message}`;
    if (issue.level === 'error') console.error(line);
    else console.warn(line);
  }

  const MAX_SHOWN = 6;
  const lines = issues.slice(0, MAX_SHOWN).map(i => i.message);
  if (issues.length > MAX_SHOWN) {
    lines.push(`…and ${issues.length - MAX_SHOWN} more — see the browser console.`);
  }

  const counts = [
    errors.length ? `${errors.length} error${errors.length === 1 ? '' : 's'}` : '',
    warnings.length ? `${warnings.length} warning${warnings.length === 1 ? '' : 's'}` : '',
  ].filter(Boolean).join(', ');

  show(`Dataset "${treeId}": ${counts}`, lines, errors.length > 0);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
