import { readFileSync, existsSync } from 'node:fs';

/**
 * Carrega o .env do projeto sem depender de dotenv.
 * Valores ja presentes em process.env tem precedencia.
 */
export function loadEnv(file = '.env') {
  if (!existsSync(file)) return;
  const raw = readFileSync(file, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnv();

export function env(key, fallback) {
  const v = process.env[key];
  return v === undefined || v === '' ? fallback : v;
}
