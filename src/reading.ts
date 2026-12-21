import { MARKUP } from './tokipona';
import { OPT_OUT, tokiPonaRanges } from './words';

const BLOCK = new Set(['P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV', 'TD', 'TH',
    'BLOCKQUOTE', 'UL', 'OL', 'TABLE', 'TR', 'DT', 'DD']);
const SKIP = new Set(['CODE', 'PRE', 'SCRIPT', 'STYLE', 'svg']);
const SKIP_CLASS = ['math', 'frontmatter', 'frontmatter-container'];

/**
 * Reading view, words mode: splits rendered text into visual lines (block edges, <br>) and wraps
 * text of Toki Pona lines in `span.sp-text`. A leading `!!` is stripped and keeps the line latin.
 */
export function wrapWords(root: HTMLElement) {
    let line: Text[] = [];

    const flush = () => {
        if (line.length) processLine(line);
        line = [];
    };

    const walk = (node: Node) => {
        for (const child of Array.from(node.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) {
                line.push(child as Text);
            } else if (child instanceof Element) {
                if (child.tagName === 'BR') { flush(); continue; }
                if (SKIP.has(child.tagName) || SKIP_CLASS.some(c => child.classList.contains(c))) {
                    flush(); continue;
                }
                const block = BLOCK.has(child.tagName);
                if (block) flush();
                walk(child);
                if (block) flush();
            }
        }
    };

    walk(root);
    flush();
}

function processLine(nodes: Text[]) {
    const text = nodes.map(n => n.data).join('');
    const optOut = text.match(OPT_OUT);
    if (optOut) {
        stripPrefix(nodes, optOut[0].length);
        return;
    }
    const ranges = tokiPonaRanges(text);
    if (!ranges.length) return;

    let offset = 0;
    for (const node of nodes) {
        const len = node.data.length;
        const parts: (string | HTMLElement)[] = [];
        let pos = 0;
        for (const [a, b] of ranges) {
            const from = Math.max(a - offset, 0), to = Math.min(b - offset, len);
            if (from >= to) continue;
            const inner = node.data.slice(from, to);
            if (!inner.trim()) continue;
            if (from > pos) parts.push(node.data.slice(pos, from));
            parts.push(createSpan({ cls: 'sp-text', text: inner }));
            pos = to;
        }
        if (parts.length) {
            if (pos < len) parts.push(node.data.slice(pos));
            node.replaceWith(...parts);
        }
        offset += len;
    }
}

function stripPrefix(nodes: Text[], len: number) {
    for (const node of nodes) {
        if (len <= 0) return;
        const cut = Math.min(len, node.data.length);
        node.data = node.data.slice(cut);
        len -= cut;
    }
}


/** Reading view, markup mode: replaces `{...}` in text nodes with `span.sp-text` holding the phrase, braces dropped. */
export function wrapMarkup(root: HTMLElement) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            for (let el = node.parentElement; el && el !== root.parentElement; el = el.parentElement) {
                if (SKIP.has(el.tagName) || SKIP_CLASS.some(c => el!.classList.contains(c))) return NodeFilter.FILTER_REJECT;
            }
            return node.nodeValue?.includes('{') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        },
    });
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);

    for (const node of nodes) {
        const parts: (string | HTMLElement)[] = [];
        let pos = 0;
        for (const m of node.data.matchAll(MARKUP)) {
            const phrase = m[1]!.trim();
            if (!phrase) continue;
            if (m.index! > pos) parts.push(node.data.slice(pos, m.index));
            parts.push(createSpan({ cls: 'sp-text', text: phrase }));
            pos = m.index! + m[0].length;
        }
        if (!parts.length) continue;
        if (pos < node.data.length) parts.push(node.data.slice(pos));
        node.replaceWith(...parts);
    }
}
