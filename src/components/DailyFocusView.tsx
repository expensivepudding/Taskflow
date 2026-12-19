import {
  Check,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';
import {
  formatGreetingDate,
  formatMinutes,
  formatShortDate,
  getGreetingLabel,
  getTodayIso,
  isDueThisWeek,
  isDueToday,
  isOverdue,
} from '../lib/dates';
import { getCourseColorMeta, getPriorityLabel, LIMITS } from '../lib/validation';
import type { Course, TaskItem, TaskKind, TaskPriority } from '../types/taskflow';

interface DailyFocusViewProps {
  selectedCourseFilter: string;
  onSelectCourseFilter: (courseId: string) => void;
  onOpenTask: (taskId: string) => void;
  onOpenAiPlanner: () => void;
  onOpenNewTaskModal: (preset?: { kind?: TaskKind; dueDate?: string }) => void;
}

type FocusFilter = 'all' | 'assignment' | 'activity' | 'done';

export function DailyFocusView({
  selectedCourseFilter,
  onSelectCourseFilter,
  onOpenTask,
  onOpenAiPlanner,
  onOpenNewTaskModal,
}: DailyFocusViewProps) {
  const {
    user,
    profile,
    courses,
    tasks,
    goals,
    dataLoading,
    createTask,
    setTaskStatus,
    seedSampleSemester,
  } = useTaskFlow();

  const [filter, setFilter] = useState<FocusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');

  // Quick-add form state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickKind, setQuickKind] = useState<TaskKind>('activity');
  const [quickCourseId, setQuickCourseId] = useState<string>('');
  const [quickDueDate, setQuickDueDate] = useState<string>(getTodayIso());
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  // Summary metrics (live real state, tabular numerals)
  const metrics = useMemo(() => {
    const overdueCount = tasks.filter((t) => isOverdue(t.dueDate, t.status === 'done')).length;
    const dueTodayCount = tasks.filter(
      (t) => t.status !== 'done' && isDueToday(t.dueDate)
    ).length;
    const inProgressCount = tasks.filter((t) => t.status === 'in_progress' || t.status === 'review').length;
    const goalAvg =
      goals.length > 0
        ? Math.round(
            goals.reduce(
              (acc, g) => acc + Math.min(100, Math.round((g.currentValue / Math.max(g.targetValue, 1)) * 100)),
              0
            ) / goals.length
          )
        : 0;
    return { overdueCount, dueTodayCount, inProgressCount, goalAvg };
  }, [tasks, goals]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (filter === 'done') {
        if (task.status !== 'done') return false;
      } else {
        if (task.status === 'done') return false;
        if (filter !== 'all' && task.kind !== filter) return false;
      }
      if (selectedCourseFilter !== 'all' && task.courseId !== selectedCourseFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (q) {
        const course = task.courseId ? courseMap.get(task.courseId) : undefined;
        const haystack = `${task.title} ${task.notes} ${course?.code || ''} ${course?.name || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, filter, selectedCourseFilter, priorityFilter, searchQuery, courseMap]);

  const groups = useMemo(() => {
    if (filter === 'done') {
      return [{ id: 'completed', label: 'Completed', items: filteredTasks }];
    }
    const overdue = filteredTasks.filter((t) => isOverdue(t.dueDate, false));
    const today = filteredTasks.filter((t) => isDueToday(t.dueDate));
    const week = filteredTasks.filter((t) => isDueThisWeek(t.dueDate));
    const later = filteredTasks.filter(
      (t) => !isOverdue(t.dueDate, false) && !isDueToday(t.dueDate) && !isDueThisWeek(t.dueDate)
    );
    return [
      { id: 'overdue', label: 'Overdue', items: overdue },
      { id: 'today', label: 'Due Today', items: today },
      { id: 'week', label: 'Next 7 Days', items: week },
      { id: 'later', label: 'Later & Unscheduled', items: later },
    ].filter((g) => g.items.length > 0);
  }, [filteredTasks, filter]);

  const handleQuickAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || quickSubmitting) return;
    setQuickSubmitting(true);
    try {
      const id = await createTask({
        title: trimmed,
        kind: quickKind,
        status: 'todo',
        priority: quickPriority,
        courseId: quickCourseId || null,
        dueDate: quickDueDate || null,
        estimatedMinutes: quickKind === 'assignment' ? 60 : 30,
      });
      if (id) {
        setQuickTitle('');
      }
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleSeedSample = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      await seedSampleSemester();
    } finally {
      setSeeding(false);
    }
  };

  const firstName = (profile?.displayName || user?.displayName || 'there')
    .split(/\s+/)[0] || 'there';
  const showSampleOffer = !dataLoading && tasks.length === 0 && courses.length === 0 && goals.length === 0 && !profile?.sampleSeeded;
  const openCount = tasks.filter((t) => t.status !== 'done').length;

  return (
    <div className="mx-auto w-full max-w-[1160px] px-5 py-7 sm:px-8 lg:py-9">
      {/* Greeting row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs text-ink-muted">{formatGreetingDate()}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            {getGreetingLabel()}, {firstName}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAiPlanner}
            disabled={openCount === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
            Plan my day
          </button>
        </div>
      </div>

      {/* Flat 4-column summary strip separated by subtle hairlines */}
      <div className="mt-6 grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs text-ink-muted">Due today</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
            {dataLoading ? '–' : metrics.dueTodayCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-ink-muted">Overdue</p>
          <p
            className={`mt-1 font-mono text-2xl font-medium tabular-nums ${
              metrics.overdueCount > 0 ? 'text-status-danger' : 'text-ink'
            }`}
          >
            {dataLoading ? '–' : metrics.overdueCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-ink-muted">In progress</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
            {dataLoading ? '–' : metrics.inProgressCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-ink-muted">Goals average</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
            {dataLoading ? '–' : goals.length > 0 ? `${metrics.goalAvg}%` : '–'}
          </p>
        </div>
      </div>

      {/* Optional starter prompt for empty new accounts */}
      {showSampleOffer && (
        <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl border border-accent-border bg-accent-soft px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-accent-text">
              Start with an empty slate or load a sample semester
            </p>
            <p className="mt-0.5 text-xs text-accent-text/80">
              Adds 3 example courses, 4 tasks and assignments, and 2 personal goals you can edit or delete anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSeedSample()}
            disabled={seeding}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {seeding ? 'Adding...' : 'Add Sample Semester'}
          </button>
        </div>
      )}

      {/* Quick-add bar */}
      <form
        onSubmit={(e) => void handleQuickAdd(e)}
        className="mt-6 rounded-xl border border-border bg-surface p-3"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            maxLength={LIMITS.TASK_TITLE_MAX}
            placeholder="Quick add a daily activity or assignment..."
            aria-label="New task title"
            className="min-w-0 flex-1 rounded-lg bg-transparent px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:bg-canvas focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim() || quickSubmitting}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
          <div className="flex items-center gap-0.5 rounded-lg bg-surface-muted p-0.5">
            <button
              type="button"
              onClick={() => setQuickKind('activity')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                quickKind === 'activity'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Daily Activity
            </button>
            <button
              type="button"
              onClick={() => setQuickKind('assignment')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                quickKind === 'assignment'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Assignment
            </button>
          </div>

          <input
            type="date"
            value={quickDueDate}
            onChange={(e) => setQuickDueDate(e.target.value)}
            aria-label="Due date"
            className="rounded-md border border-border bg-canvas px-2.5 py-1 font-mono text-xs text-ink-secondary focus:border-accent focus:outline-none"
          />

          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="rounded-md border border-border bg-canvas px-2.5 py-1 text-xs text-ink-secondary focus:border-accent focus:outline-none"
          >
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>

          {courses.length > 0 && (
            <select
              value={quickCourseId}
              onChange={(e) => setQuickCourseId(e.target.value)}
              aria-label="Course"
              className="rounded-md border border-border bg-canvas px-2.5 py-1 text-xs text-ink-secondary focus:border-accent focus:outline-none"
            >
              <option value="">No course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </form>

      {/* Filter & search toolbar */}
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1">
          {(
            [
              { id: 'all', label: 'Open' },
              { id: 'assignment', label: 'Assignments' },
              { id: 'activity', label: 'Activities' },
              { id: 'done', label: 'Completed' },
            ] as Array<{ id: FocusFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[190px] flex-1 sm:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-full rounded-lg border border-border bg-surface py-1.5 pr-3 pl-8 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink-secondary focus:border-accent focus:outline-none"
          >
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {selectedCourseFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCourseFilter('all')}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-accent hover:bg-surface-muted whitespace-nowrap shrink-0"
            >
              Clear course ({courseMap.get(selectedCourseFilter)?.code || 'Course'})
            </button>
          )}
        </div>
      </div>

      {/* Task list groups */}
      <div className="mt-6 space-y-7">
        {dataLoading ? (
          <div className="rounded-xl border border-border bg-surface divide-y divide-border">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-center gap-3 px-5 py-4">
                <div className="h-5 w-5 animate-pulse rounded-full bg-surface-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 animate-pulse rounded bg-surface-muted" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-surface-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
            <p className="text-sm font-medium text-ink">
              {searchQuery || selectedCourseFilter !== 'all' || priorityFilter !== 'all'
                ? 'No matching tasks found'
                : filter === 'done'
                  ? 'No completed items yet'
                  : 'Your focus list is clear'}
            </p>
            <p className="mt-1.5 text-xs text-ink-muted">
              {searchQuery || selectedCourseFilter !== 'all' || priorityFilter !== 'all'
                ? 'Try adjusting your search or filter selections.'
                : 'Add a daily activity or assignment above to map out your study day.'}
            </p>
            {!(searchQuery || selectedCourseFilter !== 'all' || priorityFilter !== 'all') && filter !== 'done' && (
              <button
                type="button"
                onClick={() => onOpenNewTaskModal({ kind: 'assignment', dueDate: getTodayIso() })}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-surface-muted"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create assignment
              </button>
            )}
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.id}>
              <div className="mb-2.5 flex items-baseline gap-2 px-1">
                <h2
                  className={`text-sm font-semibold ${
                    group.id === 'overdue' ? 'text-status-danger' : 'text-ink'
                  }`}
                >
                  {group.label}
                </h2>
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  {group.items.length}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-border bg-surface divide-y divide-border">
                {group.items.map((task: TaskItem) => {
                  const course = task.courseId ? courseMap.get(task.courseId) : undefined;
                  const color = getCourseColorMeta(course?.colorKey);
                  const done = task.status === 'done';
                  const overdue = isOverdue(task.dueDate, done);
                  const subDone = task.subtasks.filter((s) => s.done).length;
                  const subTotal = task.subtasks.length;

                  return (
                    <div
                      key={task.id}
                      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-muted/60 sm:px-5"
                    >
                      <button
                        type="button"
                        onClick={() => void setTaskStatus(task.id, done ? 'todo' : 'done')}
                        aria-label={done ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          done
                            ? 'border-status-done bg-status-done text-white'
                            : 'border-border-strong bg-surface hover:border-accent'
                        }`}
                      >
                        {done && <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenTask(task.id)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-4 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate text-sm font-medium ${
                              done ? 'text-ink-muted line-through' : 'text-ink'
                            }`}
                          >
                            {task.title}
                          </p>
                          {/* Unboxed typographic metadata with middot separators */}
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                            {course && (
                              <>
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-secondary">
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${color.dotClass}`}
                                    aria-hidden="true"
                                  />
                                  {course.code}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{task.kind === 'assignment' ? 'Assignment' : 'Activity'}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                task.priority === 'high' && !done
                                  ? 'font-medium text-status-danger'
                                  : task.priority === 'medium' && !done
                                    ? 'text-ink-secondary'
                                    : ''
                              }
                            >
                              {getPriorityLabel(task.priority)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatMinutes(task.estimatedMinutes)}
                            </span>
                            {subTotal > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {subDone}/{subTotal} steps
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          {task.dueDate && (
                            <span
                              className={`hidden font-mono text-xs tabular-nums sm:inline ${
                                overdue
                                  ? 'font-medium text-status-danger'
                                  : isDueToday(task.dueDate) && !done
                                    ? 'font-medium text-accent'
                                    : 'text-ink-muted'
                              }`}
                            >
                              {formatShortDate(task.dueDate)}
                            </span>
                          )}
                          <ChevronRight
                            className="h-4 w-4 text-ink-muted opacity-50 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
