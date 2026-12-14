const DEEPL_KEY = process.env.DEEPL_API_KEY;

async function deepl(texts) {
  const host = DEEPL_KEY.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
  const res = await fetch(`https://${host}/v2/translate`, {
    method: 'POST',
    headers: {
      Authorization: `DeepL-Auth-Key ${DEEPL_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      text: texts,
      source_lang: 'EN',
      target_lang: 'PT-BR',
      preserve_formatting: true
    })
  });
  if (!res.ok) throw new Error(`DeepL ${res.status}`);
  const data = await res.json();
  return data.translations.map(t => t.text);
}

async function googleChunk(text) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google ${res.status}`);
  const data = await res.json();
  return data[0].map(s => s[0]).join('');
}

async function google(texts) {
  const out = [];
  let batch = [];
  let size = 0;

  const flush = async () => {
    if (!batch.length) return;
    const lines = (await googleChunk(batch.join('\n'))).split('\n');
    if (lines.length === batch.length) out.push(...lines);
    else for (const t of batch) out.push(await googleChunk(t));
    batch = [];
    size = 0;
  };

  for (const t of texts) {
    if (size + t.length > 1500) await flush();
    batch.push(t);
    size += t.length + 1;
  }
  await flush();

  return out;
}

export async function translate(texts) {
  if (!texts.length) return texts;
  try {
    const result = DEEPL_KEY ? await deepl(texts) : await google(texts);
    return result.map((t, i) => t?.trim() || texts[i]);
  } catch (err) {
    console.error('Falha na tradução, enviando em inglês:', err.message);
    return texts;
  }
}
