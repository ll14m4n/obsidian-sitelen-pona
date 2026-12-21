import '../styles.css';

import { App, debounce, Notice, Platform, Plugin, PluginSettingTab, Setting } from "obsidian";
import { Extension } from '@codemirror/state';
import { markupExtension, wordsExtension } from './editor';
import { wrapMarkup, wrapWords } from './reading';
import { BUNDLED_FONTS, DEFAULT_FONT } from './fonts';

const CUSTOM = 'custom';

/** markup: `{phrase}` in every note, `pona-off` opts out. words: Toki Pona words in notes with `sitelen-pona` (upstream 1.x behaviour). */
type Mode = 'markup' | 'words';

interface SitelenPonaSettings {
    mode: Mode;
    /** Key of BUNDLED_FONTS, or 'custom'. */
    font: string;
    /** Custom: vault path of a font file (.otf/.ttf/.woff2); wins over fontFamily. */
    fontFile: string;
    /** Custom: installed font family name. */
    fontFamily: string;
}

const DEFAULT_SETTINGS: SitelenPonaSettings = {
    mode: 'markup',
    font: DEFAULT_FONT,
    fontFile: '',
    fontFamily: '',
}

/** FontFaceSet with add/delete; the DOM lib in use types it without them. */
const fontSet = () => document.fonts as unknown as Set<FontFace>;

/** Family name the selected font is registered under. */
const FAMILY = 'sitelen pona active';

/** Per-note class the toggle command flips: opt-out in markup mode, opt-in in words mode. */
const NOTE_CLASS: Record<Mode, string> = { markup: 'pona-off', words: 'sitelen-pona' };

function noteClasses(fm: Record<string, unknown> | undefined): unknown[] {
    const classes = fm?.cssclasses;
    return typeof classes === 'string' ? [classes] : Array.isArray(classes) ? classes : [];
}

export default class SitelenPona extends Plugin {
    settings: SitelenPonaSettings;
    private customFont: FontFace | null = null;
    /** Mutable so a mode switch swaps the extension in open editors. */
    private editorExtensions: Extension[] = [];

    async onload() {
        await this.loadSettings();
        await this.applyFont();
        this.addSettingTab(new SitelenPonaSettingTab(this.app, this));

        this.registerEditorExtension(this.editorExtensions);
        this.applyMode();

        this.registerMarkdownPostProcessor((el, ctx) => {
            const fm = this.app.metadataCache.getCache(ctx.sourcePath)?.frontmatter ?? ctx.frontmatter;
            const classes = noteClasses(fm);
            if (this.settings.mode === 'markup') {
                if (!classes.includes(NOTE_CLASS.markup)) wrapMarkup(el);
            } else if (classes.includes(NOTE_CLASS.words)) {
                wrapWords(el);
            }
        })

        this.addCommand({
            id: 'toggle-font',
            name: 'Toggle for this note',
            editorCallback: (editor, ctx) => {
                if (!ctx.file) return;
                const cls = NOTE_CLASS[this.settings.mode];

                this.app.fileManager.processFrontMatter(ctx.file, fm => {
                    const classes = noteClasses(fm);
                    if (classes.includes(cls)) {
                        fm.cssclasses = classes.filter(c => c !== cls);
                        if (fm.cssclasses.length === 0) delete fm.cssclasses;
                    } else {
                        fm.cssclasses = [...classes, cls];
                    }
                }).catch(err => {
                    console.error(err)
                })
            },
        })
    }

    /** Editor extension + body class (CSS scope) for the current mode; reading views re-render on note reopen. */
    applyMode() {
        const words = this.settings.mode === 'words';
        this.editorExtensions.length = 0;
        this.editorExtensions.push(words ? wordsExtension : markupExtension);
        this.app.workspace.updateOptions();
        document.body.toggleClass('sitelen-pona-words', words);
    }

    onunload() {
        this.dropFont();
        document.body.style.removeProperty('--sitelen-pona-font');
        document.body.removeClass('sitelen-pona-words');
    }

    private dropFont() {
        if (this.customFont) fontSet().delete(this.customFont);
        this.customFont = null;
    }

    private async registerFont(source: string | ArrayBuffer, sizeAdjust = '100%') {
        const face = new FontFace(FAMILY, source, { sizeAdjust } as FontFaceDescriptors);
        await face.load();
        fontSet().add(face);
        this.customFont = face;
    }

    /** Registers the selected font (bundled, vault file or installed family) and points `--sitelen-pona-font` at it. */
    async applyFont() {
        this.dropFont();
        const { font, fontFile, fontFamily } = this.settings;
        let family = FAMILY;
        try {
            const bundled = BUNDLED_FONTS[font];
            if (bundled) {
                await this.registerFont(`url(${bundled.url})`, bundled.sizeAdjust);
            } else if (fontFile.trim()) {
                await this.registerFont(await this.readFontFile(fontFile.trim()));
            } else if (fontFamily.trim()) {
                family = fontFamily.trim();
            } else {
                const fallback = BUNDLED_FONTS[DEFAULT_FONT]!;
                await this.registerFont(`url(${fallback.url})`, fallback.sizeAdjust);
            }
        } catch (err) {
            console.error('sitelen-pona: font', err);
            new Notice(`Sitelen Pona: cannot load font ${fontFile.trim() || fontFamily.trim()}\n${err}`);
        }
        document.body.style.setProperty('--sitelen-pona-font', `"${family}"`);
    }

    /** Vault-relative path anywhere; absolute or ~ path on desktop only (Node fs). */
    private async readFontFile(path: string): Promise<ArrayBuffer> {
        const absolute = /^(\/|~[\/]|[A-Za-z]:[\\/]|\\\\)/.test(path);
        if (!absolute) return this.app.vault.adapter.readBinary(path);
        if (!Platform.isDesktopApp) throw new Error('absolute paths work on desktop only; put the font in the vault');
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const fs = require('fs') as typeof import('fs');
        const os = require('os') as typeof import('os');
        const buf = await fs.promises.readFile(path.replace(/^~/, os.homedir()));
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    }

    /** For text fields: store at once, reload the font after typing stops. */
    saveSettingsLater = debounce(() => this.saveSettings(), 800, true);

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData())
    }

    async saveSettings() {
        await this.saveData(this.settings)
        await this.applyFont()
    }
}

/** Builds rich text from parts: plain strings, or [text] rendered as <code>. */
function rich(el: HTMLElement, parts: (string | [string])[]) {
    for (const p of parts) {
        if (typeof p === 'string') el.appendText(p);
        else el.createEl('code', { text: p[0] });
    }
}

function modeDescription(): DocumentFragment {
    return createFragment(f => {
        const ul = f.createEl('ul', { cls: 'sitelen-pona-mode-desc' });
        const markup = ul.createEl('li');
        markup.createEl('strong', { text: 'Markup' });
        rich(markup, [' - only text in braces: ', ['{sina moku}'], '.']);
        rich(markup.createDiv(), ['Every note. To turn a note off, add ', ['pona-off'], ' to its cssclasses.']);

        const words = ul.createEl('li');
        words.createEl('strong', { text: 'Words' });
        rich(words, [' - every Toki Pona word, in notes with ', ['sitelen-pona'], ' in cssclasses.']);
        rich(words.createDiv(), ['Also catches look-alikes from other languages: English ', ['a'], ' ', ['open'], ' ', ['pan'],
            ', Spanish ', ['sin'], ' ', ['en'], ', Polish ', ['ale'], '.']);
    });
}

class SitelenPonaSettingTab extends PluginSettingTab {
    constructor(app: App, private plugin: SitelenPona) {
        super(app, plugin);
    }

    display() {
        const { containerEl } = this;
        const s = this.plugin.settings;
        containerEl.empty();

        new Setting(containerEl)
            .setName('Mode')
            .setDesc(modeDescription())
            .addDropdown(d => d
                .addOption('markup', 'Markup (default)')
                .addOption('words', 'Words (legacy)')
                .setValue(s.mode)
                .onChange(async v => {
                    s.mode = v as Mode;
                    await this.plugin.saveData(s);
                    this.plugin.applyMode();
                }));

        new Setting(containerEl)
            .setName('Font')
            .setDesc('Bundled fonts work everywhere, mobile included.')
            .addDropdown(d => {
                for (const [id, f] of Object.entries(BUNDLED_FONTS)) d.addOption(id, f.name);
                d.addOption(CUSTOM, 'Custom...');
                d.setValue(s.font).onChange(async v => {
                    s.font = v;
                    await this.plugin.saveSettings();
                    this.display();
                });
            });

        if (s.font !== CUSTOM) return;

        new Setting(containerEl)
            .setName('Font file')
            .setDesc('Font file (.otf, .ttf, .woff2). Vault path syncs and works on mobile; absolute path works on desktop only. Overrides font family.')
            .addText(t => t
                .setPlaceholder('meta/fonts/font.otf')
                .setValue(s.fontFile)
                .onChange(v => {
                    s.fontFile = v;
                    this.plugin.saveSettingsLater();
                }));

        new Setting(containerEl)
            .setName('Font family')
            .setDesc('Name of a font installed in the system.')
            .addText(t => t
                .setValue(s.fontFamily)
                .onChange(v => {
                    s.fontFamily = v;
                    this.plugin.saveSettingsLater();
                }));
    }
}
