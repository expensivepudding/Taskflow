import { BookOpen, CalendarCheck, Columns3, LogOut, Target, X } from 'lucide-react';
import { useTaskFlow } from '../context/TaskFlowContext';
import { getCourseColorMeta } from '../lib/validation';
import type { WorkspaceView } from '../types/taskflow';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  selectedCourseFilter: string;
  onSelectCourseFilter: (courseId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof CalendarCheck;
}> = [
  { id: 'focus', label: 'Daily Focus', icon: CalendarCheck },
  { id: 'board', label: 'Assignments', icon: Columns3 },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'courses', label: 'Courses', icon: BookOpen },
];

export function Sidebar({
  activeView,
  onSelectView,
  selectedCourseFilter,
  onSelectCourseFilter,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, profile, courses, tasks, goals, signOutUser } = useTaskFlow();

  const openTaskCount = tasks.filter((t) => t.status !== 'done').length;
  const openAssignmentCount = tasks.filter(
    (t) => t.kind === 'assignment' && t.status !== 'done'
  ).length;
  const activeGoalCount = goals.filter((g) => g.status === 'active').length;

  const getCount = (viewId: WorkspaceView): number | null => {
    if (viewId === 'focus') return openTaskCount;
    if (viewId === 'board') return openAssignmentCount;
    if (viewId === 'goals') return activeGoalCount;
    if (viewId === 'courses') return courses.length;
    return null;
  };

  const displayName = profile?.displayName || user?.displayName || 'Student';
  const email = profile?.email || user?.email || '';
  const photoUrl = profile?.photoUrl || user?.photoURL || '';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'S';

  const content = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="flex flex-col">
        {/* Single-line brand mark */}
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <button
            type="button"
            onClick={() => {
              onSelectView('focus');
              onCloseMobile();
            }}
            className="font-display text-[17px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            TaskFlow
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Primary workspace navigation */}
        <nav className="px-3 pt-5" aria-label="Workspace">
          <p className="px-2.5 text-[11px] font-medium text-ink-muted">Workspace</p>
          <ul className="mt-2 space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              const count = getCount(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-accent-soft font-medium text-accent-text'
                        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-accent' : 'text-ink-muted'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count !== null && (
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isActive ? 'text-accent-text/80' : 'text-ink-muted'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Course filter shortcuts */}
        {courses.length > 0 && (
          <div className="mt-7 px-3">
            <div className="flex items-center justify-between px-2.5">
              <p className="text-[11px] font-medium text-ink-muted">Courses</p>
              {selectedCourseFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => onSelectCourseFilter('all')}
                  className="text-[11px] font-medium text-accent hover:text-accent-hover"
                >
                  Clear
                </button>
              )}
            </div>
            <ul className="mt-2 space-y-0.5">
              {courses.map((course) => {
                const color = getCourseColorMeta(course.colorKey);
                const isSelected = selectedCourseFilter === course.id;
                const courseTaskCount = tasks.filter(
                  (t) => t.courseId === course.id && t.status !== 'done'
                ).length;
                return (
                  <li key={course.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCourseFilter(isSelected ? 'all' : course.id);
                        if (activeView === 'goals' || activeView === 'courses') {
                          onSelectView('focus');
                        }
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                        isSelected
                          ? 'bg-surface-muted font-medium text-ink'
                          : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${color.dotClass}`}
                          aria-hidden="true"
                        />
                        <span className="truncate font-mono text-xs">{course.code}</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-ink-muted">
                        {courseTaskCount}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Signed-in profile & sign out */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 shrink-0 rounded-full border border-border object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-ink-secondary">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{displayName}</p>
            <p className="truncate text-xs text-ink-muted">{email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOutUser()}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed rail */}
      <aside className="hidden w-[248px] shrink-0 border-r border-border lg:block lg:sticky lg:top-0 lg:h-screen">
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-ink/25 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-[264px] border-r border-border bg-surface shadow-lg">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
