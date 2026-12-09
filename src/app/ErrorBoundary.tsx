import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Route-level isolation: one broken feature must not take down the whole study app. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("OpenStart route error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="page narrow">
        <div className="card error-card">
          <p className="eyebrow">SOMETHING WENT WRONG</p>
          <h2>This screen could not be loaded.</h2>
          <p className="muted">Your saved progress is still on this device. Try reloading this screen or return home.</p>
          <pre className="code-block">{this.state.error.message}</pre>
          <div className="lesson-actions">
            <button className="btn btn-primary" type="button" onClick={() => this.setState({ error: null })}>Try again</button>
            <a className="btn btn-ghost" href="/">Go home</a>
          </div>
        </div>
      </section>
    );
  }
}
