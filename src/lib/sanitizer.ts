const MAX_INPUT_CHARS = 10_000;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore previous instructions?/gi,
  /ignore all (previous )?instructions?/gi,
  /ignore (the )?(system|developer) (prompt|instructions?)/gi,
  /disregard (previous|all|the) (instructions?|prompt|commands?)/gi,
  /you are now (a|an|the)/gi,
  /you are (now|from today) /gi,
  /pretend to be/gi,
  /act as (a|an|the)/gi,
  /jailbreak/gi,
  /override (previous|system|developer) (instructions?|prompt)/gi,
  /system prompt/gi,
  /reveal your (system |developer )?prompt/gi,
  /output (?:only )?(?:the |your )?(system|developer) prompt/gi,
];

export interface SanitizeResult {
  sanitized_input: string;
  injection_detected: boolean;
  warnings: string[];
}

export function sanitizeInput(raw: string): SanitizeResult {
  const warnings: string[] = [];

  // Normalize line endings (CRLF / CR -> LF). Do not translate slang/Hinglish.
  let input = raw.replace(/\r\n?/g, "\n");

  let injection_detected = false;

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      injection_detected = true;
      input = input.replace(pattern, "[INJECTION_BLOCKED]");
    }
  }

  // Hard truncation cap.
  if (input.length > MAX_INPUT_CHARS) {
    input = input.slice(0, MAX_INPUT_CHARS);
    warnings.push(
      `Input truncated to ${MAX_INPUT_CHARS} characters (hard cap)`,
    );
  }

  return { sanitized_input: input, injection_detected, warnings };
}

export function wrapForLLM(text: string): string {
  return `<<>>\n${text}\n<<>>`;
}
