import { Component, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Link } from "@tanstack/react-router";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[Vorzeliqzy Error]", error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6">
          <div className="max-w-sm w-full vz-card p-6 text-center">
            <div className="grid size-16 place-items-center rounded-2xl bg-destructive/10 mx-auto mb-4">
              <AlertTriangle className="size-8 text-destructive" />
            </div>
            <h2 className="font-display text-lg font-bold mb-2">Something went wrong</h2>
            <p className="text-sm text-muted-foreground mb-1">
              The app encountered an unexpected error.
            </p>
            {this.state.error && (
              <p className="text-[11px] text-muted-foreground/60 mb-4 font-mono truncate">
                {this.state.error.message}
              </p>
            )}
            <div className="flex gap-2 justify-center">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.reload();
                }}
                className="vz-btn-gold inline-flex items-center gap-2 px-4 py-2.5 text-sm"
              >
                <RefreshCw className="size-4" />
                Reload
              </button>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold transition-all hover:bg-surface-raised"
              >
                <Home className="size-4" />
                Home
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
