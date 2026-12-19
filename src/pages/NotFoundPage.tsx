import { Link } from 'react-router';
import { useI18n } from '@/i18n';
export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <section className="panel center">
      <img className="heroArt" src="./art/empty.svg" alt="" />
      <h1>{t('errors.notFoundTitle')}</h1>
      <Link to="/">{t('errors.goHome')}</Link>
    </section>
  );
}
