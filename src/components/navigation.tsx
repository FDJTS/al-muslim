import {
  House,
  Sun,
  BookOpen,
  Leaf,
  Compass,
  CalendarDays,
  Settings2,
  BookMarked,
  NotebookPen,
  ShieldCheck,
  Info,
  Moon,
  Ellipsis,
  Sparkle,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { useSettings } from '@/stores/settings';
import { useCopy } from './Page';
export function useLinks() {
  const {
    dictionary: { nav, settings },
  } = useI18n();
  const { myDay } = useSettings();
  const c = useCopy();
  return [
    { to: '/', label: nav.home, Icon: House },
    { to: '/prayers', label: nav.prayers, Icon: Sun },
    { to: '/quran', label: nav.quran, Icon: BookOpen },
    { to: '/adhkar', label: nav.adhkar, Icon: Leaf },
    { to: '/qiblah', label: nav.qiblah, Icon: Compass },
    { to: '/calendar', label: nav.calendar, Icon: CalendarDays },
    { to: '/khatma', label: c('Khatma', 'الختمة'), Icon: BookMarked },
    { to: '/ramadan', label: c('Ramadan', 'رمضان'), Icon: Moon },
    ...(myDay ? [{ to: '/day', label: c('My day', 'يومي'), Icon: NotebookPen }] : []),
    { to: '/settings', label: nav.settings, Icon: Settings2 },
    { to: '/trust', label: c('Sources & privacy', 'المصادر والخصوصية'), Icon: ShieldCheck },
    { to: '/about', label: settings.about, Icon: Info },
    { to: '/whats-new', label: c('What’s new', 'ما الجديد'), Icon: Sparkle },
    { to: '/more', label: nav.more, Icon: Ellipsis },
  ];
}
