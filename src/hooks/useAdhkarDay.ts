import { civilDateInZone, civilDateKey } from '@/domain/time';
import { useSavedLocation } from '@/stores/location';
import { useNow } from './useNow';

/** The day adhkar progress belongs to: the saved location's civil day, falling back to the device. */
export function useAdhkarDay(): string {
  return civilDateKey(civilDateInZone(useNow(60_000), useSavedLocation()?.timeZone));
}
