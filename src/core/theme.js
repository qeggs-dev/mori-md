export const THEME_PREFERENCES = ['system', 'light', 'dark'];

export function isThemePreference(value) {
  return THEME_PREFERENCES.includes(value);
}

export function resolveTheme(preference, systemPrefersDark) {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemPrefersDark ? 'dark' : 'light';
}

export function toggledTheme(resolvedTheme) {
  return resolvedTheme === 'dark' ? 'light' : 'dark';
}

export function themeLabel(resolvedTheme) {
  return resolvedTheme === 'dark' ? '深色' : '浅色';
}
