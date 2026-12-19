export type Widget = 'prayers' | 'reading' | 'audio';
export interface Preferences {
  closeToTray: boolean;
  minimizeToTray: boolean;
  launch: boolean;
  autoCheck: boolean;
  onTop: boolean;
  prayers: boolean;
  reading: boolean;
  audio: boolean;
}
export type UpdateState = 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'saved' | 'failed';
export interface DesktopState {
  prefs: Preferences;
  tray: boolean;
  canLaunch: boolean;
  updates: 'managed' | 'unconfigured' | 'ready';
  status: UpdateState;
  version?: string;
}
export type Switch = keyof Preferences;
export interface Snapshot {
  rtl: boolean;
  mode: 'light' | 'dark' | 'system' | 'amoled' | 'parchment';
  palette: 'forest' | 'clay';
  location: string;
  hijri: string;
  scene: string;
  next: { id: string; name: string; time: string; at: number; tomorrow: boolean } | null;
  prayers: { name: string; time: string }[];
  plan: { name: string; read: number; today: number } | null;
}
export type Media = { title: string; artist: string; playing: boolean; hasNext: boolean } | null;
export type Action = 'play' | 'pause' | 'previous' | 'next';
export type Destination = 'home' | 'quran' | 'khatma' | 'morning' | 'evening' | 'settings' | 'about';
export interface Alarm {
  at: number;
  title: string;
  body: string;
  label: string;
  sound: 'adhan' | 'default' | 'silent';
}
export interface AlarmStatus {
  supported: boolean;
  pending: number;
  next: number | null;
  lastShown: number | null;
  lastScheduled?: number;
  error?: string;
}
export interface DesktopAPI {
  state(): Promise<DesktopState>;
  onState(listener: (state: DesktopState) => void): () => void;
  set(key: Switch, enabled: boolean): Promise<void>;
  check(): Promise<void>;
  download(): Promise<void>;
  saveBackup(text: string): Promise<boolean>;
  saveCsv(text: string): Promise<boolean>;
  savePdf(): Promise<boolean>;
  openBackup(): Promise<string | null>;
  publish(snapshot: Snapshot): Promise<void>;
  media(track: Media): Promise<void>;
  onAction(listener: (action: Action) => void): () => void;
  onNavigate(listener: (destination: Destination) => void): () => void;
  onRefresh(listener: () => void): () => void;
  onTick(listener: () => void): () => void;
  onSound(listener: (name: string) => Promise<boolean>): () => void;
  alarms(): Promise<AlarmStatus>;
  schedule(items: Alarm[]): Promise<void>;
  test(item: Alarm): Promise<void>;
}
