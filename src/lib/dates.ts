export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(offsetDays: number, baseIso?: string): string {
  const base = baseIso ? parseIsoLocal(baseIso) : new Date();
  base.setHours(12, 0, 0, 0);
  base.setDate(base.getDate() + offsetDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return 'No date';
  const today = getTodayIso();
  const tomorrow = addDaysIso(1, today);
  const yesterday = addDaysIso(-1, today);
  if (iso === today) return 'Today';
  if (iso === tomorrow) return 'Tomorrow';
  if (iso === yesterday) return 'Yesterday';
  const date = parseIsoLocal(iso);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatGreetingDate(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function getGreetingLabel(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function isOverdue(iso: string | null, isDone: boolean): boolean {
  if (!iso || isDone) return false;
  return iso < getTodayIso();
}

export function isDueToday(iso: string | null): boolean {
  return iso === getTodayIso();
}

export function isDueThisWeek(iso: string | null): boolean {
  if (!iso) return false;
  const today = getTodayIso();
  const weekEnd = addDaysIso(7, today);
  return iso > today && iso <= weekEnd;
}

export function formatMinutes(mins: number): string {
  if (!Number.isFinite(mins) || mins <= 0) return '0m';
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
