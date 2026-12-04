export function migrateBrowserStorage(): void {
  if (typeof window === 'undefined') {
    return;
  }

  for (const storageName of ['localStorage', 'sessionStorage'] as const) {
    try {
      const storage = window[storageName];
      for (const oldKey of Object.keys(storage)) {
        const newKey = oldKey.replace(/^magpie(?=[.-])/, 'maglane');
        if (newKey === oldKey) {
          continue;
        }

        const value = storage.getItem(oldKey);
        if (value !== null && storage.getItem(newKey) === null) {
          storage.setItem(newKey, value);
        }
        storage.removeItem(oldKey);
      }
    } catch {
      // Storage can be blocked or full. Retry any remaining keys on the next startup.
    }
  }
}
