import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  errorMessage: string | null;
}

export class FirebaseErrorBoundary extends Component<Props, State> {
  state: State = { errorMessage: null };

  static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'Something went wrong.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        display = `Sync error (${parsed.operationType || 'read'}): ${parsed.error}`;
      }
    } catch {
      // Keep plain error message
    }
    return { errorMessage: display };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
            <AlertTriangle
              className="mx-auto h-8 w-8 text-rose-600"
              aria-hidden="true"
            />
            <h1 className="mt-3 font-display text-lg font-semibold text-slate-900">
              Vatsaru hit a snag
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ errorMessage: null })}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Continue
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
