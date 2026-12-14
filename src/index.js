import { fetchSteamNews } from './steam.js';
import { fetchBlueskyPosts } from './bluesky.js';
import { extractCodes } from './codes.js';
import { translate } from './translate.js';
import { sendWebhook } from './discord.js';
import { loadState, saveState } from './state.js';

const NEWS_HOOK = process.env.DISCORD_WEBHOOK_NEWS;
const CODES_HOOK = process.env.DISCORD_WEBHOOK_CODES;
const BSKY_HANDLE = process.env.BSKY_HANDLE;
const CODES_PING = process.env.CODES_PING;
const ONLY_BP = process.env.CODES_ONLY_BLOODPOINTS !== 'false';
const TEST = process.argv.includes('--test');
const SOURCE_LIMIT = 3300;
const BODY_LIMIT = 3900;

function pickBlocks(blocks) {
  const out = [];
  let size = 0;
  for (const b of blocks) {
    const length = b.text.length + (b.label?.length ?? 0);
    if (size + length > SOURCE_LIMIT) {
      if (!out.length) out.push({ ...b, text: b.text.slice(0, SOURCE_LIMIT) });
      return { blocks: out, truncated: true };
    }
    out.push(b);
    size += length + 4;
  }
  return { blocks: out, truncated: false };
}

function line(b) {
  const text = b.label ? `**${b.label}** ${b.text}` : b.text;
  if (b.type === 'h') return `__**${text}**__`;
  if (b.type === 'li') return `• ${text}`;
  if (b.type === 'quote') return `> ${text}`;
  return text;
}

function render(blocks) {
  return blocks
    .map((b, i) => {
      if (i === 0) return line(b);
      const tight = b.type === 'li' && blocks[i - 1].type === 'li';
      return (tight ? '\n' : '\n\n') + line(b);
    })
    .join('');
}

async function postNews(item) {
  const picked = pickBlocks(item.blocks);
  const entries = [item.title];
  const refs = picked.blocks.map(b => ({
    text: entries.push(b.text) - 1,
    label: b.label ? entries.push(b.label) - 1 : null
  }));
  const out = await translate(entries);
  const title = out[0];
  const translated = picked.blocks.map((b, i) => ({
    ...b,
    text: out[refs[i].text] ?? b.text,
    label: b.label ? out[refs[i].label] ?? b.label : null
  }));

  let body = render(translated);
  let truncated = picked.truncated;
  if (body.length > BODY_LIMIT) {
    const cut = body.lastIndexOf('\n', BODY_LIMIT);
    body = body.slice(0, cut > 0 ? cut : BODY_LIMIT);
    truncated = true;
  }
  if (truncated) body += `\n\n[Ler o post completo na Steam](${item.url})`;

  await sendWebhook(NEWS_HOOK, {
    embeds: [
      {
        title: title.slice(0, 256),
        url: item.url,
        description: body,
        color: 0x8b0000,
        image: item.image ? { url: item.image } : undefined,
        footer: { text: 'Dead by Daylight • Steam' },
        timestamp: new Date(item.date).toISOString()
      }
    ]
  });
}

async function postCode(found, source) {
  const lines = [];
  if (found.amount) lines.push(`🩸 **${found.amount} Bloodpoints**`);
  else if (found.bloodpoints) lines.push('🩸 **Bloodpoints**');
  lines.push('Resgate no jogo em **Loja → Resgatar Código**.');
  lines.push(`[Ver anúncio original](${source.url})`);

  await sendWebhook(CODES_HOOK, {
    content: [CODES_PING, found.code].filter(Boolean).join('\n'),
    allowed_mentions: { parse: ['roles', 'everyone'] },
    embeds: [
      {
        title: `Novo código: ${found.code}`,
        url: source.url,
        description: lines.join('\n'),
        color: 0xb30000,
        footer: { text: `Fonte: ${source.label}` },
        timestamp: new Date(source.date).toISOString()
      }
    ]
  });
}

async function collectSources(news) {
  const sources = news.map(n => ({
    text: [n.title, ...n.blocks.map(b => b.text)].join('\n'),
    url: n.url,
    date: n.date,
    label: 'Steam'
  }));

  if (BSKY_HANDLE) {
    try {
      const posts = await fetchBlueskyPosts(BSKY_HANDLE);
      sources.push(...posts.map(p => ({ ...p, label: 'Bluesky' })));
    } catch (err) {
      console.error('Bluesky:', err.message);
    }
  }

  return sources.sort((a, b) => a.date - b.date);
}

async function runTest(news) {
  if (NEWS_HOOK && news.length) await postNews(news.at(-1));
  if (CODES_HOOK) {
    await postCode(
      { code: 'EXEMPLO', bloodpoints: true, amount: '100,000' },
      { url: 'https://store.steampowered.com/app/381210', date: Date.now(), label: 'Teste' }
    );
  }
  console.log('Mensagens de teste enviadas.');
}

async function main() {
  const news = await fetchSteamNews();
  if (TEST) return runTest(news);

  const state = await loadState();
  const sources = await collectSources(news);
  const seenNews = new Set(state.news);
  const seenCodes = new Set(state.codes);

  for (const item of news) {
    if (seenNews.has(item.id)) continue;
    try {
      if (state.seeded && NEWS_HOOK) await postNews(item);
      state.news.push(item.id);
      seenNews.add(item.id);
    } catch (err) {
      console.error(`Notícia ${item.id}:`, err.message);
    }
  }

  for (const source of sources) {
    for (const found of extractCodes(source.text)) {
      if (seenCodes.has(found.code)) continue;
      try {
        if (state.seeded && CODES_HOOK && (!ONLY_BP || found.bloodpoints)) await postCode(found, source);
        state.codes.push(found.code);
        seenCodes.add(found.code);
      } catch (err) {
        console.error(`Código ${found.code}:`, err.message);
      }
    }
  }

  if (!state.seeded) console.log('Primeira execução: estado inicial salvo sem postar nada.');
  state.seeded = true;
  await saveState(state);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
