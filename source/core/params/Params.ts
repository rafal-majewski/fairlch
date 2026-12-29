import {models_} from "../models/module.ts";
import type {types_} from "../types/module.ts";
interface SearchParamsReader {
	readonly get: (name: string) => null | string;
}
interface CylinderPageState {
	readonly camera: types_.CameraState;
	readonly config: types_.CylinderGeometryConfig;
	readonly maxChroma: number;
	readonly renderer: types_.CylinderRendererId;
}
interface ComparePageState {
	readonly chromaSteps: number;
	readonly hueDegrees: number;
	readonly lightnessSteps: number;
	readonly model: types_.ColorModelId;
}
interface PalettePageState {
	readonly chromaSteps: number;
	readonly hueOffsetDegrees: number;
	readonly hues: number;
	readonly lightnessSteps: number;
	readonly model: types_.ColorModelId;
}
interface GeneratePageState {
	readonly fairChromaSamples: number;
	readonly fairHueSamples: number;
	readonly fairLightnessSamples: number;
	readonly language: `js` | `ts`;
	readonly oklchChromaSamples: number;
	readonly oklchHueSamples: number;
	readonly oklchLightnessSamples: number;
}
interface GeneratorPageState {
	readonly fairChromaSamples: number;
	readonly fairHueSamples: number;
	readonly fairLightnessSamples: number;
	readonly method: types_.GeneratorMethod;
	readonly oklchChromaSamples: number;
	readonly oklchHueSamples: number;
	readonly oklchLightnessSamples: number;
	readonly target: types_.GeneratorTarget;
}
interface ConvertPageState {
	readonly fromC: number;
	readonly fromH: number;
	readonly fromL: number;
	readonly interpolateC1: number;
	readonly interpolateC2: number;
	readonly interpolateH1: number;
	readonly interpolateH2: number;
	readonly interpolateL1: number;
	readonly interpolateL2: number;
	readonly interpolateSteps: number;
	readonly toC: number;
	readonly toH: number;
	readonly toL: number;
}
const colorModelIds: readonly types_.ColorModelId[] = [
	`fairlch`,
	`fairlch-mapped`,
	`hsl`,
	`oklch-global`,
	`oklch-local`,
];
const cylinderSliceIds: readonly types_.CylinderSlice[] = [
	`none`,
	`chroma`,
	`lightness`,
	`hue`,
];
function isCylinderSliceId(value: string): value is types_.CylinderSlice {
	for (const id of cylinderSliceIds) {
		if (id === value) {
			return true;
		}
	}
	return false;
}
const cylinderRendererIds: readonly types_.CylinderRendererId[] = [
	`svg`,
	`css`,
	`webgl`,
	`three`,
];
function isCylinderRendererId(
	value: string,
): value is types_.CylinderRendererId {
	for (const id of cylinderRendererIds) {
		if (id === value) {
			return true;
		}
	}
	return false;
}
function clamp(value: number, minimum: number, maximum: number): number {
	return Math.min(maximum, Math.max(minimum, value));
}
function parseNumber(
	searchParams: SearchParamsReader,
	name: string,
	fallback: number,
	minimum: number,
	maximum: number,
): number {
	const raw = searchParams.get(name);
	if (raw === null) {
		return fallback;
	}
	const parsed = Number.parseFloat(raw);
	if (!Number.isFinite(parsed)) {
		return fallback;
	}
	return clamp(parsed, minimum, maximum);
}
function parseInteger(
	searchParams: SearchParamsReader,
	name: string,
	fallback: number,
	minimum: number,
	maximum: number,
): number {
	return Math.round(
		parseNumber(searchParams, name, fallback, minimum, maximum),
	);
}
function parseBoolean(
	searchParams: SearchParamsReader,
	name: string,
	fallback: boolean,
): boolean {
	const raw = searchParams.get(name);
	if (raw === null) {
		return fallback;
	}
	return raw === `1` || raw === `true` || raw === `on`;
}
function parseColorModel(
	searchParams: SearchParamsReader,
	name: string,
	fallback: types_.ColorModelId,
): types_.ColorModelId {
	const raw = searchParams.get(name);
	if (raw === null) {
		return fallback;
	}
	for (const id of colorModelIds) {
		if (id === raw) {
			return id;
		}
	}
	return fallback;
}
function parseCylinderSlice(
	searchParams: SearchParamsReader,
	fallback: types_.CylinderSlice,
): types_.CylinderSlice {
	const raw = searchParams.get(`slice`);
	if (raw === null) {
		return fallback;
	}
	for (const id of cylinderSliceIds) {
		if (id === raw) {
			return id;
		}
	}
	return fallback;
}
function parseCylinderRenderer(
	searchParams: SearchParamsReader,
	fallback: types_.CylinderRendererId,
): types_.CylinderRendererId {
	const raw = searchParams.get(`renderer`);
	if (raw === null) {
		return fallback;
	}
	for (const id of cylinderRendererIds) {
		if (id === raw) {
			return id;
		}
	}
	return fallback;
}
function parseSliceValue(
	slice: types_.CylinderSlice,
	searchParams: SearchParamsReader,
	maxChroma: number,
): number {
	switch (slice) {
		case `chroma`: {
			return parseNumber(searchParams, `value`, 1, 0, maxChroma);
		}
		case `hue`: {
			return parseNumber(searchParams, `value`, 0, 0, 360);
		}
		case `lightness`: {
			return parseNumber(searchParams, `value`, 0.5, 0, 1);
		}
		case `none`: {
			return 0;
		}
		default: {
			return 0;
		}
	}
}
function parseCylinderPageState(
	searchParams: SearchParamsReader,
): CylinderPageState {
	const mode = parseColorModel(searchParams, `mode`, `fairlch`);
	const slice = parseCylinderSlice(searchParams, `none`);
	const maxChroma = Math.max(1, models_.getGlobalMaxWebChroma(mode));
	const value = parseSliceValue(slice, searchParams, maxChroma);
	const config: types_.CylinderGeometryConfig = {
		bumps: parseBoolean(searchParams, `bumps`, false),
		mode: mode,
		resolution: parseInteger(searchParams, `resolution`, 40, 8, 96),
		shell: parseBoolean(searchParams, `shell`, false),
		slice: slice,
		value: value,
	};
	const camera: types_.CameraState = {
		pitch: parseNumber(searchParams, `pitch`, 0.45, -1.5, 1.5),
		yaw: parseNumber(searchParams, `yaw`, 0.8, 0, 2 * Math.PI),
		zoom: parseNumber(searchParams, `zoom`, 0.71, 0, 1),
	};
	return {
		camera: camera,
		config: config,
		maxChroma: maxChroma,
		renderer: parseCylinderRenderer(searchParams, `svg`),
	};
}
function parseComparePageState(
	searchParams: SearchParamsReader,
): ComparePageState {
	return {
		chromaSteps: parseInteger(searchParams, `chromaSteps`, 21, 2, 51),
		hueDegrees: parseNumber(searchParams, `hue`, 0, 0, 360),
		lightnessSteps: parseInteger(searchParams, `lightnessSteps`, 21, 2, 51),
		model: parseColorModel(searchParams, `model`, `fairlch`),
	};
}
function parsePalettePageState(
	searchParams: SearchParamsReader,
): PalettePageState {
	return {
		chromaSteps: parseInteger(searchParams, `chromas`, 5, 1, 12),
		hueOffsetDegrees: parseNumber(searchParams, `hueOffset`, 28.07, 0, 360),
		hues: parseInteger(searchParams, `hues`, 3, 1, 12),
		lightnessSteps: parseInteger(searchParams, `lightnesses`, 5, 1, 36),
		model: parseColorModel(searchParams, `model`, `fairlch`),
	};
}
function parseConvertPageState(
	searchParams: SearchParamsReader,
): ConvertPageState {
	const maxChroma = 4;
	return {
		fromC: parseNumber(searchParams, `c`, 0.4, 0, maxChroma),
		fromH: parseNumber(searchParams, `h`, 30, 0, 360),
		fromL: parseNumber(searchParams, `l`, 0.55, 0, 1),
		interpolateC1: parseNumber(searchParams, `c1`, 0.4, 0, maxChroma),
		interpolateC2: parseNumber(searchParams, `c2`, 0.8, 0, maxChroma),
		interpolateH1: parseNumber(searchParams, `h1`, 30, 0, 360),
		interpolateH2: parseNumber(searchParams, `h2`, 210, 0, 360),
		interpolateL1: parseNumber(searchParams, `l1`, 0.4, 0, 1),
		interpolateL2: parseNumber(searchParams, `l2`, 0.75, 0, 1),
		interpolateSteps: parseInteger(searchParams, `steps`, 8, 1, 40),
		toC: parseNumber(searchParams, `toC`, 0.18, 0, 0.6),
		toH: parseNumber(searchParams, `toH`, 30, 0, 360),
		toL: parseNumber(searchParams, `toL`, 0.55, 0, 1),
	};
}
function parseGeneratorTarget(
	searchParams: SearchParamsReader,
): types_.GeneratorTarget {
	const raw = searchParams.get(`target`);
	if (raw === `js` || raw === `ts`) {
		return raw;
	}
	return `css`;
}
function parseGeneratorMethod(
	searchParams: SearchParamsReader,
): types_.GeneratorMethod {
	return searchParams.get(`method`) === `formula` ? `formula` : `interpolation`;
}
function parseGeneratorPageState(
	searchParams: SearchParamsReader,
): GeneratorPageState {
	const target = parseGeneratorTarget(searchParams);
	const method = parseGeneratorMethod(searchParams);
	const isCss = target === `css`;
	const defaultHue = isCss ? 12 : 24;
	const defaultLightness = isCss ? 16 : 96;
	const defaultChroma = isCss ? 16 : 64;
	const maximumHue = isCss ? 16 : 128;
	const maximumLightness = isCss ? 24 : 192;
	const maximumChroma = isCss ? 24 : 128;
	return {
		fairChromaSamples: parseInteger(
			searchParams,
			`fc`,
			defaultChroma,
			4,
			maximumChroma,
		),
		fairHueSamples: parseInteger(searchParams, `fh`, defaultHue, 4, maximumHue),
		fairLightnessSamples: parseInteger(
			searchParams,
			`fl`,
			defaultLightness,
			4,
			maximumLightness,
		),
		method: method,
		oklchChromaSamples: parseInteger(
			searchParams,
			`oc`,
			isCss ? 8 : 33,
			4,
			maximumChroma,
		),
		oklchHueSamples: parseInteger(
			searchParams,
			`oh`,
			isCss ? 12 : 24,
			4,
			maximumHue,
		),
		oklchLightnessSamples: parseInteger(
			searchParams,
			`ol`,
			isCss ? 16 : 49,
			4,
			maximumLightness,
		),
		target: target,
	};
}
function parseGeneratePageState(
	searchParams: SearchParamsReader,
): GeneratePageState {
	const rawLanguage = searchParams.get(`lang`);
	const language = rawLanguage === `ts` ? `ts` : `js`;
	return {
		fairChromaSamples: parseInteger(searchParams, `fc`, 64, 4, 128),
		fairHueSamples: parseInteger(searchParams, `fh`, 24, 8, 128),
		fairLightnessSamples: parseInteger(searchParams, `fl`, 96, 4, 192),
		language: language,
		oklchChromaSamples: parseInteger(searchParams, `oc`, 33, 4, 128),
		oklchHueSamples: parseInteger(searchParams, `oh`, 24, 8, 128),
		oklchLightnessSamples: parseInteger(searchParams, `ol`, 49, 4, 192),
	};
}
export type {
	ComparePageState,
	ConvertPageState,
	CylinderPageState,
	GeneratePageState,
	GeneratorPageState,
	PalettePageState,
};
export {
	isCylinderRendererId,
	isCylinderSliceId,
	parseColorModel,
	parseComparePageState,
	parseConvertPageState,
	parseCylinderPageState,
	parseGeneratePageState,
	parseGeneratorPageState,
	parseNumber,
	parsePalettePageState,
};
