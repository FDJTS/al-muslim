import type { ReactNode } from 'react';
import { useI18n } from '@/i18n';
export function LoadingState() {
  return <p role="status">{useI18n().t('common.loading')}</p>;
}
export function ErrorState({ actions, onRetry }: { actions?: ReactNode; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <section role="alert" className="panel center">
      <h2>{t('errors.title')}</h2>
      {onRetry && <button onClick={onRetry}>{t('common.retry')}</button>}
      {actions}
    </section>
  );
}
