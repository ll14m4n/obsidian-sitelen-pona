import linjaPona from '../assets/linja-pona-4.9.otf?inline';
import nasinNanpa from '../assets/nasin-nanpa-4.0.2.otf?inline';

/** Fonts shipped inside main.js (data URLs): BRAT and the community store copy only main.js/styles.css/manifest.json. */
export interface BundledFont {
    name: string;
    url: string;
    sizeAdjust: string;
}

export const BUNDLED_FONTS: Record<string, BundledFont> = {
    'nasin-nanpa': { name: 'nasin nanpa 4.0.2', url: nasinNanpa, sizeAdjust: '130%' },
    'linja-pona': { name: 'linja pona 4.9', url: linjaPona, sizeAdjust: '130%' },
};

export const DEFAULT_FONT = 'nasin-nanpa';
