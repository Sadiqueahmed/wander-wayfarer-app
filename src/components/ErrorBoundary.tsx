import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { reportError } from "@/lib/telemetry/sentry";

interface Props {
  children: ReactNode;
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Global error boundary. Catches render-time errors in the tree below it,
 * logs them, and renders a friendly recovery screen instead of a blank page.
 */
class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
    reportError(error, { componentStack: info.componentStack });
    try {
      // Local copy for the diagnostics panel; Sentry gets it above.
      const payload = {
        message: error.message,
        stack: error.stack,
        componentStack: info.componentStack,
        url: window.location.href,
        ua: navigator.userAgent,
        at: new Date().toISOString(),
      };
      const key = "tw_error_log";
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push(payload);
      localStorage.setItem(key, JSON.stringify(prev.slice(-20)));
    } catch {
      /* ignore */
    }
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);

    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background p-6">
        <div className="max-w-md w-full rounded-xl border bg-card text-card-foreground shadow-sm p-6 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="text-lg font-semibold mb-1">Something went wrong</h1>
          <p className="text-sm text-muted-foreground mb-4">
            An unexpected error interrupted this page. You can try again or head home.
          </p>
          {import.meta.env.DEV && (
            <pre className="text-left text-xs bg-muted rounded p-2 mb-4 overflow-auto max-h-40">
              {error.message}
            </pre>
          )}
          <div className="flex gap-2 justify-center">
            <Button variant="outline" onClick={this.reset}>
              <RotateCcw className="h-4 w-4 mr-2" /> Try again
            </Button>
            <Button onClick={() => { window.location.href = "/"; }}>
              <Home className="h-4 w-4 mr-2" /> Go home
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;