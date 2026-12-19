import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeExports {
  save(input: { filename: string; text: string }): Promise<{ saved: boolean }>;
}

const exportsPlugin = registerPlugin<NativeExports>('NativeExports');
export const nativeFilesAvailable = Capacitor.isPluginAvailable('NativeExports');

/** The renderer supplies text only. The OS picker controls the destination. */
export async function saveNativeFile(filename: string, text: string): Promise<boolean> {
  if (!nativeFilesAvailable || !/^(al-muslim-backup\.json|errors\.json|prayers-\d{4}\.csv)$/.test(filename)) {
    throw new Error('Unsupported export');
  }
  if (!text || new TextEncoder().encode(text).length > 8_000_000) throw new Error('Invalid export size');
  return (await exportsPlugin.save({ filename, text })).saved;
}
