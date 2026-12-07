export function themeVariables(config, mode) {
  const variables = {};
  const activeMode = mode === 'dark' ? 'dark' : 'light';
  const groups = [config.base, config[activeMode]];

  for (const group of groups) {
    if (!group || typeof group !== 'object') continue;
    for (const [key, value] of Object.entries(group)) {
      if (typeof value !== 'string' || value.length === 0) continue;
      variables['--' + key] = value;
    }
  }

  return variables;
}

export function applyThemeConfig(root, config, mode) {
  const variables = themeVariables(config, mode);
  for (const [key, value] of Object.entries(variables)) {
    root.style.setProperty(key, value);
  }
  return variables;
}

export async function loadThemeConfig(url, fetchImpl) {
  const request = fetchImpl || fetch;
  const response = await request(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error('主题配置加载失败');
  }
  const config = await response.json();
  if (!config || typeof config !== 'object' || !config.base) {
    throw new Error('主题配置格式无效');
  }
  return config;
}
