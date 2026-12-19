import { recordFault } from '@/services/diagnostics';
import { Component, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { ErrorState } from './states';

function Fallback() {
  const { t } = useI18n();
  return (
    <ErrorState
      actions={
        <button className="primary" onClick={() => window.location.reload()}>
          {t('errors.reload')}
        </button>
      }
    />
  );
}

/**
 * Catches rendering errors so the user sees a calm message and a way out
 * instead of a blank screen or a stack trace.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    recordFault('render');
  }

  render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}
