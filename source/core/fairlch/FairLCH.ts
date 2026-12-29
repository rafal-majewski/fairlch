import type {types_} from "../types/module.ts";
import * as culori from "culori";
type CuloriColor = culori.Color;
type CuloriOklch = culori.Oklch;
type CuloriLab65 = culori.Lab65;
type CuloriRgb = culori.Rgb;
const differenceFunction = culori.differenceCiede2000();
const toLab65 = culori.converter(`lab65`);
const toOklch = culori.converter(`oklch`);
const toRgb = culori.converter(`rgb`);
const toP3 = culori.converter(`p3`);
const toRec2020 = culori.converter(`rec2020`);
const twoPi = 2 * Math.PI;
const referenceHueRing = {
	chroma: 0.169464111328125,
	lightness: 0.7030557637790548,
};
const lightnessGridCount = 65;
const hueGridCount = 180;
const gamutChecks: readonly {
	readonly convert: (color: CuloriColor) => CuloriRgb;
	readonly id: types_.GamutId;
}[] = [
	{convert: toRgb, id: `rgb`},
	{convert: toP3, id: `p3`},
	{convert: toRec2020, id: `rec2020`},
];
interface MonotonicSample {
	readonly culoriValue: number;
	readonly webValue: number;
}
interface MonotonicMapping {
	readonly mapCuloriToWeb: (value: number) => number;
	readonly mapWebToCulori: (value: number) => number;
}
interface GamutTable {
	readonly maxChroma: Float32Array;
	readonly minimaxChroma: Float32Array;
}
interface ReferenceRing {
	readonly chroma: number;
	readonly lightness: number;
}
let gamutTableCache: GamutTable | null = null;
const exactMinimaxArcCache = new Map<number, number>();
const coarseMinimaxArcCache = new Map<number, number>();
let lightnessMappingCache: MonotonicMapping | null = null;
let hueMappingCache: MonotonicMapping | null = null;
const exactMinimaxCache = new Map<number, number>();
const exactLightnessCache = new Map<number, number>();
const exactCuloriLightnessCache = new Map<number, number>();
const fairHueCache = new Map<number, number>();
const culoriHueCache = new Map<number, number>();
function clamp(value: number, minimum: number, maximum: number): number {
	return Math.min(maximum, Math.max(minimum, value));
}
function wrapRadians(radians: number): number {
	return ((radians % twoPi) + twoPi) % twoPi;
}
function wrapDegrees(degrees: number): number {
	return ((degrees % 360) + 360) % 360;
}
function quantize(value: number): number {
	return Math.round(value * 100000) / 100000;
}
function createOklch(
	lightness: number,
	chroma: number,
	hue: number,
): types_.OklchColor {
	return {c: chroma, h: hue, l: lightness, mode: `oklch`};
}
function createSrgbRgb(r: number, g: number, b: number): types_.RgbColor {
	return {b: clamp(b, 0, 1), g: clamp(g, 0, 1), r: clamp(r, 0, 1)};
}
function gaussLegendre(count: number): {
	readonly nodes: Float64Array;
	readonly weights: Float64Array;
} {
	const nodes = new Float64Array(count);
	const weights = new Float64Array(count);
	for (let index = 0; index < count; index = index + 1) {
		let x = Math.cos((Math.PI * (index + 0.75)) / (count + 0.5));
		let derivative = 0;
		for (let iteration = 0; iteration < 100; iteration = iteration + 1) {
			let previousPrevious = 1;
			let previous = x;
			for (let k = 2; k <= count; k = k + 1) {
				const current =
					((2 * k - 1) * x * previous - (k - 1) * previousPrevious) / k;
				previousPrevious = previous;
				previous = current;
			}
			derivative = (count * (x * previous - previousPrevious)) / (x * x - 1);
			const next = x - previous / derivative;
			if (Math.abs(next - x) < 1e-15) {
				x = next;
				break;
			}
			x = next;
		}
		nodes[index] = x;
		weights[index] = 2 / ((1 - x * x) * derivative * derivative);
	}
	return {nodes: nodes, weights: weights};
}
const gaussLegendreData = gaussLegendre(32);
const coarseGaussLegendreData = gaussLegendre(12);
function integrate(
	from: number,
	to: number,
	f: (value: number) => number,
	data = gaussLegendreData,
): number {
	const half = (to - from) / 2;
	const middle = (to + from) / 2;
	let sum = 0;
	for (let index = 0; index < data.nodes.length; index = index + 1) {
		const node = data.nodes[index] ?? 0;
		const weight = data.weights[index] ?? 0;
		sum = sum + weight * f(middle + half * node);
	}
	return half * sum;
}
function lightnessWarpSlope(lightness: number): number {
	const x = lightness - 50;
	return 1 + (0.015 * x * x) / Math.sqrt(20 + x * x);
}
function lightnessWarpIntegral(lightness: number): number {
	return integrate(0, lightness, (value) => {
		return 1 / lightnessWarpSlope(value);
	});
}
const lightnessWarpTotal = lightnessWarpIntegral(100);
function labLightnessOfGray(lightness: number): number {
	const color = createOklch(clamp(lightness, 0, 1), 0, 0);
	return toLab65(color).l;
}
function oklchLightnessOfGray(labLightness: number): number {
	const color: CuloriLab65 = {a: 0, b: 0, l: labLightness, mode: `lab65`};
	return toOklch(color).l;
}
function computeFairLightnessExact(culoriLightness: number): number {
	const lightness = clamp(culoriLightness, 0, 1);
	const key = quantize(lightness);
	const cached = exactLightnessCache.get(key);
	if (cached !== undefined) {
		return cached;
	}
	const result =
		lightnessWarpIntegral(labLightnessOfGray(lightness)) / lightnessWarpTotal;
	if (exactLightnessCache.size > 50000) {
		exactLightnessCache.clear();
	}
	exactLightnessCache.set(key, result);
	return result;
}
function computeCuloriLightnessExact(webLightness: number): number {
	const lightness = clamp(webLightness, 0, 1);
	const key = quantize(lightness);
	const cached = exactCuloriLightnessCache.get(key);
	if (cached !== undefined) {
		return cached;
	}
	const target = lightness * lightnessWarpTotal;
	let low = 0;
	let high = 100;
	for (let iteration = 0; iteration < 60; iteration = iteration + 1) {
		const middle = (low + high) / 2;
		if (lightnessWarpIntegral(middle) < target) {
			low = middle;
		} else {
			high = middle;
		}
	}
	const result = oklchLightnessOfGray((low + high) / 2);
	if (exactCuloriLightnessCache.size > 50000) {
		exactCuloriLightnessCache.clear();
	}
	exactCuloriLightnessCache.set(key, result);
	return result;
}
function rgbChannelsInRange(rgb: CuloriRgb): boolean {
	const epsilon = 1e-7;
	return (
		rgb.r >= -epsilon
		&& rgb.r <= 1 + epsilon
		&& rgb.g >= -epsilon
		&& rgb.g <= 1 + epsilon
		&& rgb.b >= -epsilon
		&& rgb.b <= 1 + epsilon
	);
}
function isCuloriColorInGamut(
	color: CuloriColor,
	gamut: types_.GamutId,
): boolean {
	switch (gamut) {
		case `p3`: {
			return rgbChannelsInRange(toP3(color));
		}
		case `rec2020`: {
			return rgbChannelsInRange(toRec2020(color));
		}
		case `rgb`: {
			return rgbChannelsInRange(toRgb(color));
		}
		default: {
			return false;
		}
	}
}
function gamutsContainingCuloriColor(
	color: CuloriColor,
): readonly types_.GamutId[] {
	const result: types_.GamutId[] = [];
	for (const check of gamutChecks) {
		if (isCuloriColorInGamut(color, check.id)) {
			result.push(check.id);
		}
	}
	return result;
}
function isCuloriColorValid(color: CuloriColor): boolean {
	for (const check of gamutChecks) {
		if (isCuloriColorInGamut(color, check.id)) {
			return true;
		}
	}
	return false;
}
function highestChromaForLightnessAndHue(
	lightness: number,
	hueDegrees: number,
	numberOfIterations: number,
): number {
	let low = 0;
	let high = 1;
	for (
		let iteration = 0;
		iteration < numberOfIterations;
		iteration = iteration + 1
	) {
		const middle = (low + high) / 2;
		const color = createOklch(lightness, middle, hueDegrees);
		if (isCuloriColorValid(color)) {
			low = middle;
		} else {
			high = middle;
		}
	}
	return low;
}
function computeLowestHighestChromaExact(
	lightness: number,
	stepInHue = 0.1,
	numberOfIterations = 15,
): number {
	const key = quantize(lightness);
	const cached = exactMinimaxCache.get(key);
	if (cached !== undefined) {
		return cached;
	}
	let minimum = Infinity;
	for (let hue = 0; hue < 360; hue = hue + stepInHue) {
		const chroma = highestChromaForLightnessAndHue(
			lightness,
			hue,
			numberOfIterations,
		);
		if (chroma < minimum) {
			minimum = chroma;
		}
	}
	const result = Number.isFinite(minimum) ? minimum : 0;
	exactMinimaxCache.set(key, result);
	return result;
}
function buildGamutTable(): GamutTable {
	const maxChroma = new Float32Array(lightnessGridCount * hueGridCount);
	const minimaxChroma = new Float32Array(lightnessGridCount);
	for (
		let lightnessIndex = 0;
		lightnessIndex < lightnessGridCount;
		lightnessIndex = lightnessIndex + 1
	) {
		if (lightnessIndex === 0 || lightnessIndex === lightnessGridCount - 1) {
			for (let hueIndex = 0; hueIndex < hueGridCount; hueIndex = hueIndex + 1) {
				maxChroma[lightnessIndex * hueGridCount + hueIndex] = 0;
			}
			minimaxChroma[lightnessIndex] = 0;
			continue;
		}
		const lightness = lightnessIndex / (lightnessGridCount - 1);
		let minimum = Infinity;
		for (let hueIndex = 0; hueIndex < hueGridCount; hueIndex = hueIndex + 1) {
			const hueDegrees = (hueIndex * 360) / hueGridCount;
			const chroma = highestChromaForLightnessAndHue(lightness, hueDegrees, 12);
			maxChroma[lightnessIndex * hueGridCount + hueIndex] = chroma;
			if (chroma < minimum) {
				minimum = chroma;
			}
		}
		minimaxChroma[lightnessIndex] = Number.isFinite(minimum) ? minimum : 0;
	}
	return {maxChroma: maxChroma, minimaxChroma: minimaxChroma};
}
function getGamutTable(): GamutTable {
	if (gamutTableCache === null) {
		gamutTableCache = buildGamutTable();
	}
	return gamutTableCache;
}
function getTableMinimaxCuloriChroma(lightness: number): number {
	const table = getGamutTable();
	const position = clamp(lightness, 0, 1) * (lightnessGridCount - 1);
	const lower = Math.floor(position);
	const upper = Math.min(lightnessGridCount - 1, lower + 1);
	const fraction = position - lower;
	const lowerValue = table.minimaxChroma[lower] ?? 0;
	const upperValue = table.minimaxChroma[upper] ?? 0;
	return lowerValue + (upperValue - lowerValue) * fraction;
}
function getTableMaxCuloriChroma(
	lightness: number,
	hueDegrees: number,
): number {
	const table = getGamutTable();
	const lightnessPosition = clamp(lightness, 0, 1) * (lightnessGridCount - 1);
	const lowerLightnessIndex = Math.floor(lightnessPosition);
	const upperLightnessIndex = Math.min(
		lightnessGridCount - 1,
		lowerLightnessIndex + 1,
	);
	const lightnessFraction = lightnessPosition - lowerLightnessIndex;
	const huePosition = (wrapDegrees(hueDegrees) / 360) * hueGridCount;
	const lowerHueIndex = Math.floor(huePosition) % hueGridCount;
	const upperHueIndex = (lowerHueIndex + 1) % hueGridCount;
	const hueFraction = huePosition - Math.floor(huePosition);
	const lowerLower =
		table.maxChroma[lowerLightnessIndex * hueGridCount + lowerHueIndex] ?? 0;
	const lowerUpper =
		table.maxChroma[lowerLightnessIndex * hueGridCount + upperHueIndex] ?? 0;
	const upperLower =
		table.maxChroma[upperLightnessIndex * hueGridCount + lowerHueIndex] ?? 0;
	const upperUpper =
		table.maxChroma[upperLightnessIndex * hueGridCount + upperHueIndex] ?? 0;
	const lowerHueValue = lowerLower + (lowerUpper - lowerLower) * hueFraction;
	const upperHueValue = upperLower + (upperUpper - upperLower) * hueFraction;
	return lowerHueValue + (upperHueValue - lowerHueValue) * lightnessFraction;
}
function interpolateSamples(
	samples: readonly MonotonicSample[],
	key: `culoriValue` | `webValue`,
	range: `culoriValue` | `webValue`,
	domainValue: number,
): number {
	const first = samples[0];
	const last = samples[samples.length - 1];
	if (first === undefined || last === undefined) {
		return 0;
	}
	if (domainValue <= first[key]) {
		return first[range];
	}
	if (domainValue >= last[key]) {
		return last[range];
	}
	let leftIndex = 0;
	let rightIndex = samples.length - 1;
	while (rightIndex - leftIndex > 1) {
		const middleIndex = Math.floor((leftIndex + rightIndex) / 2);
		const middleSample = samples[middleIndex];
		if (middleSample !== undefined && middleSample[key] <= domainValue) {
			leftIndex = middleIndex;
		} else {
			rightIndex = middleIndex;
		}
	}
	const left = samples[leftIndex];
	const right = samples[rightIndex];
	if (left === undefined || right === undefined) {
		return 0;
	}
	const difference = right[key] - left[key];
	const fraction =
		difference === 0 ? 0 : (domainValue - left[key]) / difference;
	return left[range] + fraction * (right[range] - left[range]);
}
function createMonotonicMapping(
	samples: readonly MonotonicSample[],
): MonotonicMapping {
	return {
		mapCuloriToWeb: (value: number): number => {
			return interpolateSamples(samples, `culoriValue`, `webValue`, value);
		},
		mapWebToCulori: (value: number): number => {
			return interpolateSamples(samples, `webValue`, `culoriValue`, value);
		},
	};
}
function getLightnessMapping(): MonotonicMapping {
	if (lightnessMappingCache !== null) {
		return lightnessMappingCache;
	}
	const numberOfSamples = 1000;
	const samples: MonotonicSample[] = [{culoriValue: 0, webValue: 0}];
	let accumulatedDistance = 0;
	let previousColor: CuloriOklch = createOklch(0, 0, 0);
	for (let index = 1; index <= numberOfSamples; index = index + 1) {
		const culoriValue = index / numberOfSamples;
		const currentColor = createOklch(culoriValue, 0, 0);
		accumulatedDistance =
			accumulatedDistance + differenceFunction(previousColor, currentColor);
		previousColor = currentColor;
		samples.push({culoriValue: culoriValue, webValue: accumulatedDistance});
	}
	for (let index = 0; index < samples.length; index = index + 1) {
		const sample = samples[index];
		if (sample !== undefined) {
			samples[index] = {
				culoriValue: sample.culoriValue,
				webValue:
					accumulatedDistance > 0 ? sample.webValue / accumulatedDistance : 0,
			};
		}
	}
	lightnessMappingCache = createMonotonicMapping(samples);
	return lightnessMappingCache;
}
const radiansPerDegree = Math.PI / 180;
const hueSpeedDeltaRadians = 0.05 * radiansPerDegree;
const hueMappingStepRadians = 0.5 * radiansPerDegree;
function degreesToRadians(degrees: number): number {
	return degrees * radiansPerDegree;
}
function radiansToDegrees(radians: number): number {
	return radians / radiansPerDegree;
}
function ringSpeed(
	lightness: number,
	chroma: number,
	hueRadians: number,
	deltaRadians: number,
): number {
	const before = createOklch(
		lightness,
		chroma,
		radiansToDegrees(hueRadians - deltaRadians),
	);
	const after = createOklch(
		lightness,
		chroma,
		radiansToDegrees(hueRadians + deltaRadians),
	);
	return differenceFunction(before, after) / (2 * deltaRadians);
}
function hueArcLength(
	lightness: number,
	chroma: number,
	hueRadians: number,
): number {
	return integrate(0, hueRadians, (value) => {
		return ringSpeed(lightness, chroma, value, hueSpeedDeltaRadians);
	});
}
function getHueMapping(): MonotonicMapping {
	if (hueMappingCache !== null) {
		return hueMappingCache;
	}
	const numberOfSteps = Math.round(twoPi / hueMappingStepRadians);
	const samples: MonotonicSample[] = [{culoriValue: 0, webValue: 0}];
	let accumulatedDistance = 0;
	let previousColor: CuloriOklch = createOklch(
		referenceHueRing.lightness,
		referenceHueRing.chroma,
		0,
	);
	for (let index = 1; index <= numberOfSteps; index = index + 1) {
		const hueRadians = index * hueMappingStepRadians;
		const currentColor = createOklch(
			referenceHueRing.lightness,
			referenceHueRing.chroma,
			radiansToDegrees(hueRadians),
		);
		accumulatedDistance =
			accumulatedDistance + differenceFunction(previousColor, currentColor);
		previousColor = currentColor;
		samples.push({culoriValue: hueRadians, webValue: accumulatedDistance});
	}
	const normalizedSamples = samples.map((sample): MonotonicSample => {
		return {
			culoriValue: sample.culoriValue,
			webValue:
				accumulatedDistance > 0 ?
					(sample.webValue / accumulatedDistance) * twoPi
				:	0,
		};
	});
	hueMappingCache = createMonotonicMapping(normalizedSamples);
	return hueMappingCache;
}
function computeFairHueExact(
	oklchHueRadians: number,
	ring: ReferenceRing = referenceHueRing,
): number {
	if (ring === referenceHueRing) {
		const key = quantize(oklchHueRadians);
		const cached = fairHueCache.get(key);
		if (cached !== undefined) {
			return cached;
		}
	}
	const fullRing = hueArcLength(ring.lightness, ring.chroma, twoPi);
	if (fullRing <= 0) {
		return 0;
	}
	const hue = wrapRadians(oklchHueRadians);
	const result = wrapRadians(
		(hueArcLength(ring.lightness, ring.chroma, hue) / fullRing) * twoPi,
	);
	if (ring === referenceHueRing) {
		if (fairHueCache.size > 50000) {
			fairHueCache.clear();
		}
		fairHueCache.set(quantize(oklchHueRadians), result);
	}
	return result;
}
function computeCuloriHueExact(
	fairHueRadians: number,
	ring: ReferenceRing = referenceHueRing,
): number {
	if (ring === referenceHueRing) {
		const key = quantize(fairHueRadians);
		const cached = culoriHueCache.get(key);
		if (cached !== undefined) {
			return cached;
		}
	}
	const fullRing = hueArcLength(ring.lightness, ring.chroma, twoPi);
	if (fullRing <= 0) {
		return 0;
	}
	const target = (wrapRadians(fairHueRadians) / twoPi) * fullRing;
	let low = 0;
	let high = twoPi;
	for (let iteration = 0; iteration < 50; iteration = iteration + 1) {
		const middle = (low + high) / 2;
		if (hueArcLength(ring.lightness, ring.chroma, middle) < target) {
			low = middle;
		} else {
			high = middle;
		}
	}
	const result = radiansToDegrees((low + high) / 2);
	if (ring === referenceHueRing) {
		if (culoriHueCache.size > 50000) {
			culoriHueCache.clear();
		}
		culoriHueCache.set(quantize(fairHueRadians), result);
	}
	return result;
}
function referenceRingOklchColor(fairHueRadians: number): types_.OklchColor {
	return createOklch(
		referenceHueRing.lightness,
		referenceHueRing.chroma,
		computeCuloriHueExact(fairHueRadians),
	);
}
function findReferenceHueRing(
	options: {
		readonly numberOfIterations?: number;
		readonly stepInHue?: number;
	} = {},
): ReferenceRing {
	const stepInHue = options.stepInHue ?? 0.1;
	const numberOfIterations = options.numberOfIterations ?? 15;
	const circumference = (value: number): number => {
		const chroma = computeLowestHighestChromaExact(
			value,
			stepInHue,
			numberOfIterations,
		);
		return hueArcLength(value, chroma, twoPi);
	};
	const ratio = (Math.sqrt(5) - 1) / 2;
	let left = 0;
	let right = 1;
	let innerLeft = right - ratio * (right - left);
	let innerRight = left + ratio * (right - left);
	let valueOfInnerLeft = circumference(innerLeft);
	let valueOfInnerRight = circumference(innerRight);
	for (let iteration = 0; iteration < 30; iteration = iteration + 1) {
		if (valueOfInnerLeft < valueOfInnerRight) {
			left = innerLeft;
			innerLeft = innerRight;
			valueOfInnerLeft = valueOfInnerRight;
			innerRight = left + ratio * (right - left);
			valueOfInnerRight = circumference(innerRight);
		} else {
			right = innerRight;
			innerRight = innerLeft;
			valueOfInnerRight = valueOfInnerLeft;
			innerLeft = right - ratio * (right - left);
			valueOfInnerLeft = circumference(innerLeft);
		}
	}
	const lightness = (left + right) / 2;
	return {
		chroma: computeLowestHighestChromaExact(
			lightness,
			stepInHue,
			numberOfIterations,
		),
		lightness: lightness,
	};
}
function chromaSpeed(
	lightness: number,
	chroma: number,
	hueDegrees: number,
): number {
	const delta = Math.max(chroma * 0.01, 1e-6);
	const before = createOklch(lightness, chroma - delta, hueDegrees);
	const after = createOklch(lightness, chroma + delta, hueDegrees);
	return differenceFunction(before, after) / (2 * delta);
}
// CIEDE2000 isn't additive, so the distance from gray doesn't give even steps
// between neighboring chromas. The arc length does, as for lightness and hue.
function chromaArcLength(
	lightness: number,
	chroma: number,
	hueDegrees: number,
	precise = true,
): number {
	return integrate(
		0,
		chroma,
		(value) => {
			return chromaSpeed(lightness, value, hueDegrees);
		},
		precise ? gaussLegendreData : coarseGaussLegendreData,
	);
}
function minimaxArcLength(culoriLightness: number, precise = true): number {
	const cache = precise ? exactMinimaxArcCache : coarseMinimaxArcCache;
	const key = quantize(culoriLightness);
	const cached = cache.get(key);
	if (cached !== undefined) {
		return cached;
	}
	const minimaxCuloriChroma = getTableMinimaxCuloriChroma(culoriLightness);
	if (minimaxCuloriChroma <= 1e-9) {
		cache.set(key, 0);
		return 0;
	}
	const arcAtHue = (hueRadians: number): number => {
		return chromaArcLength(
			culoriLightness,
			minimaxCuloriChroma,
			radiansToDegrees(hueRadians),
			precise,
		);
	};
	const sampleCount = 12;
	const step = twoPi / sampleCount;
	let bestHue = 0;
	let best = Number.POSITIVE_INFINITY;
	for (let index = 0; index < sampleCount; index = index + 1) {
		const hue = index * step;
		const value = arcAtHue(hue);
		if (value < best) {
			best = value;
			bestHue = hue;
		}
	}
	const ratio = (Math.sqrt(5) - 1) / 2;
	let left = bestHue - step;
	let right = bestHue + step;
	let innerLeft = right - ratio * (right - left);
	let innerRight = left + ratio * (right - left);
	let valueOfInnerLeft = arcAtHue(innerLeft);
	let valueOfInnerRight = arcAtHue(innerRight);
	for (let iteration = 0; iteration < 14; iteration = iteration + 1) {
		if (valueOfInnerLeft < valueOfInnerRight) {
			right = innerRight;
			innerRight = innerLeft;
			valueOfInnerRight = valueOfInnerLeft;
			innerLeft = right - ratio * (right - left);
			valueOfInnerLeft = arcAtHue(innerLeft);
		} else {
			left = innerLeft;
			innerLeft = innerRight;
			valueOfInnerLeft = valueOfInnerRight;
			innerRight = left + ratio * (right - left);
			valueOfInnerRight = arcAtHue(innerRight);
		}
	}
	const result = Math.min(
		best,
		valueOfInnerLeft,
		valueOfInnerRight,
		arcAtHue((left + right) / 2),
	);
	if (cache.size > 50000) {
		cache.clear();
	}
	cache.set(key, result);
	return result;
}
function computeFairChromaFromCulori(
	culoriLightness: number,
	culoriChroma: number,
	culoriHueDegrees: number,
	precise = true,
): number {
	const total = minimaxArcLength(culoriLightness, precise);
	if (total <= 0) {
		return 0;
	}
	return (
		chromaArcLength(culoriLightness, culoriChroma, culoriHueDegrees, precise)
		/ total
	);
}
function findCuloriChromaForFairChroma(
	culoriLightness: number,
	culoriHueDegrees: number,
	fairChroma: number,
	minimaxCuloriChroma: number,
	maximalCuloriChroma: number,
	precise = true,
): number {
	if (fairChroma <= 0 || maximalCuloriChroma <= 0) {
		return 0;
	}
	const total = minimaxArcLength(culoriLightness, precise);
	if (total <= 0) {
		return 0;
	}
	const speed = (value: number): number => {
		return chromaSpeed(culoriLightness, value, culoriHueDegrees);
	};
	// Newton's method, starting as if the chroma were proportional
	let chroma = Math.min(fairChroma * minimaxCuloriChroma, maximalCuloriChroma);
	let remaining =
		fairChroma * total
		- chromaArcLength(culoriLightness, chroma, culoriHueDegrees, precise);
	for (let iteration = 0; iteration < 8; iteration = iteration + 1) {
		const next = clamp(
			chroma + remaining / speed(chroma),
			0,
			maximalCuloriChroma,
		);
		if (Math.abs(next - chroma) < 1e-7) {
			return next;
		}
		remaining =
			remaining - integrate(chroma, next, speed, coarseGaussLegendreData);
		chroma = next;
	}
	return chroma;
}
function getMaxWebChromaForTableCoordinates(
	culoriLightness: number,
	culoriHueDegrees: number,
	minimaxCuloriChroma: number,
	maximalCuloriChroma: number,
	precise = true,
): number {
	if (minimaxCuloriChroma <= 1e-6 || maximalCuloriChroma <= 1e-9) {
		return 1;
	}
	return Math.max(
		1,
		computeFairChromaFromCulori(
			culoriLightness,
			maximalCuloriChroma,
			culoriHueDegrees,
			precise,
		),
	);
}
function getTableMaxWebChroma(
	lightness: number,
	hueRadians: number,
	precise = true,
): number {
	if (lightness <= 1e-7 || lightness >= 1 - 1e-7) {
		return 1;
	}
	const culoriLightness =
		precise ?
			computeCuloriLightnessExact(lightness)
		:	getLightnessMapping().mapWebToCulori(clamp(lightness, 0, 1));
	const culoriHueDegrees =
		precise ?
			computeCuloriHueExact(hueRadians)
		:	wrapDegrees(
				radiansToDegrees(
					getHueMapping().mapWebToCulori(wrapRadians(hueRadians)),
				),
			);
	const minimax = getTableMinimaxCuloriChroma(culoriLightness);
	const maximal = getTableMaxCuloriChroma(culoriLightness, culoriHueDegrees);
	return getMaxWebChromaForTableCoordinates(
		culoriLightness,
		culoriHueDegrees,
		minimax,
		maximal,
		precise,
	);
}
function convertFairLCHToOklchWithTables(
	color: types_.FairLCHColor,
	precise: boolean,
): null | types_.OklchColor {
	const lightness = clamp(color.lightness, 0, 1);
	if (lightness <= 1e-7 || lightness >= 1 - 1e-7) {
		return createOklch(lightness <= 0.5 ? 0 : 1, 0, 0);
	}
	const hueRadians = wrapRadians(color.hue);
	const culoriLightness =
		precise ?
			computeCuloriLightnessExact(lightness)
		:	getLightnessMapping().mapWebToCulori(lightness);
	const culoriHueDegrees =
		precise ?
			computeCuloriHueExact(hueRadians)
		:	wrapDegrees(
				radiansToDegrees(
					getHueMapping().mapWebToCulori(wrapRadians(hueRadians)),
				),
			);
	const minimax = getTableMinimaxCuloriChroma(culoriLightness);
	const maximal = getTableMaxCuloriChroma(culoriLightness, culoriHueDegrees);
	if (color.chroma < 0) {
		return null;
	}
	const maxWeb = getMaxWebChromaForTableCoordinates(
		culoriLightness,
		culoriHueDegrees,
		minimax,
		maximal,
		precise,
	);
	if (color.chroma > maxWeb + 1e-5) {
		return null;
	}
	if (color.chroma === 0 || maximal <= 1e-9) {
		return createOklch(culoriLightness, 0, culoriHueDegrees);
	}
	const culoriChroma = findCuloriChromaForFairChroma(
		culoriLightness,
		culoriHueDegrees,
		color.chroma,
		minimax,
		maximal,
		precise,
	);
	return createOklch(culoriLightness, culoriChroma, culoriHueDegrees);
}
function createFairLCHColor(
	lightness: number,
	chroma: number,
	hue: number,
): types_.FairLCHColor {
	return {chroma: chroma, hue: hue, lightness: lightness};
}
function convertCuloriColorToFairLCH(
	color: types_.OklchColor,
): types_.FairLCHColor {
	const lightness = computeFairLightnessExact(color.l);
	const hue = computeFairHueExact(degreesToRadians(color.h));
	const chroma = computeFairChromaFromCulori(color.l, color.c, color.h);
	return createFairLCHColor(lightness, chroma, hue);
}
function tryConvertFairLCHToCuloriColor(
	color: types_.FairLCHColor,
): null | types_.OklchColor {
	const lightness = clamp(color.lightness, 0, 1);
	const hueRadians = wrapRadians(color.hue);
	const culoriLightness = computeCuloriLightnessExact(lightness);
	const culoriHueDegrees = computeCuloriHueExact(hueRadians);
	const minimax = computeLowestHighestChromaExact(culoriLightness);
	const maximal = highestChromaForLightnessAndHue(
		culoriLightness,
		culoriHueDegrees,
		15,
	);
	const maxWeb = getMaxWebChromaForTableCoordinates(
		culoriLightness,
		culoriHueDegrees,
		minimax,
		maximal,
	);
	if (color.chroma < 0 || color.chroma > maxWeb + 1e-4) {
		return null;
	}
	if (color.chroma === 0 || maximal <= 1e-9) {
		return createOklch(culoriLightness, 0, culoriHueDegrees);
	}
	const culoriChroma = findCuloriChromaForFairChroma(
		culoriLightness,
		culoriHueDegrees,
		color.chroma,
		minimax,
		maximal,
	);
	return createOklch(culoriLightness, culoriChroma, culoriHueDegrees);
}
function convertCuloriColorToFairLCHWithTables(
	color: types_.OklchColor,
	precise: boolean,
): types_.FairLCHColor {
	const lightness =
		precise ?
			computeFairLightnessExact(color.l)
		:	getLightnessMapping().mapCuloriToWeb(color.l);
	const hue =
		precise ?
			computeFairHueExact(degreesToRadians(color.h))
		:	getHueMapping().mapCuloriToWeb(wrapRadians(degreesToRadians(color.h)));
	const chroma = computeFairChromaFromCulori(
		color.l,
		color.c,
		color.h,
		precise,
	);
	return createFairLCHColor(lightness, chroma, hue);
}
function fairLCHToRgbWithTables(
	color: types_.FairLCHColor,
	precise: boolean,
): null | types_.RgbColor {
	const oklch = convertFairLCHToOklchWithTables(color, precise);
	if (oklch === null) {
		return null;
	}
	const rgb = toRgb(oklch);
	return createSrgbRgb(rgb.r, rgb.g, rgb.b);
}
function convertFairLCHToCuloriColor(
	color: types_.FairLCHColor,
): types_.OklchColor {
	const converted = tryConvertFairLCHToCuloriColor(color);
	if (converted !== null) {
		return converted;
	}
	const lightness = clamp(color.lightness, 0, 1);
	const hueRadians = wrapRadians(color.hue);
	const culoriLightness = computeCuloriLightnessExact(lightness);
	const culoriHueDegrees = computeCuloriHueExact(hueRadians);
	const maximal = highestChromaForLightnessAndHue(
		culoriLightness,
		culoriHueDegrees,
		15,
	);
	return createOklch(culoriLightness, maximal, culoriHueDegrees);
}
function oklchToRgb(color: types_.OklchColor): types_.RgbColor {
	const rgb = toRgb(color);
	return createSrgbRgb(rgb.r, rgb.g, rgb.b);
}
function fairLCHToRgb(color: types_.FairLCHColor): types_.RgbColor {
	return oklchToRgb(convertFairLCHToCuloriColor(color));
}
function rgbToCss(color: types_.RgbColor): string {
	const red = Math.round(clamp(color.r, 0, 1) * 255);
	const green = Math.round(clamp(color.g, 0, 1) * 255);
	const blue = Math.round(clamp(color.b, 0, 1) * 255);
	return `rgb(${red.toString(10)} ${green.toString(10)} ${blue.toString(10)})`;
}
function rgbaToCss(color: types_.RgbColor, alpha: number): string {
	const red = Math.round(clamp(color.r, 0, 1) * 255);
	const green = Math.round(clamp(color.g, 0, 1) * 255);
	const blue = Math.round(clamp(color.b, 0, 1) * 255);
	return `rgb(${red.toString(10)} ${green.toString(10)} ${blue.toString(10)} / ${alpha.toString(10)})`;
}
function fairLCHToCss(color: types_.FairLCHColor): string {
	return rgbToCss(fairLCHToRgb(color));
}
function rgbToOklch(color: types_.RgbColor): types_.OklchColor {
	const converted = toOklch({b: color.b, g: color.g, mode: `rgb`, r: color.r});
	const hue = Number.isFinite(converted.h) ? converted.h : 0;
	return createOklch(clamp(converted.l, 0, 1), converted.c, hue);
}
function rgbToHex(color: types_.RgbColor): string {
	const channel = (value: number): string => {
		return Math.round(clamp(value, 0, 1) * 255)
			.toString(16)
			.padStart(2, `0`)
			.toUpperCase();
	};
	return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}
function oklchToCss(color: types_.OklchColor): string {
	const lightness = (clamp(color.l, 0, 1) * 100).toFixed(2);
	const chroma = color.c.toFixed(4);
	const hue = wrapDegrees(color.h).toFixed(2);
	return `oklch(${lightness}% ${chroma} ${hue}deg)`;
}
function oklchToRgbHex(color: types_.OklchColor): string {
	return rgbToHex(oklchToRgb(color));
}
function ciede2000Distance(
	left: types_.OklchColor,
	right: types_.OklchColor,
): number {
	return differenceFunction(left, right);
}
function hslToOklch(
	lightness: number,
	saturation: number,
	hueDegrees: number,
): types_.OklchColor {
	const converted = toOklch({
		h: hueDegrees,
		l: lightness,
		mode: `hsl`,
		s: saturation,
	});
	return createOklch(converted.l, converted.c, converted.h);
}
function interpolateFairLCHColors(
	from: types_.FairLCHColor,
	to: types_.FairLCHColor,
	steps: number,
): readonly types_.FairLCHColor[] {
	const safeSteps = Math.max(0, Math.floor(steps));
	const hueDelta = (((to.hue - from.hue) % twoPi) + twoPi) % twoPi;
	const shortestHueDelta = hueDelta > Math.PI ? hueDelta - twoPi : hueDelta;
	const result: types_.FairLCHColor[] = [];
	for (let index = 0; index <= safeSteps; index = index + 1) {
		const t = safeSteps === 0 ? 0 : index / safeSteps;
		result.push(
			createFairLCHColor(
				from.lightness + (to.lightness - from.lightness) * t,
				from.chroma + (to.chroma - from.chroma) * t,
				wrapRadians(from.hue + shortestHueDelta * t),
			),
		);
	}
	return result;
}
export {
	chromaArcLength,
	ciede2000Distance,
	computeCuloriLightnessExact as computeCuloriLightness,
	computeFairChromaFromCulori,
	computeFairLightnessExact as computeFairLightness,
	convertCuloriColorToFairLCH,
	convertCuloriColorToFairLCHWithTables,
	convertFairLCHToCuloriColor,
	convertFairLCHToOklchWithTables,
	createFairLCHColor,
	createOklch,
	fairLCHToCss,
	fairLCHToRgb,
	fairLCHToRgbWithTables,
	findCuloriChromaForFairChroma,
	findReferenceHueRing,
	gamutsContainingCuloriColor,
	getLightnessMapping,
	getMaxWebChromaForTableCoordinates,
	getTableMaxCuloriChroma,
	getTableMaxWebChroma,
	getTableMinimaxCuloriChroma,
	hslToOklch,
	hueArcLength,
	interpolateFairLCHColors,
	isCuloriColorInGamut,
	isCuloriColorValid,
	minimaxArcLength,
	oklchToCss,
	oklchToRgb,
	oklchToRgbHex,
	referenceHueRing,
	referenceRingOklchColor,
	rgbaToCss,
	rgbToCss,
	rgbToHex,
	rgbToOklch,
	tryConvertFairLCHToCuloriColor,
	wrapDegrees,
	wrapRadians,
};
