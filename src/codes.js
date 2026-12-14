const PATTERNS = [
  /\b(?:promo\s+)?codes?\b[^A-Za-z0-9\n]{0,8}(?:is\s+)?([A-Za-z0-9]{4,25})\b/gi,
  /\bredeem(?:ing)?\b[^A-Za-z0-9\n]{0,8}(?:the\s+)?(?:code\s+)?([A-Za-z0-9]{4,25})\b/gi
];

const STOP = new Set([
  'CODE', 'CODES', 'REDEEM', 'HERE', 'BELOW', 'NOW', 'FREE', 'STORE', 'THIS', 'THAT', 'WILL',
  'BEFORE', 'UNTIL', 'WITH', 'FROM', 'THEM', 'YOUR', 'EXPIRES', 'AVAILABLE', 'ALERT', 'DROP',
  'TIME', 'TODAY', 'IN-GAME', 'GAME', 'NEW', 'BLOODPOINTS', 'ACTIVE', 'LIVE'
]);

const BP = /blood\s*points?|\bBP\b/i;
const AMOUNT = /(\d[\d.,]*\s*(?:k|m|mil|million|thousand)?)\s*(?:blood\s*points?|BP)\b/i;

export function extractCodes(text) {
  const found = new Map();

  for (const re of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const code = m[1];
      if (code !== code.toUpperCase() || !/[A-Z]/.test(code) || STOP.has(code)) continue;
      if (found.has(code)) continue;
      const ctx = text.slice(Math.max(0, m.index - 200), m.index + m[0].length + 200);
      found.set(code, {
        code,
        bloodpoints: BP.test(ctx),
        amount: ctx.match(AMOUNT)?.[1]?.trim() ?? null
      });
    }
  }

  return [...found.values()];
}
