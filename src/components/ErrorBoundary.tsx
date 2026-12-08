import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

function formatFriendlyError(rawMessage: string): string {
  if (!rawMessage) return 'An unexpected rendering error occurred.';
  try {
    const parsed = JSON.parse(rawMessage) as { error?: string; operationType?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Access was denied by BETH EVENTS UG security rules for this action.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error string
  }
  return rawMessage;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: formatFriendlyError(error?.message || ''),
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('BETH EVENTS UG UI ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleReset = () => {
    this.props.onReset?.();
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--theme-bg)] text-[var(--theme-ink)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
            <div className="flex items-center gap-2.5 text-[#9F1239]">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="font-display text-lg font-extrabold text-[var(--theme-primary)]">
                Something went wrong
              </h1>
            </div>
            <p className="text-sm text-[var(--theme-ink-muted)] leading-relaxed">
              BETH EVENTS UG encountered an issue while loading this workspace. You can reset the view to
              continue safely.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs font-mono-tabular bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-lg p-3 text-[var(--theme-ink)] break-words">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-4 py-3 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload View</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
