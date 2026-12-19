import type { AiBreakdownStep, AiDailyPlanResponse, TaskKind } from '../types/taskflow';

export interface BreakdownRequest {
  title: string;
  notes?: string;
  kind: TaskKind | 'goal';
  courseName?: string;
  estimatedMinutes?: number;
}

export interface BreakdownResponse {
  steps: AiBreakdownStep[];
  tip: string;
}

export async function requestAiBreakdown(payload: BreakdownRequest): Promise<BreakdownResponse> {
  const response = await fetch('/api/ai/breakdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    steps?: AiBreakdownStep[];
    tip?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || 'Could not generate subtasks right now.');
  }
  return {
    steps: Array.isArray(data.steps) ? data.steps : [],
    tip: typeof data.tip === 'string' ? data.tip : '',
  };
}

export interface PlanDayTaskSummary {
  id: string;
  title: string;
  kind: TaskKind;
  priority: 'low' | 'medium' | 'high';
  dueDate: string | null;
  estimatedMinutes: number;
  courseCode?: string;
}

export async function requestAiDailyPlan(payload: {
  tasks: PlanDayTaskSummary[];
  availableMinutes: number;
  todayDate: string;
}): Promise<AiDailyPlanResponse> {
  const response = await fetch('/api/ai/plan-day', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as Partial<AiDailyPlanResponse> & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || 'Could not generate a study plan right now.');
  }
  return {
    summary: data.summary || '',
    blocks: Array.isArray(data.blocks) ? data.blocks : [],
    deferredNote: data.deferredNote || '',
  };
}
