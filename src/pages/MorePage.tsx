import { Link } from 'react-router';
import { useI18n } from '@/i18n';
import { useLinks } from '@/components/navigation';
import { Page } from '@/components/Page';
export default function MorePage() {
  return (
    <Page title={useI18n().t('nav.more')}>
      <div className="panel">
        {useLinks()
          .slice(4, -1)
          .map(({ to, label, Icon }) => (
            <Link className="item" key={to} to={to}>
              <span className="row">
                <Icon />
                {label}
              </span>
            </Link>
          ))}
      </div>
    </Page>
  );
}
