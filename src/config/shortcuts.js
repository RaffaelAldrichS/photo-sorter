/**
 * shortcuts.js
 * ============
 * Default keyboard shortcuts dan utilitas untuk manajemen shortcut.
 * User dapat mengubah shortcuts via Settings dan disimpan ke localStorage.
 */

// Default shortcuts
const DEFAULT_SHORTCUTS = {
  keep: 'k',
  reject: 'r',
  favorite: 'f',
  nextPhoto: 'ArrowRight',
  prevPhoto: 'ArrowLeft',
  nextCluster: 'ArrowDown',
  prevCluster: 'ArrowUp',
  preview: ' ', // Space - full preview
  compare: 'c',
  skip: 's',
  undo: 'z',
  swipeMode: 'w',
  exportOpen: 'e',
  gridView: 'g',
  reviewView: 'v',
  settings: ',', // Comma for settings
  help: '?',
};

// Human-readable labels untuk UI settings
const SHORTCUT_LABELS = {
  keep: 'Keep Foto',
  reject: 'Reject Foto',
  favorite: 'Favorite',
  nextPhoto: 'Foto Berikutnya',
  prevPhoto: 'Foto Sebelumnya',
  nextCluster: 'Cluster Berikutnya',
  prevCluster: 'Cluster Sebelumnya',
  preview: 'Full Preview',
  compare: 'Mode Compare',
  skip: 'Skip Cluster',
  undo: 'Undo',
  swipeMode: 'Toggle Swipe Mode',
  exportOpen: 'Buka Export',
  gridView: 'Grid View',
  reviewView: 'Review View',
  settings: 'Buka Settings',
  help: 'Tampilkan Shortcuts',
};

// Key display names untuk UI
const KEY_DISPLAY_NAMES = {
  ' ': 'Space',
  ArrowRight: '→',
  ArrowLeft: '←',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Enter: 'Enter',
  Escape: 'Esc',
  Backspace: '⌫',
  Delete: 'Del',
  Tab: 'Tab',
};

/**
 * Ambil shortcuts dari localStorage atau gunakan default
 */
function getShortcuts() {
  try {
    const saved = localStorage.getItem('photo-sorter-shortcuts');
    if (saved) {
      return { ...DEFAULT_SHORTCUTS, ...JSON.parse(saved) };
    }
  } catch (e) {
    console.warn('Failed to load shortcuts:', e);
  }
  return { ...DEFAULT_SHORTCUTS };
}

/**
 * Simpan shortcuts ke localStorage
 */
function saveShortcuts(shortcuts) {
  try {
    localStorage.setItem('photo-sorter-shortcuts', JSON.stringify(shortcuts));
  } catch (e) {
    console.warn('Failed to save shortcuts:', e);
  }
}

/**
 * Reset shortcuts ke default
 */
function resetShortcuts() {
  localStorage.removeItem('photo-sorter-shortcuts');
  return { ...DEFAULT_SHORTCUTS };
}

/**
 * Format key untuk display
 */
function formatKeyForDisplay(key) {
  if (KEY_DISPLAY_NAMES[key]) return KEY_DISPLAY_NAMES[key];
  return key.toUpperCase();
}

/**
 * Check apakah event cocok dengan shortcut
 * @param {KeyboardEvent} event - Event dari keydown
 * @param {string} shortcutKey - Key dari shortcut config
 * @returns {boolean}
 */
function matchesShortcut(event, shortcutKey) {
  if (!event || !shortcutKey) return false;
  
  const eventKey = event.key || event;
  
  // Handle combo keys like "ctrl+s"
  if (shortcutKey.includes('+')) {
    const parts = shortcutKey.toLowerCase().split('+');
    const key = parts.pop();
    const requireCtrl = parts.includes('ctrl');
    const requireAlt = parts.includes('alt');
    const requireShift = parts.includes('shift');
    
    if (requireCtrl !== event.ctrlKey) return false;
    if (requireAlt !== event.altKey) return false;
    if (requireShift !== event.shiftKey) return false;
    
    return eventKey.toLowerCase() === key;
  }
  
  // Simple key match (no modifiers)
  return eventKey.toLowerCase() === shortcutKey.toLowerCase() || eventKey === shortcutKey;
}

module.exports = {
  DEFAULT_SHORTCUTS,
  SHORTCUT_LABELS,
  KEY_DISPLAY_NAMES,
  getShortcuts,
  saveShortcuts,
  resetShortcuts,
  formatKeyForDisplay,
  matchesShortcut,
};
