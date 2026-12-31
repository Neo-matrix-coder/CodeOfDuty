export interface Span {
  start: number;
  end: number;
  status: "CONFIRMED" | "UNCLEAR";
}

export interface Segment {
  text: string;
  span: Span | null;
}

export function segmentText(text: string, spans: Span[]): Segment[] {
  // Sort by start, then by longest end first so outer/earlier spans win on overlap.
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);

  const filtered: Span[] = [];
  let lastEnd = -1;
  for (const s of sorted) {
    if (s.start < 0 || s.end > text.length || s.end <= s.start) continue;
    if (s.start >= lastEnd) {
      filtered.push(s);
      lastEnd = s.end;
    }
  }

  const segments: Segment[] = [];
  let cursor = 0;
  for (const s of filtered) {
    if (s.start > cursor) {
      segments.push({ text: text.slice(cursor, s.start), span: null });
    }
    segments.push({ text: text.slice(s.start, s.end), span: s });
    cursor = s.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), span: null });
  }
  return segments;
}

export function spanForIndex(
  spans: Span[],
  index: number,
): Span | null {
  return spans.find((s) => index >= s.start && index < s.end) ?? null;
}
