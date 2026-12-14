const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function sendWebhook(webhookUrl, payload) {
  const url = new URL(webhookUrl);
  url.searchParams.set('wait', 'true');

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      await sleep((data.retry_after ?? 2) * 1000);
      continue;
    }

    if (!res.ok) throw new Error(`Discord ${res.status}: ${await res.text()}`);
    await sleep(1000);
    return;
  }

  throw new Error('Discord: limite de tentativas atingido');
}
