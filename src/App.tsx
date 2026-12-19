import { Menu, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AiDailyPlanModal } from './components/AiDailyPlanModal';
import { CoursesView } from './components/CoursesView';
import { DailyFocusView } from './components/DailyFocusView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoalsView } from './components/GoalsView';
import { KanbanBoardView } from './components/KanbanBoardView';
import { Sidebar } from './components/Sidebar';
import { TaskDrawer } from './components/TaskDrawer';
import { ToastStack } from './components/ToastStack';
import { WelcomeScreen } from './components/WelcomeScreen';
import { TaskFlowProvider, useTaskFlow } from './context/TaskFlowContext';
import type { TaskKind, TaskStatus, WorkspaceView } from './types/taskflow';

const VIEW_LABELS: Record<WorkspaceView, string> = {
  focus: 'Daily Focus',
  board: 'Assignments Board',
  goals: 'Personal Goals',
  courses: 'Courses',
};

function WorkspaceShell() {
  const { user, authReady, tasks, syncError } = useTaskFlow();

  const [activeView, setActiveView] = useState<WorkspaceView>('focus');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Task inspector drawer state (create or edit)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [drawerPreset, setDrawerPreset] = useState<{
    kind?: TaskKind;
    status?: TaskStatus;
    dueDate?: string;
  }>();

  // AI daily planner modal state
  const [aiPlanOpen, setAiPlanOpen] = useState(false);

  const editingTask = useMemo(
    () => (editingTaskId ? tasks.find((t) => t.id === editingTaskId) || null : null),
    [editingTaskId, tasks]
  );

  const openTaskById = (taskId: string) => {
    setEditingTaskId(taskId);
    setDrawerPreset(undefined);
    setDrawerOpen(true);
  };

  const openNewTask = (preset?: { kind?: TaskKind; status?: TaskStatus; dueDate?: string }) => {
    setEditingTaskId(null);
    setDrawerPreset(preset);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingTaskId(null);
    setDrawerPreset(undefined);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="text-center">
          <p className="font-display text-lg font-semibold tracking-tight text-ink">TaskFlow</p>
          <p className="mt-1.5 text-xs text-ink-muted">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <WelcomeScreen />
        <ToastStack />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        selectedCourseFilter={selectedCourseFilter}
        onSelectCourseFilter={setSelectedCourseFilter}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean single-row contextual header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-canvas/95 px-4 backdrop-blur-sm sm:h-16 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-ink-muted sm:inline whitespace-nowrap shrink-0">
                TaskFlow
              </span>
              <span className="hidden text-ink-muted sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-medium text-ink">{VIEW_LABELS[activeView]}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              openNewTask({
                kind: activeView === 'board' ? 'assignment' : 'activity',
              })
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Task
          </button>
        </header>

        {syncError && (
          <div className="mx-5 mt-4 rounded-lg border border-red-200 bg-status-danger-soft px-4 py-2.5 text-xs text-status-danger sm:mx-8">
            {syncError}
          </div>
        )}

        <main className="flex-1">
          {activeView === 'focus' && (
            <DailyFocusView
              selectedCourseFilter={selectedCourseFilter}
              onSelectCourseFilter={setSelectedCourseFilter}
              onOpenTask={openTaskById}
              onOpenAiPlanner={() => setAiPlanOpen(true)}
              onOpenNewTaskModal={openNewTask}
            />
          )}
          {activeView === 'board' && (
            <KanbanBoardView
              selectedCourseFilter={selectedCourseFilter}
              onSelectCourseFilter={setSelectedCourseFilter}
              onOpenTask={openTaskById}
              onOpenNewTaskModal={openNewTask}
            />
          )}
          {activeView === 'goals' && <GoalsView />}
          {activeView === 'courses' && (
            <CoursesView
              onJumpToCourseTasks={(courseId) => {
                setSelectedCourseFilter(courseId);
                setActiveView('focus');
              }}
            />
          )}
        </main>
      </div>

      <TaskDrawer
        open={drawerOpen}
        task={editingTask}
        preset={drawerPreset}
        onClose={closeDrawer}
      />

      <AiDailyPlanModal
        open={aiPlanOpen}
        onClose={() => setAiPlanOpen(false)}
        onStartTask={openTaskById}
      />

      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TaskFlowProvider>
        <WorkspaceShell />
      </TaskFlowProvider>
    </ErrorBoundary>
  );
}
