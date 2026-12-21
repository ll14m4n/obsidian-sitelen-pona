/** `{sina moku}`: phrase in braces renders in sitelen pona. May span lines of one paragraph (no blank line), no nesting. */
export const MARKUP = /\{((?:[^{}\n]|\n(?![ \t]*\n))+)\}/g;

/** Phrase bounds inside a match: braces plus padding whitespace stripped. Null when empty. */
export function phraseBounds(index: number, match: string): [number, number] | null {
    const inner = match.slice(1, -1);
    const a = index + 1 + (inner.length - inner.trimStart().length);
    const b = index + match.length - 1 - (inner.length - inner.trimEnd().length);
    return a < b ? [a, b] : null;
}
