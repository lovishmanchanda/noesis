import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Short name of the part that failed, for the message. */
  where?: string;
}

/**
 * Catches a crash while drawing a screen, so one broken screen shows a message and a way out
 * instead of a blank page. Saved work is untouched: it lives in browser storage, not in the screen.
 */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Only the console sees the details; nothing is sent anywhere.
    console.error('A screen failed to draw', error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="notice error" role="alert">
        <p>
          <strong>{this.props.where ?? 'This screen'} could not be shown.</strong> Your saved work
          is safe. Reloading the page usually clears it; if it comes back, go to another screen and
          return.
        </p>
        <p className="mono small">{error.message}</p>
        <div className="row">
          <button type="button" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
          <button type="button" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </div>
      </div>
    );
  }
}
