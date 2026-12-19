import type { DesktopAPI } from '../../desktop/contracts.cjs';

declare global {
  interface Window {
    alMuslimDesktop?: DesktopAPI;
  }
}
