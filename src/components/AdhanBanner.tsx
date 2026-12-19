import { useEffect, useSyncExternalStore } from 'react';
import { adhanPlayer } from '@/services/adhanPlayer';
import { useI18n } from '@/i18n';
import { useSettings } from '@/stores/settings';
import { Dialog, useCopy } from './Page';
export function AdhanBanner() {
  const { playing, label } = useSyncExternalStore(adhanPlayer.subscribe, adhanPlayer.getState);
  const { playbackVolume } = useSettings(),
    { t } = useI18n(),
    c = useCopy();
  useEffect(() => adhanPlayer.setVolume(playbackVolume), [playbackVolume]);
  return playing ? (
    <Dialog title={label || c('Local sound', 'الصوت المحلي')} onClose={adhanPlayer.stop}>
      <button onClick={adhanPlayer.stop}>{t('adhan.stop')}</button>
    </Dialog>
  ) : null;
}
