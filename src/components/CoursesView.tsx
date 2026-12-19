import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';
import { COURSE_COLORS, getCourseColorMeta, LIMITS } from '../lib/validation';
import type { Course, CourseColorKey } from '../types/taskflow';

interface CoursesViewProps {
  onJumpToCourseTasks: (courseId: string) => void;
}

export function CoursesView({ onJumpToCourseTasks }: CoursesViewProps) {
  const { courses, tasks, dataLoading, createCourse, updateCourse, deleteCourse } = useTaskFlow();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [colorKey, setColorKey] = useState<CourseColorKey>('amber');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setInstructor('');
    setColorKey('amber');
    setModalOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    setCode(course.code);
    setName(course.name);
    setInstructor(course.instructor || '');
    setColorKey(course.colorKey);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || saving) return;
    setSaving(true);
    try {
      if (editing) {
        await updateCourse(editing.id, {
          code: code.trim(),
          name: name.trim(),
          instructor: instructor.trim(),
          colorKey,
        });
      } else {
        await createCourse({
          code: code.trim(),
          name: name.trim(),
          instructor: instructor.trim(),
          colorKey,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-5 py-7 sm:px-8 lg:py-9">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Courses
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Organize your classes so assignments and study blocks stay clearly grouped across TaskFlow.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Course
        </button>
      </div>

      <div className="mt-6">
        {dataLoading ? (
          <div className="rounded-xl border border-border bg-surface divide-y divide-border">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-16 animate-pulse px-5 py-4" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
            <p className="text-sm font-medium text-ink">No courses added yet</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              Add your classes for the current term to tag assignments and filter your Kanban board.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add first course
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-surface divide-y divide-border">
            {courses.map((course) => {
              const color = getCourseColorMeta(course.colorKey);
              const openCount = tasks.filter(
                (t) => t.courseId === course.id && t.status !== 'done'
              ).length;
              const doneCount = tasks.filter(
                (t) => t.courseId === course.id && t.status === 'done'
              ).length;

              return (
                <div
                  key={course.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface-muted/50 sm:flex-row sm:items-center"
                >
                  <button
                    type="button"
                    onClick={() => onJumpToCourseTasks(course.id)}
                    className="flex min-w-0 flex-1 items-start gap-3.5 text-left sm:items-center"
                  >
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full sm:mt-0 ${color.dotClass}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-mono text-xs font-medium text-ink-secondary">
                          {course.code}
                        </span>
                        <span className="truncate text-sm font-semibold text-ink">
                          {course.name}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {course.instructor ? (
                          <>
                            <span>{course.instructor}</span>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                          </>
                        ) : null}
                        <span className="font-mono tabular-nums">{openCount} open</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{doneCount} done</span>
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onJumpToCourseTasks(course.id)}
                      className="rounded-md px-2.5 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft whitespace-nowrap shrink-0"
                    >
                      View tasks
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(course)}
                      aria-label={`Edit ${course.code}`}
                      className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCourse(course.id)}
                      aria-label={`Delete ${course.code}`}
                      className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-status-danger-soft hover:text-status-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="course-modal-title" className="text-lg font-semibold text-ink">
                {editing ? 'Edit Course' : 'Add Course'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close course modal"
                className="rounded-md p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label htmlFor="course-code" className="block text-xs font-medium text-ink-secondary">
                    Code
                  </label>
                  <input
                    id="course-code"
                    type="text"
                    required
                    maxLength={LIMITS.COURSE_CODE_MAX}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="CS 201"
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm uppercase text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="course-name" className="block text-xs font-medium text-ink-secondary">
                    Course name
                  </label>
                  <input
                    id="course-name"
                    type="text"
                    required
                    maxLength={LIMITS.COURSE_NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Data Structures"
                    className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="course-instructor" className="block text-xs font-medium text-ink-secondary">
                  Instructor (optional)
                </label>
                <input
                  id="course-instructor"
                  type="text"
                  maxLength={LIMITS.INSTRUCTOR_MAX}
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  placeholder="Prof. Elena Martinez"
                  className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-ink-secondary">Color marker</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {COURSE_COLORS.map((swatch) => {
                    const selected = colorKey === swatch.key;
                    return (
                      <button
                        key={swatch.key}
                        type="button"
                        onClick={() => setColorKey(swatch.key)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-accent bg-accent-soft text-accent-text'
                            : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${swatch.dotClass}`} aria-hidden="true" />
                        {swatch.label}
                      </button>
                    );
                  })}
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
                  disabled={!code.trim() || !name.trim() || saving}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
