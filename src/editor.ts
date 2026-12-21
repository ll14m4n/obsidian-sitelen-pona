import { EditorView, ViewPlugin, ViewUpdate, PluginValue, DecorationSet, Decoration, PluginSpec } from "@codemirror/view";
import { RangeSetBuilder, Line } from '@codemirror/state';
import { syntaxTree } from "@codemirror/language";
import { MARKUP, phraseBounds } from './tokipona';
import { OPT_OUT, tokiPonaRanges } from './words';

const SKIP_NODE = /codeblock|code|frontmatter|math|url/i;
// Toki Pona is no dictionary language: keep the spellchecker off it.
const NO_SPELL = { spellcheck: 'false' };
const spMark = Decoration.mark({ class: 'sp-text', attributes: NO_SPELL });
const braceMark = Decoration.mark({ class: 'sp-brace', attributes: NO_SPELL });
const rawMark = Decoration.mark({ attributes: NO_SPELL });
const indicatorMark = Decoration.mark({ class: 'no-sitelen-pona-indicator' });

type Tree = ReturnType<typeof syntaxTree>;
type LineDecorator = (line: Line, builder: RangeSetBuilder<Decoration>, skip: (pos: number) => boolean) => void;

/** Live Preview: runs a per-line decorator over visible lines; CSS decides where the font applies. */
function lineDecorations(decorate: LineDecorator) {
    class EditorExtension implements PluginValue {
        decorations: DecorationSet;

        constructor(view: EditorView) {
            this.decorations = this.build(view);
        }

        update(update: ViewUpdate) {
            if (update.docChanged || update.viewportChanged) {
                this.decorations = this.build(update.view);
            }
        }

        build(view: EditorView): DecorationSet {
            const builder = new RangeSetBuilder<Decoration>();
            const { doc } = view.state;
            const tree: Tree = syntaxTree(view.state);
            const skip = (pos: number) => SKIP_NODE.test(tree.resolveInner(pos, 1).name);
            let lastLine = 0;

            for (const { from, to } of view.visibleRanges) {
                for (let pos = from; pos <= to;) {
                    const line = doc.lineAt(pos);
                    pos = line.to + 1;
                    if (line.number <= lastLine) continue;
                    lastLine = line.number;
                    decorate(line, builder, skip);
                }
            }
            return builder.finish();
        }
    }

    const spec: PluginSpec<EditorExtension> = { decorations: v => v.decorations };
    return ViewPlugin.fromClass(EditorExtension, spec);
}

const BLANK = /^\s*$/;

/**
 * Markup mode, Live Preview: `{phrase}` -> phrase marked `sp-text`, braces and padding `sp-brace`.
 * Scans whole paragraphs touching the viewport, so a phrase may span lines. The phrase holding the
 * cursor stays raw for editing.
 */
class MarkupExtension implements PluginValue {
    decorations: DecorationSet;

    constructor(view: EditorView) {
        this.decorations = this.build(view);
    }

    update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged) {
            this.decorations = this.build(update.view);
        }
    }

    build(view: EditorView): DecorationSet {
        const builder = new RangeSetBuilder<Decoration>();
        const { doc } = view.state;
        const tree: Tree = syntaxTree(view.state);
        const head = view.hasFocus ? view.state.selection.main.head : -1;
        let next = 1;

        for (const { from, to } of view.visibleRanges) {
            const last = doc.lineAt(to).number;
            for (let n = Math.max(next, doc.lineAt(from).number); n <= last;) {
                if (BLANK.test(doc.line(n).text)) { n++; continue; }
                let first = n;
                while (first > next && !BLANK.test(doc.line(first - 1).text)) first--;
                let end = n;
                while (end < doc.lines && !BLANK.test(doc.line(end + 1).text)) end++;
                const start = doc.line(first).from;
                const text = doc.sliceString(start, doc.line(end).to);
                for (const m of text.matchAll(MARKUP)) {
                    const at = start + m.index!;
                    const bounds = phraseBounds(at, m[0]);
                    if (!bounds) continue;
                    if (SKIP_NODE.test(tree.resolveInner(at + 1, 1).name)) continue;
                    if (head >= at && head <= at + m[0].length) {
                        builder.add(at, at + m[0].length, rawMark);
                        continue;
                    }
                    builder.add(at, bounds[0], braceMark);
                    builder.add(bounds[0], bounds[1], spMark);
                    builder.add(bounds[1], at + m[0].length, braceMark);
                }
                n = next = end + 1;
            }
        }
        return builder.finish();
    }
}

export const markupExtension = ViewPlugin.fromClass(MarkupExtension, { decorations: v => v.decorations });

/** Words mode: runs of Toki Pona words marked `sp-text`; `!!` line prefix keeps the line latin. */
export const wordsExtension = lineDecorations((line, builder, skip) => {
    const optOut = line.text.match(OPT_OUT);
    if (optOut) {
        builder.add(line.from, line.from + optOut[0].length, indicatorMark);
        return;
    }
    for (const [a, b] of tokiPonaRanges(line.text)) {
        const start = line.from + a;
        if (skip(start)) continue;
        builder.add(start, line.from + b, spMark);
    }
});
