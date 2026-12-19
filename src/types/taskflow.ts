export type TaskKind = 'activity' | 'assignment';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type GoalCategory = 'academic' | 'habit' | 'wellness' | 'career';
export type GoalStatus = 'active' | 'completed';
export type CourseColorKey = 'amber' | 'slate' | 'emerald' | 'blue' | 'rose' | 'stone';

export type WorkspaceView = 'focus' | 'board' | 'goals' | 'courses';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
  estimatedMinutes: number;
}

export interface MilestoneItem {
  id: string;
  title: string;
  done: boolean;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  sampleSeeded: boolean;
  dailyStudyMinutes: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Course {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  instructor?: string;
  colorKey: CourseColorKey;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  kind: TaskKind;
  status: TaskStatus;
  priority: TaskPriority;
  courseId: string | null;
  dueDate: string | null;
  estimatedMinutes: number;
  subtasks: SubtaskItem[];
  orderIndex: number;
  completedAt: unknown | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GoalItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: GoalCategory;
  targetValue: number;
  currentValue: number;
  unit: string;
  targetDate: string | null;
  milestones: MilestoneItem[];
  status: GoalStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiBreakdownStep {
  title: string;
  estimatedMinutes: number;
}

export interface AiDailyPlanBlock {
  taskId: string;
  timeLabel: string;
  durationMinutes: number;
  reason: string;
}

export interface AiDailyPlanResponse {
  summary: string;
  blocks: AiDailyPlanBlock[];
  deferredNote: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'neutral' | 'success' | 'error';
  undoLabel?: string;
  onUndo?: () => void;
}
