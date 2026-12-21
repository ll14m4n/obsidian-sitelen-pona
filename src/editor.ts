import { EditorView, ViewPlugin, ViewUpdate, PluginValue, DecorationSet, Decoration, PluginSpec } from "@codemirror/view";
import { RangeSetBuilder, Line } from '@codemirror/state';
import { syntaxTree } from "@codemirror/language";
import { MARKUP } from './tokipona';
import { OPT_OUT, tokiPonaRanges } from './words';

const SKIP_NODE = /codeblock|code|frontmatter|math|url/i;
const spMark = Decoration.mark({ class: 'sp-text' });
const braceMark = Decoration.mark({ class: 'sp-brace' });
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

/** Markup mode: `{phrase}` -> phrase marked `sp-text`, braces and padding marked `sp-brace`. */
export const markupExtension = lineDecorations((line, builder, skip) => {
    for (const m of line.text.matchAll(MARKUP)) {
        const start = line.from + m.index!;
        const end = start + m[0].length;
        if (skip(start + 1)) continue;
        const inner = m[1]!;
        const a = start + 1 + (inner.length - inner.trimStart().length);
        const b = end - 1 - (inner.length - inner.trimEnd().length);
        if (a >= b) continue;
        builder.add(start, a, braceMark);
        builder.add(a, b, spMark);
        builder.add(b, end, braceMark);
    }
});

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
