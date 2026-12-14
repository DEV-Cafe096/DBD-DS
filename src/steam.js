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

export function toBlocks(raw) {
  const text = decode(
    raw
      .replace(/\[img[^\]]*\][\s\S]*?\[\/img\]/gi, '')
      .replace(/\[img[^\]]*\]/gi, '')
      .replace(/\[(previewyoutube|video)[^\]]*\][\s\S]*?\[\/\1\]/gi, '')
      .replace(/\[h[1-6]\]([\s\S]*?)\[\/h[1-6]\]/gi, `\n${H}$1\n`)
      .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, `\n${H}$1\n`)
      .replace(/\[\*\]|<li[^>]*>/gi, `\n${L}`)
      .replace(/\[\/\*\]/g, '')
      .replace(/\[\/?(p|list|olist|quote|table|tr)\b[^\]]*\]|<\/?(p|ul|ol|br|div|li)\b[^>]*>/gi, '\n')
      .replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, '$1')
      .replace(/\[\/?[a-z0-9]+(?:[= ][^\]]*)?\]/gi, '')
      .replace(/<[^>]+>/g, '')
  );

  const blocks = [];
  let pending = null;
  for (const line of text.split('\n')) {
    const type = line.includes(H) ? 'h' : line.includes(L) ? 'li' : null;
    const clean = line.replace(/[\u0001\u0002]/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) {
      if (type) pending = type;
      continue;
    }
    blocks.push({ type: type ?? pending ?? 'p', text: clean });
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
