import { Component } from "react";
import { AlertTriangle } from "lucide-react";

import { Button } from "./clinical/Button";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page render error:", error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { t } = this.props;
    return (
      <div className="mx-auto mt-16 max-w-lg rounded-xl bg-surface shadow-clinical p-8 text-center">
        <AlertTriangle size={24} className="mx-auto text-status-follow-up" />
        <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
          {t.errorBoundaryTitle}
        </h2>
        <p className="mt-1 text-sm text-ink-3">
          {t.errorBoundaryBody}
        </p>
        <Button
          className="mt-4"
          onClick={() => {
            this.setState({ error: null });
            this.props.onReset?.();
          }}
        >
          {t.errorBoundaryAction}
        </Button>
      </div>
    );
  }
}
