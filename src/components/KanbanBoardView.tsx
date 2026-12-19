import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useMemo, useState, type DragEvent } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';
import { formatMinutes, formatShortDate, isDueToday, isOverdue } from '../lib/dates';
import { getCourseColorMeta, getPriorityLabel } from '../lib/validation';
import type { Course, TaskItem, TaskPriority, TaskStatus } from '../types/taskflow';

interface KanbanBoardViewProps {
  selectedCourseFilter: string;
  onSelectCourseFilter: (courseId: string) => void;
  onOpenTask: (taskId: string) => void;
  onOpenNewTaskModal: (preset?: { kind?: 'assignment'; status?: TaskStatus }) => void;
}

const COLUMNS: Array<{ id: TaskStatus; label: string; hint: string }> = [
  { id: 'todo', label: 'To Do', hint: 'Queued coursework' },
  { id: 'in_progress', label: 'In Progress', hint: 'Actively working' },
  { id: 'review', label: 'In Review', hint: 'Drafting & proofreading' },
  { id: 'done', label: 'Submitted', hint: 'Completed assignments' },
];

export function KanbanBoardView({
  selectedCourseFilter,
  onSelectCourseFilter,
  onOpenTask,
  onOpenNewTaskModal,
}: KanbanBoardViewProps) {
  const { courses, tasks, dataLoading, setTaskStatus } = useTaskFlow();

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<TaskStatus | null>(null);

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const assignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (task.kind !== 'assignment') return false;
      if (selectedCourseFilter !== 'all' && task.courseId !== selectedCourseFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (q) {
        const course = task.courseId ? courseMap.get(task.courseId) : undefined;
        const text = `${task.title} ${task.notes} ${course?.code || ''} ${course?.name || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, selectedCourseFilter, priorityFilter, searchQuery, courseMap]);

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, TaskItem[]> = {
      todo: [],
      in_progress: [],
      review: [],
      done: [],
    };
    for (const item of assignments) {
      map[item.status].push(item);
    }
    return map;
  }, [assignments]);

  const handleDragStart = (e: DragEvent<HTMLDivElement>, taskId: string) => {
    setDraggingId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropColumn !== status) setDropColumn(status);
  };

  const handleDragLeave = (status: TaskStatus) => {
    if (dropColumn === status) setDropColumn(null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, nextStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDropColumn(null);
    if (taskId) {
      void setTaskStatus(taskId, nextStatus);
    }
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDropColumn(null);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-[1360px] flex-col px-5 py-7 sm:px-8 lg:py-9">
      {/* Header & controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Assignments Board
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Drag cards across columns or use the arrows to move coursework from queue to submitted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assignments..."
              aria-label="Search assignments"
              className="w-full rounded-lg border border-border bg-surface py-1.5 pr-3 pl-8 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <select
            value={selectedCourseFilter}
            onChange={(e) => onSelectCourseFilter(e.target.value)}
            aria-label="Filter by course"
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink-secondary focus:border-accent focus:outline-none"
          >
            <option value="all">All courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code}
              </option>
            ))}
          </select>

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
        </div>
      </div>

      {/* 4-column board */}
      <div className="mt-6 grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col, colIndex) => {
          const colItems = grouped[col.id];
          const isDropTarget = dropColumn === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={() => handleDragLeave(col.id)}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`flex min-h-[340px] flex-col rounded-xl border p-3 transition-colors ${
                isDropTarget
                  ? 'border-accent bg-accent-soft/50'
                  : 'border-border bg-surface-muted/60'
              }`}
            >
              {/* Column header */}
              <div className="mb-3 flex items-baseline justify-between px-1">
                <div>
                  <h2 className="text-sm font-semibold text-ink">{col.label}</h2>
                  <p className="text-[11px] text-ink-muted">{col.hint}</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  {dataLoading ? '–' : colItems.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex flex-1 flex-col gap-2.5">
                {dataLoading ? (
                  <div className="h-24 animate-pulse rounded-lg border border-border bg-surface" />
                ) : colItems.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border-strong px-4 py-8 text-center">
                    <p className="text-xs text-ink-muted">
                      {isDropTarget ? 'Drop assignment here' : 'No assignments'}
                    </p>
                  </div>
                ) : (
                  colItems.map((task) => {
                    const course = task.courseId ? courseMap.get(task.courseId) : undefined;
                    const color = getCourseColorMeta(course?.colorKey);
                    const done = task.status === 'done';
                    const overdue = isOverdue(task.dueDate, done);
                    const subDone = task.subtasks.filter((s) => s.done).length;
                    const subTotal = task.subtasks.length;
                    const isDragging = draggingId === task.id;

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onDragEnd={handleDragEnd}
                        className={`group rounded-lg border border-border bg-surface p-3.5 transition-all hover:border-border-strong ${
                          isDragging ? 'opacity-45' : 'opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenTask(task.id)}
                          className="w-full text-left"
                        >
                          <p
                            className={`text-sm font-medium leading-snug ${
                              done ? 'text-ink-muted line-through' : 'text-ink'
                            }`}
                          >
                            {task.title}
                          </p>
                          {/* Unboxed metadata row */}
                          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-ink-muted">
                            {course && (
                              <>
                                <span className="inline-flex items-center gap-1 font-mono text-ink-secondary">
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${color.dotClass}`}
                                    aria-hidden="true"
                                  />
                                  {course.code}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span
                              className={
                                task.priority === 'high' && !done
                                  ? 'font-medium text-status-danger'
                                  : ''
                              }
                            >
                              {getPriorityLabel(task.priority)}
                            </span>
                            {task.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-mono tabular-nums ${
                                    overdue
                                      ? 'font-medium text-status-danger'
                                      : isDueToday(task.dueDate) && !done
                                        ? 'font-medium text-accent'
                                        : ''
                                  }`}
                                >
                                  {formatShortDate(task.dueDate)}
                                </span>
                              </>
                            )}
                          </div>
                        </button>

                        {/* Progress + accessible move controls */}
                        <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                            {subTotal > 0
                              ? `${subDone}/${subTotal} steps`
                              : formatMinutes(task.estimatedMinutes)}
                          </span>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={colIndex === 0}
                              onClick={() => void setTaskStatus(task.id, COLUMNS[colIndex - 1].id)}
                              aria-label={`Move "${task.title}" to previous column`}
                              className="rounded p-1 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={colIndex === COLUMNS.length - 1}
                              onClick={() => void setTaskStatus(task.id, COLUMNS[colIndex + 1].id)}
                              aria-label={`Move "${task.title}" to next column`}
                              className="rounded p-1 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Column quick add */}
              <button
                type="button"
                onClick={() => onOpenNewTaskModal({ kind: 'assignment', status: col.id })}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add assignment
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
