import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-lg rounded-lg border border-border bg-surface p-6">
        <h1 className="text-lg font-semibold">This page hit an error</h1>
        <p className="mt-2 text-sm text-muted">{this.state.error.message}</p>
        <button
          type="button"
          className="mt-4 rounded-md bg-strong px-4 py-2 text-sm font-medium text-on-strong"
          onClick={() => this.setState({ error: null })}
        >
          Try again
        </button>
      </div>
    );
  }
}
