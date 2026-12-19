import {
  Bell,
  BookOpen,
  Globe,
  Info,
  MapPin,
  PanelsTopLeft,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  SwatchBook,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { widgetsSupported } from '@/services/widgets';
import { useCopy } from './Page';
import { normalizeArabic } from '@/domain/quran/search';
export function usePreferences() {
  const {
      dictionary: { settings: d, nav },
    } = useI18n(),
    c = useCopy();
  return [
    {
      key: 'home',
      Icon: Settings,
      label: c('General', 'عام'),
      terms: [nav.home, c('My day', 'يومي'), c('Layout', 'الترتيب'), d.timeFormat],
    },
    {
      key: 'appearance',
      Icon: SwatchBook,
      label: d.appearance,
      terms: [d.theme, ...Object.values(d.themes), c('Palette', 'الألوان')],
    },
    { key: 'language', Icon: Globe, label: d.language, terms: ['العربية', 'English'] },
    {
      key: 'location',
      Icon: MapPin,
      label: d.location,
      terms: [c('City', 'المدينة'), 'GPS', c('Travel', 'السفر')],
    },
    {
      key: 'prayer',
      Icon: Sun,
      label: c('Prayer calculations', 'حساب المواقيت'),
      terms: [d.madhab, d.method, d.hijriAdjustment, c('Offsets', 'التعديلات')],
    },
    {
      key: 'notifications',
      Icon: Bell,
      label: d.notifications,
      terms: [d.notificationSound, d.soundAdhan, d.notificationStatus, d.exactAlarms],
    },
    {
      key: 'quran',
      Icon: BookOpen,
      label: c('Quran & audio', 'القرآن والصوت'),
      terms: [d.readingProgress, d.keepAwake, c('Reciter volume', 'القارئ مستوى الصوت')],
    },
    ...(widgetsSupported || window.alMuslimDesktop
      ? [
          {
            key: 'widgets',
            Icon: PanelsTopLeft,
            label: c('Widgets', 'الأدوات المصغرة'),
            terms: [c('Windows', 'النوافذ')],
          },
        ]
      : []),
    {
      key: 'privacy',
      Icon: ShieldCheck,
      label: c('Privacy & data', 'الخصوصية والبيانات'),
      terms: [c('Backup restore export log', 'النسخ الاحتياطي استعادة تصدير سجل الأخطاء')],
    },
    { key: 'updates', Icon: RefreshCw, label: c('Updates', 'التحديثات'), terms: [d.version] },
    { key: 'about', Icon: Info, label: d.about, terms: [d.license, d.developer] },
  ];
}
export function includesQuery(query: string, terms: string[]) {
  const normalized = normalizeArabic(query.toLowerCase().trim());
  return !normalized || terms.some((s) => normalizeArabic(s.toLowerCase()).includes(normalized));
}
