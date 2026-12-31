export interface RedactionMatch {
  type: "email" | "phone" | "secret" | "address";
  value: string;
  offset: [number, number];
  replacement: string;
}

export interface RedactionResult {
  redacted: string;
  matches: RedactionMatch[];
  count: number;
}

export interface RedactionPreviewItem {
  type: string;
  original: string;
  replacement: string;
}

const EMAIL_RE = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s\-]?)?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{4}/g;
const SECRET_RE =
  /(?:api[_-]?key|token|secret|password)[\s:=]+['"]?([A-Za-z0-9_\-]{8,})['"]?/gi;
const ADDRESS_URL_RE = /https?:\/\/[^\s]+|[0-9]{1,5}\s+[A-Za-z0-9\s,.#-]{3,}(?:street|st|ave|avenue|road|rd|blvd|lane|ln|drive|dr)\b[^\s,]*/gi;

const REPLACEMENTS: Record<string, string> = {
  email: "[EMAIL_REDACTED]",
  phone: "[PHONE_REDACTED]",
  secret: "[SECRET_REDACTED]",
  address: "[ADDRESS_REDACTED]",
};

export function redactPII(text: string): RedactionResult {
  const matches: RedactionMatch[] = [];

  const add = (re: RegExp, type: RedactionMatch["type"]) => {
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      const value = m[0];
      const start = m.index;
      const end = start + value.length;
      const replacement = REPLACEMENTS[type];
      matches.push({ type, value, offset: [start, end], replacement });
    }
  };

  add(EMAIL_RE, "email");
  add(PHONE_RE, "phone");
  add(SECRET_RE, "secret");
  add(ADDRESS_URL_RE, "address");

  // Sort and dedupe overlapping spans (longest/first wins).
  matches.sort((a, b) => a.offset[0] - b.offset[0] || b.offset[1] - a.offset[1]);
  const deduped: RedactionMatch[] = [];
  let lastEnd = -1;
  for (const m of matches) {
    if (m.offset[0] >= lastEnd) {
      deduped.push(m);
      lastEnd = m.offset[1];
    }
  }

  let redacted = text;
  for (let i = deduped.length - 1; i >= 0; i--) {
    const [start, end] = deduped[i].offset;
    redacted = redacted.slice(0, start) + deduped[i].replacement + redacted.slice(end);
  }

  return { redacted, matches: deduped, count: deduped.length };
}

export function previewItems(result: RedactionResult): RedactionPreviewItem[] {
  return result.matches.map((m) => ({
    type: m.type,
    original: m.value,
    replacement: m.replacement,
  }));
}
