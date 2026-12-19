import { useState, useSyncExternalStore, useEffect, useMemo, useCallback, useRef, type ReactNode } from 'react';
import { Pause, Play, SkipForward, SkipBack, X, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router';
import { AYAH_REPEAT_OPTIONS, type AyahRepeat } from '@/domain/playback';
import { getReciter, RECITER_IDS } from '@/data/reciters';
import { PlayerContext } from '@/hooks/useRecitation';
import { useMediaControls } from '@/hooks/useMediaControls';
import { useNow } from '@/hooks/useNow';
import { RecitationPlayer } from '@/services/recitationPlayer';
import { loadRecitation } from '@/services/recitationRepository';
import { recordFault } from '@/services/diagnostics';
import { getSurah } from '@/services/quranRepository';
import { useI18n } from '@/i18n';
import { useSettings, updateSettings } from '@/stores/settings';
import { useJournal, updateJournal, journalStore } from '@/stores/journal';
import { surahDisplayName } from './quran';
import { Choice, Dialog, useCopy } from './Page';
import styles from './player.module.css';

function Progress({ player }: { player: RecitationPlayer }) {
  useNow(1000);
  const c = useCopy(),
    { position, duration } = player.getProgress();
  const time = (sec: number) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
  return duration ? (
    <div className={styles.seek} dir="ltr">
      <small>{time(position)}</small>
      <input
        type="range"
        aria-label={c('Seek', 'موضع التشغيل')}
        min={0}
        step=".25"
        max={duration}
        value={position}
        onChange={(e) => player.seekTo(Number(e.target.value))}
      />
      <small>{time(duration)}</small>
    </div>
  ) : null;
}
export function ReciterChoice() {
  const { reciter } = useSettings(),
    { t, language } = useI18n();
  return (
    <Choice
      label={t('quran.reciter')}
      value={reciter}
      onChange={(value) => updateSettings({ reciter: value })}
      text={(key) => getReciter(key).name[language]}
      options={RECITER_IDS}
    />
  );
}
export function PlayerProvider({ children }: { children: ReactNode }) {
  const [player] = useState(() => new RecitationPlayer());
  const [surah, setSurah] = useState(1),
    [full, expand] = useState(false),
    [speed, rate] = useState(1),
    [minutes, sleep] = useState(0),
    [loop, repeating] = useState(false);
  const { reciter, playbackVolume, ayahRepeat } = useSettings(),
    { queue } = useJournal();
  const state = useSyncExternalStore(player.subscribe, player.getState, player.getState);
  const i = useI18n(),
    { t, language } = i,
    c = useCopy(),
    artist = getReciter(reciter).name[language];
  const info = getSurah(surah)!,
    name = surahDisplayName(i, info);
  const title = state.leadIn
    ? name + ' · ' + t('quran.basmalah')
    : t('quran.ayahRef', { surah: name, ayah: state.ayah ?? 1 });
  const start = useCallback(
    (id: number, ayah: number, to?: number) => {
      const count = getSurah(id)?.ayahs;
      if (!count || ayah < 1 || ayah > count || (to !== undefined && (to < ayah || to > count))) return;
      player.stop();
      setSurah(id);
      repeating(to !== undefined);
      player.setLoop(to ? { from: ayah, to } : null);
      player.play(() => loadRecitation(reciter, id), ayah);
    },
    [player, reciter],
  );
  const stop = useCallback(() => {
    player.stop();
    sleep(0);
    expand(false);
  }, [player]);
  const controls = useMemo(
    () => ({
      pause: () => player.pause(),
      resume: () => player.resume(),
      stop,
      next: () => player.next(),
      previous: () => player.previous(),
      progress: () => player.getProgress(),
      seekTo: (n: number) => player.seekTo(n),
    }),
    [player, stop],
  );
  useEffect(() => () => player.stop(), [player]);
  useEffect(() => {
    player.setRepeat(ayahRepeat);
    player.setVolume(playbackVolume);
    player.setRate(speed);
  }, [player, ayahRepeat, playbackVolume, speed]);
  useEffect(() => {
    if (!minutes) return;
    const timer = window.setTimeout(stop, minutes * 60000);
    return () => window.clearTimeout(timer);
  }, [minutes, stop]);
  useEffect(() => {
    player.setFinishListener(() => {
      const [next, ...rest] = journalStore.get().queue;
      if (next) {
        updateJournal({ queue: rest });
        start(next, 1);
      } else stop();
    });
    return () => player.setFinishListener();
  }, [player, start, stop]);
  useEffect(() => {
    if (state.status === 'playing' && state.ayah) updateJournal({ lastAudio: { surah, ayah: state.ayah } });
    if (state.status === 'error') recordFault('playback');
  }, [state.status, state.ayah, surah]);
  const lastReciter = useRef(reciter);
  useEffect(() => {
    if (lastReciter.current === reciter) return;
    lastReciter.current = reciter;
    const previous = player.getState();
    if (previous.status !== 'idle' && previous.ayah) player.changeSource(() => loadRecitation(reciter, surah));
  }, [player, reciter, surah]);
  const labels = {
    channel: t('quran.playerChannel'),
    play: t('quran.play'),
    pause: t('quran.pause'),
    stop: t('quran.stopListening'),
    next: t('quran.nextAyah'),
    previous: t('quran.previousAyah'),
  };
  useMediaControls(
    { ...controls, state, ayah: state.ayah, playFrom: (ayah) => start(surah, ayah) },
    { title, artist, album: t('quran.title'), hasNext: (state.ayah ?? 0) < info.ayahs, labels },
  );
  const playing = state.status === 'playing';
  const buttons = (
    <div className="row" dir="ltr">
      <button className="icon" onClick={controls.previous} aria-label={labels.previous}>
        <SkipBack />
      </button>
      <button
        className="primary"
        disabled={state.status === 'loading'}
        onClick={playing ? controls.pause : controls.resume}
        aria-label={playing ? labels.pause : labels.play}
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <button
        className="icon"
        disabled={state.ayah === info.ayahs}
        onClick={controls.next}
        aria-label={labels.next}
      >
        <SkipForward />
      </button>
    </div>
  );
  const detail =
    state.status === 'error'
      ? t(state.error === 'offline' ? 'quran.audioOffline' : 'quran.audioFailed')
      : state.status === 'loading'
        ? t('quran.audioLoading')
        : artist;
  return (
    <PlayerContext.Provider value={{ surah, ayah: state.ayah, start }}>
      {children}
      {state.status !== 'idle' && (
        <section className={styles.bar} aria-label={labels.channel} data-player>
          <Link to={'/quran/' + surah + '?ayah=' + state.ayah}>
            {title}
            <small role="status">{detail}</small>
          </Link>
          {buttons}
          <div className="row">
            <button className="icon" aria-label={labels.channel} onClick={() => expand(true)}>
              <SlidersHorizontal />
            </button>
            <button className="icon" aria-label={labels.stop} onClick={stop}>
              <X />
            </button>
          </div>
          {full && (
            <Dialog title={labels.channel} onClose={() => expand(false)}>
              <img className="heroArt" alt="" src="./art/quran.svg" />
              <div className="center">
                <h2>{title}</h2>
                <small>{detail}</small>
              </div>
              <Progress player={player} />
              <div className="center">{buttons}</div>
              <ReciterChoice />
              <label>
                {t('quran.volume')}
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={playbackVolume}
                  onChange={(e) => updateSettings({ playbackVolume: Number(e.target.value) })}
                />
              </label>
              <label className="item">
                {c('Speed', 'السرعة')}
                <select value={speed} onChange={(e) => rate(Number(e.target.value))}>
                  {[0.5, 0.75, 1, 1.25, 1.5].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </label>
              <label className="item">
                {t('quran.repeatAyah')}
                <select
                  value={ayahRepeat}
                  onChange={(e) => updateSettings({ ayahRepeat: Number(e.target.value) as AyahRepeat })}
                >
                  {AYAH_REPEAT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n || t('quran.repeatContinuous')}
                    </option>
                  ))}
                </select>
              </label>
              <button
                aria-pressed={loop}
                onClick={() => {
                  player.setLoop(loop ? null : { from: 1, to: info.ayahs });
                  repeating(!loop);
                }}
              >
                {loop ? c('Stop range loop', 'إيقاف تكرار المقطع') : c('Loop surah', 'تكرار السورة')}
              </button>
              <label className="item">
                {c('Sleep timer (minutes)', 'مؤقت النوم بالدقائق')}
                <select value={minutes} onChange={(e) => sleep(Number(e.target.value))}>
                  {[0, 5, 15, 30, 60].map((n) => (
                    <option key={n} value={n}>
                      {n || c('Off', 'متوقف')}
                    </option>
                  ))}
                </select>
              </label>
              <Link onClick={() => expand(false)} to="/quran">
                {c('Listening queue', 'قائمة الاستماع')} · {queue.length}
              </Link>
            </Dialog>
          )}
        </section>
      )}
    </PlayerContext.Provider>
  );
}
