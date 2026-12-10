import { Component, type ErrorInfo, type ReactNode } from 'react';
import ErrorPage from '@/components/ErrorPage';
import { reportClientError } from '@/services/apiClient';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('JomSubuh UI error:', error, info);
    reportClientError(error, 'react-error-boundary');
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorPage
          code="500"
          onRetry={() => {
            this.setState({ hasError: false });
            window.location.reload();
          }}
        />
      );
    }
    return this.props.children;
  }
}
