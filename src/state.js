import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../state.json', import.meta.url);

export async function loadState() {
  try {
    return JSON.parse(await readFile(FILE, 'utf8'));
  } catch {
    return { seeded: false, news: [], codes: [] };
  }
}

export async function saveState(state) {
  state.news = state.news.slice(-200);
  await writeFile(FILE, JSON.stringify(state, null, 2) + '\n');
}
