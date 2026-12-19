import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';
import { requestAiDailyPlan } from '../lib/aiClient';
import { formatMinutes, getTodayIso } from '../lib/dates';
import type { AiDailyPlanResponse, Course } from '../types/taskflow';

interface AiDailyPlanModalProps {
  open: boolean;
  onClose: () => void;
  onStartTask: (taskId: string) => void;
}

const TIME_PRESETS = [60, 120, 180, 240, 300];

export function AiDailyPlanModal({ open, onClose, onStartTask }: AiDailyPlanModalProps) {
  const { profile, courses, tasks, setTaskStatus, updateDailyStudyMinutes, pushToast } = useTaskFlow();

  const [minutes, setMinutes] = useState<number>(profile?.dailyStudyMinutes || 180);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<AiDailyPlanResponse | null>(null);

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const openTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);

  if (!open) return null;

  const handleGenerate = async () => {
    if (openTasks.length === 0 || loading) return;
    setLoading(true);
    setError(null);
    try {
      void updateDailyStudyMinutes(minutes);
      const response = await requestAiDailyPlan({
        todayDate: getTodayIso(),
        availableMinutes: minutes,
        tasks: openTasks.slice(0, 20).map((t) => ({
          id: t.id,
          title: t.title,
          kind: t.kind,
          priority: t.priority,
          dueDate: t.dueDate,
          estimatedMinutes: t.estimatedMinutes,
          courseCode: t.courseId ? courseMap.get(t.courseId)?.code : undefined,
        })),
      });
      setPlan(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build your daily plan.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartBlock = async (taskId: string) => {
    await setTaskStatus(taskId, 'in_progress');
    pushToast({ text: 'Moved task to In Progress.', tone: 'success' });
    onClose();
    onStartTask(taskId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-day-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="plan-day-title" className="text-lg font-semibold text-ink">
              Plan today&apos;s study blocks
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Choose how much time you have and let TaskFlow propose a realistic sequence from your open tasks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close planner"
            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Time selector */}
        <div className="mt-5 rounded-lg border border-border bg-canvas p-4">
          <p className="text-xs font-medium text-ink-secondary">Available focus time today</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {TIME_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setMinutes(preset)}
                className={`rounded-md border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors ${
                  minutes === preset
                    ? 'border-accent bg-accent-soft font-medium text-accent-text'
                    : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                {formatMinutes(preset)}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {openTasks.length} open task{openTasks.length === 1 ? '' : 's'} considered
            </span>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={openTasks.length === 0 || loading}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {loading ? 'Building plan...' : plan ? 'Regenerate plan' : 'Generate plan'}
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-status-danger-soft px-3.5 py-2.5 text-xs text-status-danger">
            {error}
          </p>
        )}

        {plan && (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-ink-secondary">{plan.summary}</p>
            <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
              {plan.blocks.map((block, index) => {
                const task = tasks.find((t) => t.id === block.taskId);
                if (!task) return null;
                const course = task.courseId ? courseMap.get(task.courseId) : undefined;
                return (
                  <li
                    key={`${block.taskId}_${index}`}
                    className="flex items-start justify-between gap-4 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] font-medium text-accent">
                        {block.timeLabel} · {formatMinutes(block.durationMinutes)}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-ink">
                        {task.title}
                        {course && (
                          <span className="ml-2 font-mono text-xs font-normal text-ink-muted">
                            {course.code}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{block.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleStartBlock(task.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-text whitespace-nowrap"
                    >
                      Start
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>

            {plan.deferredNote && (
              <p className="text-xs leading-relaxed text-ink-muted">{plan.deferredNote}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
