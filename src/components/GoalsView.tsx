import { Check, Minus, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';
import { requestAiBreakdown } from '../lib/aiClient';
import { formatShortDate } from '../lib/dates';
import { generateSafeId, GOAL_CATEGORIES, LIMITS } from '../lib/validation';
import type { AiBreakdownStep, GoalCategory, GoalItem, MilestoneItem } from '../types/taskflow';

export function GoalsView() {
  const { goals, dataLoading, createGoal, updateGoal, incrementGoalProgress, deleteGoal, pushToast } =
    useTaskFlow();

  const [categoryFilter, setCategoryFilter] = useState<'all' | GoalCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);

  // Modal form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GoalCategory>('academic');
  const [targetValue, setTargetValue] = useState('10');
  const [currentValue, setCurrentValue] = useState('0');
  const [unit, setUnit] = useState('sessions');
  const [targetDate, setTargetDate] = useState('');
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [saving, setSaving] = useState(false);

  // AI breakdown state inside goal modal
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<AiBreakdownStep[]>([]);
  const [selectedAiIndices, setSelectedAiIndices] = useState<Set<number>>(new Set());

  const filteredGoals = useMemo(() => {
    if (categoryFilter === 'all') return goals;
    return goals.filter((g) => g.category === categoryFilter);
  }, [goals, categoryFilter]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setCategory('academic');
    setTargetValue('10');
    setCurrentValue('0');
    setUnit('sessions');
    setTargetDate('');
    setMilestones([]);
    setNewMilestoneTitle('');
    setAiError(null);
    setAiSuggestions([]);
    setSelectedAiIndices(new Set());
    setModalOpen(true);
  };

  const openEditModal = (goal: GoalItem) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description);
    setCategory(goal.category);
    setTargetValue(String(goal.targetValue));
    setCurrentValue(String(goal.currentValue));
    setUnit(goal.unit);
    setTargetDate(goal.targetDate || '');
    setMilestones(goal.milestones);
    setNewMilestoneTitle('');
    setAiError(null);
    setAiSuggestions([]);
    setSelectedAiIndices(new Set());
    setModalOpen(true);
  };

  const handleAddMilestone = () => {
    const trimmed = newMilestoneTitle.trim();
    if (!trimmed || milestones.length >= LIMITS.MILESTONE_MAX_ITEMS) return;
    setMilestones((prev) => [
      ...prev,
      { id: generateSafeId('ms'), title: trimmed.slice(0, LIMITS.MILESTONE_TITLE_MAX), done: false },
    ]);
    setNewMilestoneTitle('');
  };

  const handleAiSuggestMilestones = async () => {
    const trimmed = title.trim();
    if (!trimmed || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await requestAiBreakdown({
        title: trimmed,
        notes: description.trim(),
        kind: 'goal',
      });
      setAiSuggestions(result.steps);
      setSelectedAiIndices(new Set(result.steps.map((_, i) => i)));
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Could not suggest milestones.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiMilestones = () => {
    const remainingSlots = LIMITS.MILESTONE_MAX_ITEMS - milestones.length;
    if (remainingSlots <= 0) return;
    const chosen = aiSuggestions
      .filter((_, idx) => selectedAiIndices.has(idx))
      .slice(0, remainingSlots)
      .map((s) => ({
        id: generateSafeId('ms'),
        title: s.title.slice(0, LIMITS.MILESTONE_TITLE_MAX),
        done: false,
      }));
    setMilestones((prev) => [...prev, ...chosen]);
    setAiSuggestions([]);
    setSelectedAiIndices(new Set());
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedUnit = unit.trim() || 'steps';
    if (!trimmedTitle || saving) return;
    setSaving(true);
    const parsedTarget = Math.max(1, Math.min(LIMITS.GOAL_VALUE_MAX, Number(targetValue) || 1));
    const parsedCurrent = Math.max(0, Math.min(LIMITS.GOAL_VALUE_MAX, Number(currentValue) || 0));
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, {
          title: trimmedTitle,
          description: description.trim(),
          category,
          targetValue: parsedTarget,
          currentValue: parsedCurrent,
          unit: trimmedUnit,
          targetDate: targetDate || null,
          milestones,
          status: parsedCurrent >= parsedTarget ? 'completed' : 'active',
        });
        pushToast({ text: 'Goal updated.', tone: 'success' });
      } else {
        await createGoal({
          title: trimmedTitle,
          description: description.trim(),
          category,
          targetValue: parsedTarget,
          currentValue: parsedCurrent,
          unit: trimmedUnit,
          targetDate: targetDate || null,
          milestones,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = (goal: GoalItem, milestoneId: string) => {
    const updated = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    void updateGoal(goal.id, { milestones: updated });
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-5 py-7 sm:px-8 lg:py-9">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Personal Goals
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track term-long habits, reading lists, and career milestones alongside your coursework.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Goal
        </button>
      </div>

      {/* Category segmented filter */}
      <div className="mt-6 flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1 w-fit max-w-full">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            categoryFilter === 'all' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          All Goals
        </button>
        {GOAL_CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setCategoryFilter(cat.value)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === cat.value
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Goals grid */}
      <div className="mt-6">
        {dataLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="h-48 animate-pulse rounded-xl border border-border bg-surface" />
            ))}
          </div>
        ) : filteredGoals.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
            <p className="text-sm font-medium text-ink">No goals in this view yet</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              Set a clear numeric target—like practice sessions, chapters read, or workouts—and check off progress steadily.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create first goal
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredGoals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round((goal.currentValue / Math.max(goal.targetValue, 1)) * 100)
              );
              const isCompleted = goal.status === 'completed' || goal.currentValue >= goal.targetValue;
              const categoryLabel =
                GOAL_CATEGORIES.find((c) => c.value === goal.category)?.label || 'Goal';

              return (
                <article
                  key={goal.id}
                  className="flex flex-col rounded-xl border border-border bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold leading-snug text-ink">
                        {goal.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        <span>{categoryLabel}</span>
                        {goal.targetDate && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-mono">Target {formatShortDate(goal.targetDate)}</span>
                          </>
                        )}
                        {isCompleted && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-medium text-status-done">Completed</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(goal)}
                        aria-label={`Edit goal "${goal.title}"`}
                        className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteGoal(goal.id)}
                        aria-label={`Delete goal "${goal.title}"`}
                        className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-status-danger-soft hover:text-status-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {goal.description && (
                    <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                      {goal.description}
                    </p>
                  )}

                  {/* Progress value + bar + quick controls */}
                  <div className="mt-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-mono text-xs tabular-nums text-ink-secondary">
                        <span className="font-medium text-ink">{goal.currentValue}</span>
                        {' / '}
                        {goal.targetValue} {goal.unit}
                        <span className="ml-2 text-ink-muted">({pct}%)</span>
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void incrementGoalProgress(goal.id, -1)}
                          disabled={goal.currentValue <= 0}
                          aria-label={`Decrease progress for "${goal.title}"`}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-ink-secondary transition-colors hover:bg-surface-muted disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void incrementGoalProgress(goal.id, 1)}
                          aria-label={`Increase progress for "${goal.title}"`}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-ink transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          isCompleted ? 'bg-status-done' : 'bg-accent'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Milestones checklist */}
                  {goal.milestones.length > 0 && (
                    <div className="mt-5 border-t border-border pt-4">
                      <p className="mb-2 text-[11px] font-medium text-ink-muted">Milestones</p>
                      <ul className="space-y-1.5">
                        {goal.milestones.map((ms) => (
                          <li key={ms.id}>
                            <button
                              type="button"
                              onClick={() => handleToggleMilestone(goal, ms.id)}
                              className="flex w-full items-center gap-2.5 text-left text-xs transition-colors hover:text-ink"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  ms.done
                                    ? 'border-status-done bg-status-done text-white'
                                    : 'border-border-strong bg-surface'
                                }`}
                              >
                                {ms.done && <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />}
                              </span>
                              <span
                                className={
                                  ms.done ? 'text-ink-muted line-through' : 'text-ink-secondary'
                                }
                              >
                                {ms.title}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Goal Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="goal-modal-title" className="text-lg font-semibold text-ink">
                {editingGoal ? 'Edit Goal' : 'New Goal'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close goal modal"
                className="rounded-md p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="goal-title" className="block text-xs font-medium text-ink-secondary">
                  Goal title
                </label>
                <input
                  id="goal-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={LIMITS.GOAL_TITLE_MAX}
                  placeholder="e.g., Complete 20 coding practice sessions"
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="goal-desc" className="block text-xs font-medium text-ink-secondary">
                  Notes (optional)
                </label>
                <textarea
                  id="goal-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={LIMITS.GOAL_DESC_MAX}
                  placeholder="Why this goal matters this term..."
                  className="mt-1.5 w-full resize-none rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-cat" className="block text-xs font-medium text-ink-secondary">
                    Category
                  </label>
                  <select
                    id="goal-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GoalCategory)}
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  >
                    {GOAL_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="goal-date" className="block text-xs font-medium text-ink-secondary">
                    Target date
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="goal-current" className="block text-xs font-medium text-ink-secondary">
                    Current
                  </label>
                  <input
                    id="goal-current"
                    type="number"
                    min={0}
                    max={LIMITS.GOAL_VALUE_MAX}
                    value={currentValue}
                    onChange={(e) => setCurrentValue(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="goal-target" className="block text-xs font-medium text-ink-secondary">
                    Target
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    min={1}
                    max={LIMITS.GOAL_VALUE_MAX}
                    required
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="goal-unit" className="block text-xs font-medium text-ink-secondary">
                    Unit
                  </label>
                  <input
                    id="goal-unit"
                    type="text"
                    required
                    maxLength={LIMITS.GOAL_UNIT_MAX}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="books"
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              {/* Milestones + optional AI breakdown */}
              <div className="border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-secondary">
                    Milestones ({milestones.length}/{LIMITS.MILESTONE_MAX_ITEMS})
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleAiSuggestMilestones()}
                    disabled={!title.trim() || aiLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-accent transition-colors hover:text-accent-hover disabled:opacity-45"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {aiLoading ? 'Thinking...' : 'Suggest with AI'}
                  </button>
                </div>

                {aiError && (
                  <p className="mt-2 rounded-lg border border-red-200 bg-status-danger-soft px-3 py-2 text-xs text-status-danger">
                    {aiError}
                  </p>
                )}

                {aiSuggestions.length > 0 && (
                  <div className="mt-2.5 rounded-lg border border-accent-border bg-accent-soft p-3">
                    <p className="text-xs font-medium text-accent-text">
                      Select milestones to add
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {aiSuggestions.map((step, idx) => (
                        <li key={`${idx}_${step.title}`}>
                          <label className="flex cursor-pointer items-start gap-2 text-xs text-ink">
                            <input
                              type="checkbox"
                              checked={selectedAiIndices.has(idx)}
                              onChange={() => {
                                setSelectedAiIndices((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(idx)) next.delete(idx);
                                  else next.add(idx);
                                  return next;
                                });
                              }}
                              className="mt-0.5 accent-amber-700"
                            />
                            <span>{step.title}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleApplyAiMilestones}
                        disabled={selectedAiIndices.size === 0}
                        className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-45"
                      >
                        Add selected
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiSuggestions([])}
                        className="rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {milestones.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5">
                    {milestones.map((ms) => (
                      <li
                        key={ms.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-1.5 text-xs text-ink"
                      >
                        <span className="truncate">{ms.title}</span>
                        <button
                          type="button"
                          onClick={() => setMilestones((prev) => prev.filter((m) => m.id !== ms.id))}
                          aria-label={`Remove milestone "${ms.title}"`}
                          className="text-ink-muted hover:text-status-danger"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={newMilestoneTitle}
                    onChange={(e) => setNewMilestoneTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMilestone();
                      }
                    }}
                    maxLength={LIMITS.MILESTONE_TITLE_MAX}
                    placeholder="Add a milestone..."
                    className="min-w-0 flex-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddMilestone}
                    disabled={!newMilestoneTitle.trim()}
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || saving}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
