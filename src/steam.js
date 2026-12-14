const APP_ID = 381210;
const CLAN_IMG = 'https://clan.akamai.steamstatic.com/images';
const H = '\u0001';
const L = '\u0002';

function decode(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function firstImage(raw) {
  const m =
    raw.match(/\[img\s+src="([^"]+)"/i) ||
    raw.match(/\[img\]\s*([^\[\s]+)\s*\[\/img\]/i) ||
    raw.match(/<img[^>]+src="([^"]+)"/i);
  return m ? m[1].trim() : null;
}

const BOLD = /^(?:\[b\]|<b>|<strong>)([\s\S]*?)(?:\[\/b\]|<\/b>|<\/strong>)([\s\S]*)$/i;
const ITALIC = /^(?:\[i\]|<i>|<em>)[\s\S]*(?:\[\/i\]|<\/i>|<\/em>)$/i;

function strip(text) {
  return decode(text.replace(/\[\/?[a-z0-9]+(?:[= ][^\]]*)?\]|<[^>]+>/gi, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

function classify(body, type) {
  const inner = body.replace(/\[\/?u\]|<\/?u>/gi, '').trim();
  const bold = inner.match(BOLD);

  if (bold) {
    const head = strip(bold[1]);
    const rest = strip(bold[2]);
    if (!rest && type === 'p' && head.length <= 100) return { type: 'h', text: head };
    if (rest && head.length <= 60) return { type, label: head, text: rest };
  }

  if (type === 'p' && ITALIC.test(inner)) return { type: 'quote', text: strip(inner) };
  return { type, text: strip(inner) };
}

export function toBlocks(raw) {
  const text = raw
    .replace(/\[img[^\]]*\][\s\S]*?\[\/img\]/gi, '')
    .replace(/\[img[^\]]*\]/gi, '')
    .replace(/\[(previewyoutube|video)[^\]]*\][\s\S]*?\[\/\1\]/gi, '')
    .replace(/\[h[1-6]\]([\s\S]*?)\[\/h[1-6]\]/gi, `\n${H}$1\n`)
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, `\n${H}$1\n`)
    .replace(/\[\*\]|<li[^>]*>/gi, `\n${L}`)
    .replace(/\[\/\*\]/g, '')
    .replace(/\[\/?(p|list|olist|quote|table|tr)\b[^\]]*\]|<\/?(p|ul|ol|br|div|li)\b[^>]*>/gi, '\n')
    .replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, '$1');

  const blocks = [];
  let pending = null;
  for (const line of text.split('\n')) {
    const marker = line.includes(H) ? 'h' : line.includes(L) ? 'li' : null;
    const body = line.replace(/[\u0001\u0002]/g, '').trim();
    if (!strip(body)) {
      if (marker) pending = marker;
      continue;
    }
    const type = marker ?? pending ?? 'p';
    blocks.push(type === 'h' ? { type, text: strip(body) } : classify(body, type));
    pending = null;
  }
  return blocks;
}

export async function fetchSteamNews(count = 10) {
  const url = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${APP_ID}&count=${count}&maxlength=0&feeds=steam_community_announcements`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Steam ${res.status}`);
  const data = await res.json();

  return (data.appnews?.newsitems ?? [])
    .map(item => {
      const raw = item.contents.replace(/\{STEAM_CLAN_IMAGE\}/g, CLAN_IMG);
      return {
        id: String(item.gid),
        title: decode(item.title),
        url: item.url,
        date: item.date * 1000,
        image: firstImage(raw),
        blocks: toBlocks(raw)
      };
    })
    .sort((a, b) => a.date - b.date);
}
