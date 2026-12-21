# Sitelen Pona

Renders Toki Pona phrases written as `{sina moku}` in sitelen pona.

## Fork

Fork of [luanalatte/obsidian-sitelen-pona](https://github.com/luanalatte/obsidian-sitelen-pona) 1.0.1 by Luana Latte. Changes:

| upstream 1.0.1 | this fork |
|---|---|
| ligatures replace letters inside any word (`hello` gets glyphs for `e`, `o`) | whole words only; names stay latin |
| whole note rendered, opt-in via `sitelen-pona` cssclass | `{phrase}` markup in every note, opt-out via `pona-off`; old behaviour kept as **Words (legacy)** mode |
| backlinks pane rendered too | backlinks, code, math, frontmatter left alone |
| one built-in font (linja pona) | two fonts embedded in the plugin - nasin nanpa 4.0.2 (default) and linja pona 4.9 - plus a custom font file / installed family ([#1](https://github.com/luanalatte/obsidian-sitelen-pona/issues/1)) |

Install: [BRAT](https://github.com/TfTHacker/obsidian42-brat) -> Add beta plugin -> `ll14m4n/obsidian-sitelen-pona`. Same plugin id as upstream: disable the original first.

## Usage

Two modes, Settings -> Sitelen Pona -> **Mode**.

### Markup (default)

Wrap a phrase in braces: `{sina moku} - you eat` shows the glyphs for `sina moku`, the rest stays latin.

- Works in every note. Add `pona-off` to a note's `cssclasses` (or run `Sitelen Pona: Toggle for this note`) to turn it off there.
- Braces are hidden; the phrase under the cursor shows the raw text.
- A phrase may span lines of one paragraph (`{toki` / `pona}`); a blank line ends it. No nesting.

### Words

The original behaviour, fixed to match whole words: in notes with `sitelen-pona` in `cssclasses` (toggle command adds it), every Toki Pona word is rendered in sitelen pona; other words (`hello world`) stay latin instead of having letters like `e` / `o` replaced inside them.

- A line of only Toki Pona words is rendered whole; names (capitalized words) stay latin.
- Prefix a line with `!!` to keep it latin.
- **Caveat:** detection is by vocabulary, so words that look the same in other languages are caught too: English `a`, `open`, `pan`, `mute`; Spanish `sin`, `en`; Polish `ale`, `mama`. A lone look-alike in a mixed line is skipped; two in a row (`a pan`) are not. Use Markup mode or `!!` for mixed-language notes.

Both modes leave code, math, frontmatter and the backlinks pane alone.

## Font

Settings -> Sitelen Pona -> **Font**: nasin nanpa (default) or linja pona, both embedded in `main.js` - nothing to install, work on every platform (desktop, iPad, iPhone, Android). Or **Custom** - a font file in the vault (syncs, works on mobile), an absolute path (`~/fonts/x.otf`, desktop only) or an installed font family. Fonts: https://sona.pona.la/wiki/Fonts

## Font License

Bundled fonts: [linja-pona](https://musilili.net/linja-pona/) by musilili.net, jan Wesi and David A Roberts which is licensed under [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/).

[nasin nanpa](https://github.com/ETBCOR/nasin-nanpa) by jan Itan is licensed under the MIT License.

## License

GPL-3.0, as upstream. Original code (c) Luana Latte; fork changes (c) ll14m4n.
