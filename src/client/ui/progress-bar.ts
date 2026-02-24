const fill = () => document.getElementById('progress-fill') as HTMLElement;
const text = () => document.getElementById('progress-text') as HTMLElement;

export function updateProgress(unlocked: number, total: number) {
  const pct = total > 0 ? (unlocked / total) * 100 : 0;
  fill().style.width = `${pct}%`;
  text().textContent = `${unlocked} / ${total} skills unlocked`;
}
