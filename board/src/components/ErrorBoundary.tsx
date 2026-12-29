import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  /** What is inside, as the message names it. */
  part: string;
  /** What the part is drawn from: when one of these changes, a failed part is drawn again. */
  resetKeys: readonly unknown[];
  /** Given for a part that lies over the page: its message lies there too and can be closed. */
  onClose?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  failure: string | null;
}

/** Keeps the failure of one part of the page from taking the others away, and the drafts of the reviews with them. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failure: null };

  static getDerivedStateFromError(failure: unknown): ErrorBoundaryState {
    return { failure: failure instanceof Error ? failure.message : String(failure) };
  }

  componentDidUpdate(before: ErrorBoundaryProps, { failure }: ErrorBoundaryState) {
    // Only a failure that was there before the change: one that has come with it would come again.
    if (failure !== null && before.resetKeys.some((key, i) => key !== this.props.resetKeys[i])) this.retry();
  }

  retry = () => this.setState({ failure: null });

  render() {
    const { part, onClose, children } = this.props;
    if (this.state.failure === null) return children;
    return (
      <div className={onClose ? 'error part-error over' : 'error part-error'} role="alert">
        <span>
          Cannot show {part}: {this.state.failure}
        </span>
        <button type="button" className="btn ghost dlg-btn" onClick={this.retry}>
          Try again
        </button>
        {onClose && (
          <button type="button" className="btn ghost dlg-btn" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    );
  }
}
