import { BookOpenCheck, Kanban, Target } from 'lucide-react';
import { useState } from 'react';
import { useTaskFlow } from '../context/TaskFlowContext';

const HERO_IMAGE = '/src/assets/images/welcome_study_desk_1797709945454.jpg';

export function WelcomeScreen() {
  const { signInWithGoogle, signingIn, syncError } = useTaskFlow();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-stretch lg:grid-cols-12">
        {/* Left editorial welcome & sign-in column */}
        <div className="flex flex-col justify-between px-6 py-10 sm:px-12 lg:col-span-6 lg:py-14">
          <header className="flex items-center justify-between">
            <span className="font-display text-lg font-semibold tracking-tight text-ink whitespace-nowrap shrink-0">
              TaskFlow
            </span>
            <span className="text-xs text-ink-muted whitespace-nowrap shrink-0">
              Student Workspace
            </span>
          </header>

          <main className="my-12 max-w-md lg:my-0">
            <h1 className="text-4xl font-semibold leading-[1.12] tracking-[-0.025em] text-ink sm:text-[2.75rem]">
              Calm structure for your semester.
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-ink-secondary">
              Keep daily activities, coursework assignments, and personal goals in one clear workspace. Sync everything across devices and break big deadlines into manageable steps whenever you need a hand.
            </p>

            <div className="mt-8">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-3 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>
              <p className="mt-3 text-xs text-ink-muted">
                Private to your account · Cloud synced automatically
              </p>
              {syncError && (
                <p className="mt-4 rounded-lg border border-red-200 bg-status-danger-soft px-3.5 py-2.5 text-xs text-status-danger">
                  {syncError}
                </p>
              )}
            </div>

            <div className="mt-10 border-t border-border pt-6">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div>
                  <BookOpenCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-ink">Daily Focus</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Prioritized list of today&apos;s tasks and routines.
                  </p>
                </div>
                <div>
                  <Kanban className="h-4 w-4 text-accent" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-ink">Assignment Board</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Track coursework from draft to submitted.
                  </p>
                </div>
                <div>
                  <Target className="h-4 w-4 text-accent" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-ink">Personal Goals</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Steady milestones across the full term.
                  </p>
                </div>
              </div>
            </div>
          </main>

          <footer className="text-xs text-ink-muted">
            Built for focused study days.
          </footer>
        </div>

        {/* Right full-bleed photographic frame */}
        <div className="hidden p-6 lg:col-span-6 lg:flex lg:p-8">
          <div className="relative h-full w-full overflow-hidden rounded-2xl border border-border bg-surface-muted">
            {!imageFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit minimalist oak student study desk with an open planner and ceramic mug near a tall window"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-stone-100 via-amber-50/50 to-stone-200 p-10 text-center">
                <BookOpenCheck className="h-10 w-10 text-accent" aria-hidden="true" />
                <p className="mt-4 font-display text-lg font-medium text-ink">
                  Ready for today&apos;s study session
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
