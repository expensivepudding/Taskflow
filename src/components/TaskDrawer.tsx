import { Check, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';
import { requestAiBreakdown } from '../lib/aiClient';
import { formatMinutes } from '../lib/dates';
import {
  generateSafeId,
  KIND_OPTIONS,
  LIMITS,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
} from '../lib/validation';
import type {
  AiBreakdownStep,
  SubtaskItem,
  TaskItem,
  TaskKind,
  TaskPriority,
  TaskStatus,
} from '../types/taskflow';

interface TaskDrawerProps {
  open: boolean;
  task: TaskItem | null;
  preset?: {
    kind?: TaskKind;
    status?: TaskStatus;
    dueDate?: string;
  };
  onClose: () => void;
}

export function TaskDrawer({ open, task, preset, onClose }: TaskDrawerProps) {
  const { courses, createTask, updateTask, deleteTask, pushToast } = useTaskFlow();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [kind, setKind] = useState<TaskKind>('assignment');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [courseId, setCourseId] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('45');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [saving, setSaving] = useState(false);

  // Optional AI subtask breakdown state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSteps, setAiSteps] = useState<AiBreakdownStep[]>([]);
  const [aiTip, setAiTip] = useState('');
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setNotes(task.notes);
      setKind(task.kind);
      setStatus(task.status);
      setPriority(task.priority);
      setCourseId(task.courseId || '');
      setDueDate(task.dueDate || '');
      setEstimatedMinutes(String(task.estimatedMinutes));
      setSubtasks(task.subtasks);
    } else {
      setTitle('');
      setNotes('');
      setKind(preset?.kind || 'assignment');
      setStatus(preset?.status || 'todo');
      setPriority('medium');
      setCourseId('');
      setDueDate(preset?.dueDate || '');
      setEstimatedMinutes(preset?.kind === 'activity' ? '30' : '60');
      setSubtasks([]);
    }
    setNewSubtask('');
    setAiError(null);
    setAiSteps([]);
    setAiTip('');
    setSelectedIndices(new Set());
  }, [open, task, preset]);

  if (!open) return null;

  const handleAddSubtask = () => {
    const trimmed = newSubtask.trim();
    if (!trimmed || subtasks.length >= LIMITS.SUBTASK_MAX_ITEMS) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: generateSafeId('st'),
        title: trimmed.slice(0, LIMITS.SUBTASK_TITLE_MAX),
        done: false,
        estimatedMinutes: 20,
      },
    ]);
    setNewSubtask('');
  };

  const handleAiBreakdown = async () => {
    const trimmed = title.trim();
    if (!trimmed || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const courseName = courses.find((c) => c.id === courseId)?.name;
      const response = await requestAiBreakdown({
        title: trimmed,
        notes: notes.trim(),
        kind,
        courseName,
        estimatedMinutes: Number(estimatedMinutes) || undefined,
      });
      setAiSteps(response.steps);
      setAiTip(response.tip);
      setSelectedIndices(new Set(response.steps.map((_, i) => i)));
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Could not break down this task.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiSteps = () => {
    const remaining = LIMITS.SUBTASK_MAX_ITEMS - subtasks.length;
    if (remaining <= 0) return;
    const toAdd = aiSteps
      .filter((_, idx) => selectedIndices.has(idx))
      .slice(0, remaining)
      .map((step) => ({
        id: generateSafeId('st'),
        title: step.title.slice(0, LIMITS.SUBTASK_TITLE_MAX),
        done: false,
        estimatedMinutes: Math.min(Math.max(step.estimatedMinutes, 5), 240),
      }));
    const updated = [...subtasks, ...toAdd];
    setSubtasks(updated);
    const totalEstimated = updated.reduce((sum, s) => sum + s.estimatedMinutes, 0);
    if (totalEstimated > Number(estimatedMinutes)) {
      setEstimatedMinutes(String(Math.min(totalEstimated, LIMITS.TASK_MINUTES_MAX)));
    }
    setAiSteps([]);
    setAiTip('');
    setSelectedIndices(new Set());
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    const minutes = Math.max(
      LIMITS.TASK_MINUTES_MIN,
      Math.min(LIMITS.TASK_MINUTES_MAX, Math.round(Number(estimatedMinutes) || 30))
    );
    try {
      if (task) {
        await updateTask(task.id, {
          title: trimmed,
          notes: notes.trim(),
          kind,
          status,
          priority,
          courseId: courseId || null,
          dueDate: dueDate || null,
          estimatedMinutes: minutes,
          subtasks,
        });
        pushToast({ text: 'Saved changes.', tone: 'success' });
      } else {
        await createTask({
          title: trimmed,
          notes: notes.trim(),
          kind,
          status,
          priority,
          courseId: courseId || null,
          dueDate: dueDate || null,
          estimatedMinutes: minutes,
          subtasks,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    await deleteTask(task.id);
    onClose();
  };

  const subDoneCount = subtasks.filter((s) => s.done).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close task inspector"
        className="fixed inset-0 bg-ink/25 backdrop-blur-[1px]"
      />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-surface shadow-2xl">
        {/* Drawer header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-6">
          <h2 className="font-display text-base font-semibold text-ink">
            {task ? (kind === 'assignment' ? 'Edit Assignment' : 'Edit Activity') : 'New Task'}
          </h2>
          <div className="flex items-center gap-1">
            {task && (
              <button
                type="button"
                onClick={() => void handleDelete()}
                aria-label="Delete item"
                className="rounded-md p-2 text-ink-muted transition-colors hover:bg-status-danger-soft hover:text-status-danger"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-md p-2 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable form body */}
        <form onSubmit={(e) => void handleSave(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-ink-secondary">
                Title
              </label>
              <input
                id="task-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={LIMITS.TASK_TITLE_MAX}
                placeholder="e.g., Write midterm literature review"
                className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm font-medium text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-kind" className="block text-xs font-medium text-ink-secondary">
                  Type
                </label>
                <select
                  id="task-kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as TaskKind)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {KIND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-status" className="block text-xs font-medium text-ink-secondary">
                  Status
                </label>
                <select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value === 'done' && kind === 'activity' ? 'Completed' : opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="task-priority" className="block text-xs font-medium text-ink-secondary">
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-due" className="block text-xs font-medium text-ink-secondary">
                  Due date
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-2.5 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="task-mins" className="block text-xs font-medium text-ink-secondary">
                  Est. mins
                </label>
                <input
                  id="task-mins"
                  type="number"
                  min={LIMITS.TASK_MINUTES_MIN}
                  max={LIMITS.TASK_MINUTES_MAX}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="task-course" className="block text-xs font-medium text-ink-secondary">
                Course
              </label>
              <select
                id="task-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">No course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-notes" className="block text-xs font-medium text-ink-secondary">
                Notes &amp; rubric details
              </label>
              <textarea
                id="task-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={LIMITS.TASK_NOTES_MAX}
                placeholder="Paste prompt details, word count targets, or links to reference readings..."
                className="mt-1.5 w-full resize-none rounded-lg border border-border bg-canvas px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            {/* Subtasks & optional AI breakdown */}
            <div className="border-t border-border pt-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  Steps{' '}
                  <span className="font-mono font-normal tabular-nums text-ink-muted">
                    {subtasks.length > 0 ? `${subDoneCount}/${subtasks.length}` : '0'}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => void handleAiBreakdown()}
                  disabled={!title.trim() || aiLoading}
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft disabled:opacity-45"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {aiLoading ? 'Breaking down...' : 'Break down with AI'}
                </button>
              </div>

              {aiError && (
                <p className="mt-2.5 rounded-lg border border-red-200 bg-status-danger-soft px-3 py-2 text-xs text-status-danger">
                  {aiError}
                </p>
              )}

              {aiSteps.length > 0 && (
                <div className="mt-3 rounded-lg border border-accent-border bg-accent-soft p-3.5">
                  <p className="text-xs font-medium text-accent-text">
                    Suggested steps — pick what to add
                  </p>
                  <ul className="mt-2 space-y-2">
                    {aiSteps.map((step, idx) => (
                      <li key={`${idx}_${step.title}`}>
                        <label className="flex cursor-pointer items-start justify-between gap-2 text-xs text-ink">
                          <span className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={selectedIndices.has(idx)}
                              onChange={() => {
                                setSelectedIndices((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(idx)) next.delete(idx);
                                  else next.add(idx);
                                  return next;
                                });
                              }}
                              className="mt-0.5 accent-amber-700"
                            />
                            <span>{step.title}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                            {formatMinutes(step.estimatedMinutes)}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {aiTip && (
                    <p className="mt-3 border-t border-accent-border/70 pt-2 text-[11px] leading-relaxed text-accent-text/90">
                      Tip: {aiTip}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleApplyAiSteps}
                      disabled={selectedIndices.size === 0}
                      className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-45"
                    >
                      Add selected steps
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiSteps([]);
                        setAiTip('');
                      }}
                      className="rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {subtasks.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {subtasks.map((st) => (
                    <li
                      key={st.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSubtasks((prev) =>
                            prev.map((item) =>
                              item.id === st.id ? { ...item, done: !item.done } : item
                            )
                          )
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            st.done
                              ? 'border-status-done bg-status-done text-white'
                              : 'border-border-strong bg-surface'
                          }`}
                        >
                          {st.done && <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />}
                        </span>
                        <span
                          className={`truncate text-xs ${
                            st.done ? 'text-ink-muted line-through' : 'text-ink'
                          }`}
                        >
                          {st.title}
                        </span>
                      </button>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                        {formatMinutes(st.estimatedMinutes)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                        aria-label={`Remove step "${st.title}"`}
                        className="rounded p-0.5 text-ink-muted hover:text-status-danger"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 flex items-center gap-2">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  maxLength={LIMITS.SUBTASK_TITLE_MAX}
                  placeholder="Add a step..."
                  className="min-w-0 flex-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  disabled={!newSubtask.trim() || subtasks.length >= LIMITS.SUBTASK_MAX_ITEMS}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Sticky footer actions */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-border bg-surface px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || saving}
              className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
