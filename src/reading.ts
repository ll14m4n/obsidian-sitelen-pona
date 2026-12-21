import { MARKUP, phraseBounds } from './tokipona';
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

/**
 * Reading view, markup mode: `{phrase}` -> `span.sp-text` with the phrase, braces dropped.
 * Matches over the joined text of each block, so a phrase may cross `<br>` and inline formatting.
 */
export function wrapMarkup(root: HTMLElement) {
    const blocks = new Map<Element, Text[]>();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            for (let el = node.parentElement; el && el !== root.parentElement; el = el.parentElement) {
                if (SKIP.has(el.tagName) || SKIP_CLASS.some(c => el!.classList.contains(c))) return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
        },
    });
    while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        let block = node.parentElement!;
        while (block !== root && !BLOCK.has(block.tagName)) block = block.parentElement!;
        const list = blocks.get(block) ?? [];
        list.push(node);
        blocks.set(block, list);
    }

    for (const nodes of blocks.values()) {
        const text = nodes.map(n => n.data).join('');
        if (!text.includes('{')) continue;
        const ranges: [number, number, boolean][] = [];   // [from, to, keep as phrase]
        for (const m of text.matchAll(MARKUP)) {
            const bounds = phraseBounds(m.index!, m[0]);
            if (!bounds) continue;
            ranges.push([m.index!, bounds[0], false], [bounds[0], bounds[1], true],
                [bounds[1], m.index! + m[0].length, false]);
        }
        if (!ranges.length) continue;

        let offset = 0;
        for (const node of nodes) {
            const from = offset, to = offset + node.data.length;
            offset = to;
            const parts: (string | HTMLElement)[] = [];
            let pos = from;
            for (const [a, b, keep] of ranges) {
                const s = Math.max(a, from), e = Math.min(b, to);
                if (s >= e) continue;
                if (s > pos) parts.push(node.data.slice(pos - from, s - from));
                if (keep) parts.push(createSpan({ cls: 'sp-text', text: node.data.slice(s - from, e - from) }));
                pos = e;
            }
            if (pos === from && !parts.length) continue;
            if (pos < to) parts.push(node.data.slice(pos - from));
            node.replaceWith(...parts);
        }
    }
}
