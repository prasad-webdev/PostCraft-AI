export type UnicodeStyle = 'bold' | 'italic' | 'boldItalic' | 'monospace';

interface UnicodeRange {
  upperStart: number;
  lowerStart: number;
  digitStart?: number;
}

const STYLE_RANGES: Record<UnicodeStyle, UnicodeRange> = {
  // Mathematical Sans-Serif Bold (best cross-platform LinkedIn readability)
  bold: { upperStart: 0x1d5d4, lowerStart: 0x1d5ee, digitStart: 0x1d7ec },
  // Mathematical Sans-Serif Italic
  italic: { upperStart: 0x1d608, lowerStart: 0x1d622 },
  // Mathematical Sans-Serif Bold Italic
  boldItalic: { upperStart: 0x1d63c, lowerStart: 0x1d656 },
  // Mathematical Monospace
  monospace: { upperStart: 0x1d670, lowerStart: 0x1d68a, digitStart: 0x1d7f6 },
};

// Build reverse lookup map so any styled Unicode char reverts cleanly to ASCII
const REVERSE_CHAR_MAP = new Map<string, string>();
for (const range of Object.values(STYLE_RANGES)) {
  for (let i = 0; i < 26; i++) {
    REVERSE_CHAR_MAP.set(String.fromCodePoint(range.upperStart + i), String.fromCharCode(65 + i));
    REVERSE_CHAR_MAP.set(String.fromCodePoint(range.lowerStart + i), String.fromCharCode(97 + i));
  }
  if (range.digitStart !== undefined) {
    for (let d = 0; d < 10; d++) {
      REVERSE_CHAR_MAP.set(String.fromCodePoint(range.digitStart + d), String.fromCharCode(48 + d));
    }
  }
}

export function stripUnicodeFormatting(text: string): string {
  let out = '';
  for (const ch of text) {
    out += REVERSE_CHAR_MAP.get(ch) ?? ch;
  }
  return out;
}

export function applyUnicodeStyle(text: string, style: UnicodeStyle): string {
  const plain = stripUnicodeFormatting(text);
  const range = STYLE_RANGES[style];
  let out = '';

  for (const ch of plain) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      out += String.fromCodePoint(range.upperStart + (code - 65));
    } else if (code >= 97 && code <= 122) {
      out += String.fromCodePoint(range.lowerStart + (code - 97));
    } else if (range.digitStart !== undefined && code >= 48 && code <= 57) {
      out += String.fromCodePoint(range.digitStart + (code - 48));
    } else {
      out += ch;
    }
  }

  return out;
}

export function formatAsHeading(text: string): string {
  const clean = stripUnicodeFormatting(text).trim();
  if (!clean) return '';
  return applyUnicodeStyle(clean.toUpperCase(), 'bold');
}

export function formatAsBulletList(text: string, bullet = '•'): string {
  return text
    .split('\n')
    .map((line) => {
      const trimmed = line.replace(/^\s*([•▸✓\-*]|\d+\.)\s+/, '').trim();
      return trimmed ? `${bullet} ${trimmed}` : '';
    })
    .join('\n');
}

export function formatAsNumberedList(text: string): string {
  let num = 1;
  return text
    .split('\n')
    .map((line) => {
      const trimmed = line.replace(/^\s*([•▸✓\-*]|\d+\.)\s+/, '').trim();
      if (!trimmed) return '';
      const formatted = `${num}. ${trimmed}`;
      num += 1;
      return formatted;
    })
    .join('\n');
}

export function normalizeParagraphSpacing(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/([^\n])\n([^\n•▸✓\-*\d])/g, '$1\n\n$2')
    .trim();
}

export function getTextStats(text: string) {
  const characters = Array.from(text).length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split('\n').length : 0;
  return { characters, words, lines };
}
