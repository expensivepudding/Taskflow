import React from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'Something unexpected happened.';
    try {
      const parsed = JSON.parse(displayMessage) as { error?: string; operationType?: string };
      if (parsed?.error) {
        displayMessage = parsed.error;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error): void {
    console.error('TaskFlow ErrorBoundary caught error:', error);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-6 py-12">
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8">
            <p className="text-xs font-medium text-accent">Workspace Notice</p>
            <h1 className="mt-2 text-xl font-semibold text-ink">
              We ran into a sync issue
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              {this.state.message}
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reload workspace
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
