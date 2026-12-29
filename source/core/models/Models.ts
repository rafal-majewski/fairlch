import {fairlch_} from "../fairlch/module.ts";
import type {types_} from "../types/module.ts";
import * as culori from "culori";
interface ColorModelInfo {
	readonly description: string;
	readonly id: types_.ColorModelId;
	readonly label: string;
	readonly legacyName: string;
}
const converterToOklch = culori.converter(`oklch`);
const hslHueOffset = -converterToOklch({h: 0, l: 0.5, mode: `hsl`, s: 1}).h;
const colorModels: readonly ColorModelInfo[] = [
	{
		description: `Perceptual FairLCH model with exact lightness and hue integration. Chroma is normalized to the minimum arc length to the minimax chroma across hues, so 1 is safe for every hue at the given lightness; values above 1 may not fit every hue.`,
		id: `fairlch`,
		label: `FairLCH · exact`,
		legacyName: `webcolor`,
	},
	{
		description: `The same FairLCH model using precomputed piecewise-linear lightness and hue mappings (the POC "mapped" mode). Faster for dense tables and geometry.`,
		id: `fairlch-mapped`,
		label: `FairLCH · lookup mapping`,
		legacyName: `mapped`,
	},
	{
		description: `Old "linear-local" mode: uses OKLCH lightness directly, FairLCH hue angle, and scales chroma to the maximum gamut chroma available at that lightness and hue.`,
		id: `oklch-local`,
		label: `OKLCH · local chroma limit`,
		legacyName: `linear-local`,
	},
	{
		description: `Old "linear-global" mode: uses OKLCH lightness directly and scales chroma to the smallest per-hue gamut maximum at that lightness (FairLCH's minimax chroma).`,
		id: `oklch-global`,
		label: `OKLCH · global chroma limit`,
		legacyName: `linear-global`,
	},
	{
		description: `Old "hsl" mode: HSL with saturation mapped to chroma and lightness mapped to FairLCH lightness, with hue offset to align the hue reference.`,
		id: `hsl`,
		label: `HSL · hue-aligned`,
		legacyName: `hsl`,
	},
];
const globalMaxWebChromaCache = new Map<types_.ColorModelId, number>();
function isColorModelId(value: string): value is types_.ColorModelId {
	for (const model of colorModels) {
		if (model.id === value) {
			return true;
		}
	}
	return false;
}
function getColorModelInfo(mode: types_.ColorModelId): ColorModelInfo {
	const model = colorModels.find((candidate) => {
		return candidate.id === mode;
	});
	if (model === undefined) {
		return {description: ``, id: mode, label: mode, legacyName: mode};
	}
	return model;
}
function createOklchResult(color: culori.Oklch): types_.OklchColor {
	const hue = Number.isFinite(color.h) ? color.h : 0;
	return fairlch_.createOklch(color.l, color.c, hue);
}
function sampleHslToOklch(
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | types_.OklchColor {
	if (lightness < 0 || lightness > 1 || chroma < 0 || chroma > 1) {
		return null;
	}
	const hueDegrees = (hueRadians * 180) / Math.PI;
	const hue = fairlch_.wrapDegrees(hueDegrees + hslHueOffset);
	const oklch = converterToOklch({
		h: hue,
		l: lightness,
		mode: `hsl`,
		s: chroma,
	});
	return createOklchResult(oklch);
}
function getModelMaxWebChroma(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
): number {
	switch (mode) {
		case `fairlch-mapped`:
		case `fairlch`: {
			if (lightness < 0 || lightness > 1) {
				return 1;
			}
			return fairlch_.getTableMaxWebChroma(
				lightness,
				hueRadians,
				mode === `fairlch`,
			);
		}
		case `hsl`:
		case `oklch-local`: {
			return 1;
		}
		case `oklch-global`: {
			if (lightness < 0 || lightness > 1) {
				return 1;
			}
			const hueDegrees = (hueRadians * 180) / Math.PI;
			const localMax = fairlch_.getTableMaxCuloriChroma(lightness, hueDegrees);
			const minimax = fairlch_.getTableMinimaxCuloriChroma(lightness);
			if (minimax <= 1e-6 || localMax <= 1e-9) {
				return 1;
			}
			return Math.max(1, localMax / minimax);
		}
		default: {
			return 1;
		}
	}
}
function sampleColorOklch(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | types_.OklchColor {
	switch (mode) {
		case `fairlch-mapped`:
		case `fairlch`: {
			const fairlchColor = fairlch_.createFairLCHColor(
				lightness,
				chroma,
				hueRadians,
			);
			return fairlch_.convertFairLCHToOklchWithTables(
				fairlchColor,
				mode === `fairlch`,
			);
		}
		case `hsl`: {
			return sampleHslToOklch(lightness, hueRadians, chroma);
		}
		case `oklch-global`: {
			if (lightness < 0 || lightness > 1 || chroma < 0) {
				return null;
			}
			const maximum = getModelMaxWebChroma(mode, lightness, hueRadians);
			if (chroma > maximum + 1e-5) {
				return null;
			}
			const hueDegrees = (hueRadians * 180) / Math.PI;
			const minimax = fairlch_.getTableMinimaxCuloriChroma(lightness);
			return fairlch_.createOklch(lightness, chroma * minimax, hueDegrees);
		}
		case `oklch-local`: {
			if (lightness < 0 || lightness > 1 || chroma < 0 || chroma > 1) {
				return null;
			}
			const hueDegrees = (hueRadians * 180) / Math.PI;
			const localMax = fairlch_.getTableMaxCuloriChroma(lightness, hueDegrees);
			return fairlch_.createOklch(lightness, chroma * localMax, hueDegrees);
		}
		default: {
			return null;
		}
	}
}
function sampleColorRgb(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | types_.RgbColor {
	const oklch = sampleColorOklch(mode, lightness, hueRadians, chroma);
	if (oklch === null) {
		return null;
	}
	return fairlch_.oklchToRgb(oklch);
}
function getGlobalMaxWebChroma(mode: types_.ColorModelId): number {
	const cached = globalMaxWebChromaCache.get(mode);
	if (cached !== undefined) {
		return cached;
	}
	let maximum = 1;
	for (
		let lightnessIndex = 2;
		lightnessIndex <= 98;
		lightnessIndex = lightnessIndex + 2
	) {
		const lightness = lightnessIndex / 100;
		for (let hueDegrees = 0; hueDegrees < 360; hueDegrees = hueDegrees + 5) {
			const value = getModelMaxWebChroma(
				mode,
				lightness,
				(hueDegrees * Math.PI) / 180,
			);
			if (value > maximum) {
				maximum = value;
			}
		}
	}
	const result = Math.ceil(maximum * 10) / 10;
	globalMaxWebChromaCache.set(mode, result);
	return result;
}
export {
	colorModels,
	getColorModelInfo,
	getGlobalMaxWebChroma,
	getModelMaxWebChroma,
	isColorModelId,
	sampleColorOklch,
	sampleColorRgb,
};
