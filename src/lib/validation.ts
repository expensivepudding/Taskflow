import type {
  CourseColorKey,
  GoalCategory,
  MilestoneItem,
  SubtaskItem,
  TaskKind,
  TaskPriority,
  TaskStatus,
} from '../types/taskflow';

export const LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 200,
  PHOTO_URL_MAX: 500,
  COURSE_CODE_MAX: 20,
  COURSE_NAME_MAX: 80,
  INSTRUCTOR_MAX: 80,
  TASK_TITLE_MAX: 140,
  TASK_NOTES_MAX: 2000,
  TASK_MINUTES_MIN: 5,
  TASK_MINUTES_MAX: 1440,
  SUBTASK_MAX_ITEMS: 20,
  SUBTASK_TITLE_MAX: 120,
  SUBTASK_MINUTES_MIN: 5,
  SUBTASK_MINUTES_MAX: 240,
  GOAL_TITLE_MAX: 120,
  GOAL_DESC_MAX: 1000,
  GOAL_UNIT_MAX: 30,
  GOAL_VALUE_MIN: 1,
  GOAL_VALUE_MAX: 10000,
  MILESTONE_MAX_ITEMS: 20,
  MILESTONE_TITLE_MAX: 120,
  DAILY_STUDY_MIN: 30,
  DAILY_STUDY_MAX: 720,
  ORDER_INDEX_MAX: 1000000,
} as const;

export const COURSE_COLORS: Array<{
  key: CourseColorKey;
  label: string;
  dotClass: string;
  textClass: string;
}> = [
  { key: 'amber', label: 'Amber', dotClass: 'bg-amber-600', textClass: 'text-amber-800' },
  { key: 'slate', label: 'Slate', dotClass: 'bg-slate-600', textClass: 'text-slate-700' },
  { key: 'emerald', label: 'Forest', dotClass: 'bg-emerald-700', textClass: 'text-emerald-800' },
  { key: 'blue', label: 'Cobalt', dotClass: 'bg-blue-700', textClass: 'text-blue-800' },
  { key: 'rose', label: 'Berry', dotClass: 'bg-rose-700', textClass: 'text-rose-800' },
  { key: 'stone', label: 'Stone', dotClass: 'bg-stone-500', textClass: 'text-stone-700' },
];

export const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'review', label: 'In Review' },
  { value: 'done', label: 'Submitted' },
];

export const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string }> = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const KIND_OPTIONS: Array<{ value: TaskKind; label: string }> = [
  { value: 'assignment', label: 'Assignment' },
  { value: 'activity', label: 'Daily Activity' },
];

export const GOAL_CATEGORIES: Array<{ value: GoalCategory; label: string }> = [
  { value: 'academic', label: 'Academic' },
  { value: 'habit', label: 'Habit' },
  { value: 'wellness', label: 'Wellness' },
  { value: 'career', label: 'Career' },
];

export function generateSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'id';
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}_${ts}_${rand}`.slice(0, LIMITS.ID_MAX);
}

export function clampInt(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(Math.max(Math.round(val), min), max);
}

export function cleanText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function normalizeIsoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return LIMITS.ISO_DATE_PATTERN.test(trimmed) ? trimmed : null;
}

export function normalizeCourseId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return LIMITS.ID_PATTERN.test(trimmed) && trimmed.length <= LIMITS.ID_MAX ? trimmed : null;
}

export function sanitizeSubtasks(items: SubtaskItem[]): SubtaskItem[] {
  return items
    .slice(0, LIMITS.SUBTASK_MAX_ITEMS)
    .map((item) => ({
      id: LIMITS.ID_PATTERN.test(item.id) ? item.id.slice(0, LIMITS.ID_MAX) : generateSafeId('st'),
      title: cleanText(item.title, LIMITS.SUBTASK_TITLE_MAX),
      done: Boolean(item.done),
      estimatedMinutes: clampInt(
        item.estimatedMinutes,
        LIMITS.SUBTASK_MINUTES_MIN,
        LIMITS.SUBTASK_MINUTES_MAX,
        25
      ),
    }))
    .filter((item) => item.title.length > 0);
}

export function sanitizeMilestones(items: MilestoneItem[]): MilestoneItem[] {
  return items
    .slice(0, LIMITS.MILESTONE_MAX_ITEMS)
    .map((item) => ({
      id: LIMITS.ID_PATTERN.test(item.id) ? item.id.slice(0, LIMITS.ID_MAX) : generateSafeId('ms'),
      title: cleanText(item.title, LIMITS.MILESTONE_TITLE_MAX),
      done: Boolean(item.done),
    }))
    .filter((item) => item.title.length > 0);
}

export function getCourseColorMeta(key: CourseColorKey | undefined) {
  return COURSE_COLORS.find((c) => c.key === key) ?? COURSE_COLORS[COURSE_COLORS.length - 1];
}

export function getStatusLabel(status: TaskStatus, kind: TaskKind): string {
  if (status === 'done') return kind === 'assignment' ? 'Submitted' : 'Done';
  const match = STATUS_OPTIONS.find((opt) => opt.value === status);
  return match ? match.label : 'To Do';
}

export function getPriorityLabel(priority: TaskPriority): string {
  if (priority === 'high') return 'High';
  if (priority === 'low') return 'Low';
  return 'Medium';
}
