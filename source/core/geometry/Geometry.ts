import {models_} from "../models/module.ts";
import type {types_} from "../types/module.ts";
const height = 1.8;
const geometryCache = new Map<string, readonly types_.Quad[]>();
const geometryCacheLimit = 12;
function clamp(value: number, minimum: number, maximum: number): number {
	return Math.min(maximum, Math.max(minimum, value));
}
function getGeometrySteps(resolution: number): {
	readonly angularSteps: number;
	readonly radialSteps: number;
	readonly verticalSteps: number;
} {
	const safeResolution = clamp(Math.round(resolution), 4, 128);
	const angularSteps = Math.max(4, safeResolution);
	const radialSteps = Math.max(2, Math.round(safeResolution / 4));
	const verticalSteps = Math.max(2, Math.round(safeResolution / 4));
	return {
		angularSteps: angularSteps,
		radialSteps: radialSteps,
		verticalSteps: verticalSteps,
	};
}
function sampleColorTuple(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | readonly [number, number, number] {
	const rgb = models_.sampleColorRgb(mode, lightness, hueRadians, chroma);
	if (rgb === null) {
		return null;
	}
	return [rgb.r, rgb.g, rgb.b];
}
function getSurfaceRadius(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
): number {
	return Math.max(1, models_.getModelMaxWebChroma(mode, lightness, hueRadians));
}
function pushQuad(
	quads: types_.Quad[],
	corners: readonly [
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
	],
	color: readonly [number, number, number],
	alpha: number,
): void {
	quads.push({alpha: alpha, color: color, corners: corners});
}
function buildConstantChromaSurface(
	mode: types_.ColorModelId,
	chroma: number,
	angularSteps: number,
	verticalSteps: number,
	alpha: number,
): types_.Quad[] {
	const quads: types_.Quad[] = [];
	if (chroma < 0) {
		return quads;
	}
	for (
		let angularIndex = 0;
		angularIndex < angularSteps;
		angularIndex = angularIndex + 1
	) {
		const hue0 = (angularIndex / angularSteps) * 2 * Math.PI;
		const hue1 = ((angularIndex + 1) / angularSteps) * 2 * Math.PI;
		const hueMid = (hue0 + hue1) / 2;
		for (
			let verticalIndex = 0;
			verticalIndex < verticalSteps;
			verticalIndex = verticalIndex + 1
		) {
			const lightness0 = verticalIndex / verticalSteps;
			const lightness1 = (verticalIndex + 1) / verticalSteps;
			const lightnessMid = (lightness0 + lightness1) / 2;
			const color = sampleColorTuple(mode, lightnessMid, hueMid, chroma);
			if (color === null) {
				continue;
			}
			const y0 = (lightness0 - 0.5) * height;
			const y1 = (lightness1 - 0.5) * height;
			const radius = chroma;
			pushQuad(
				quads,
				[
					radius * Math.cos(hue0),
					y0,
					radius * Math.sin(hue0),
					radius * Math.cos(hue1),
					y0,
					radius * Math.sin(hue1),
					radius * Math.cos(hue1),
					y1,
					radius * Math.sin(hue1),
					radius * Math.cos(hue0),
					y1,
					radius * Math.sin(hue0),
				],
				color,
				alpha,
			);
		}
	}
	return quads;
}
function buildBumpySurface(
	mode: types_.ColorModelId,
	angularSteps: number,
	verticalSteps: number,
	alpha: number,
): types_.Quad[] {
	const quads: types_.Quad[] = [];
	for (
		let angularIndex = 0;
		angularIndex < angularSteps;
		angularIndex = angularIndex + 1
	) {
		const hue0 = (angularIndex / angularSteps) * 2 * Math.PI;
		const hue1 = ((angularIndex + 1) / angularSteps) * 2 * Math.PI;
		const hueMid = (hue0 + hue1) / 2;
		for (
			let verticalIndex = 0;
			verticalIndex < verticalSteps;
			verticalIndex = verticalIndex + 1
		) {
			const lightness0 = verticalIndex / verticalSteps;
			const lightness1 = (verticalIndex + 1) / verticalSteps;
			const lightnessMid = (lightness0 + lightness1) / 2;
			const maximum = models_.getModelMaxWebChroma(mode, lightnessMid, hueMid);
			const color = sampleColorTuple(mode, lightnessMid, hueMid, maximum);
			if (color === null) {
				continue;
			}
			const radius00 = getSurfaceRadius(mode, lightness0, hue0);
			const radius10 = getSurfaceRadius(mode, lightness1, hue0);
			const radius11 = getSurfaceRadius(mode, lightness1, hue1);
			const radius01 = getSurfaceRadius(mode, lightness0, hue1);
			const y0 = (lightness0 - 0.5) * height;
			const y1 = (lightness1 - 0.5) * height;
			pushQuad(
				quads,
				[
					radius00 * Math.cos(hue0),
					y0,
					radius00 * Math.sin(hue0),
					radius01 * Math.cos(hue1),
					y0,
					radius01 * Math.sin(hue1),
					radius11 * Math.cos(hue1),
					y1,
					radius11 * Math.sin(hue1),
					radius10 * Math.cos(hue0),
					y1,
					radius10 * Math.sin(hue0),
				],
				color,
				alpha,
			);
		}
	}
	return quads;
}
function buildLightnessDisk(
	mode: types_.ColorModelId,
	lightness: number,
	angularSteps: number,
	radialSteps: number,
	bumps: boolean,
): types_.Quad[] {
	const quads: types_.Quad[] = [];
	const y = (lightness - 0.5) * height;
	for (
		let angularIndex = 0;
		angularIndex < angularSteps;
		angularIndex = angularIndex + 1
	) {
		const hue0 = (angularIndex / angularSteps) * 2 * Math.PI;
		const hue1 = ((angularIndex + 1) / angularSteps) * 2 * Math.PI;
		const hueMid = (hue0 + hue1) / 2;
		const maxMid =
			bumps ?
				Math.max(1, models_.getModelMaxWebChroma(mode, lightness, hueMid))
			:	1;
		const outer0 = bumps ? getSurfaceRadius(mode, lightness, hue0) : 1;
		const outer1 = bumps ? getSurfaceRadius(mode, lightness, hue1) : 1;
		for (
			let radialIndex = 0;
			radialIndex < radialSteps;
			radialIndex = radialIndex + 1
		) {
			const fraction0 = radialIndex / radialSteps;
			const fraction1 = (radialIndex + 1) / radialSteps;
			const fractionMid = (fraction0 + fraction1) / 2;
			const color = sampleColorTuple(
				mode,
				lightness,
				hueMid,
				fractionMid * maxMid,
			);
			if (color === null) {
				continue;
			}
			pushQuad(
				quads,
				[
					outer0 * fraction0 * Math.cos(hue0),
					y,
					outer0 * fraction0 * Math.sin(hue0),
					outer0 * fraction1 * Math.cos(hue0),
					y,
					outer0 * fraction1 * Math.sin(hue0),
					outer1 * fraction1 * Math.cos(hue1),
					y,
					outer1 * fraction1 * Math.sin(hue1),
					outer1 * fraction0 * Math.cos(hue1),
					y,
					outer1 * fraction0 * Math.sin(hue1),
				],
				color,
				1,
			);
		}
	}
	return quads;
}
function buildHuePlane(
	mode: types_.ColorModelId,
	hueRadians: number,
	chromaSteps: number,
	lightnessSteps: number,
	bumps: boolean,
): types_.Quad[] {
	const quads: types_.Quad[] = [];
	const cosine = Math.cos(hueRadians);
	const sine = Math.sin(hueRadians);
	for (
		let chromaIndex = 0;
		chromaIndex < chromaSteps;
		chromaIndex = chromaIndex + 1
	) {
		const fraction0 = chromaIndex / chromaSteps;
		const fraction1 = (chromaIndex + 1) / chromaSteps;
		const fractionMid = (fraction0 + fraction1) / 2;
		for (
			let lightnessIndex = 0;
			lightnessIndex < lightnessSteps;
			lightnessIndex = lightnessIndex + 1
		) {
			const lightness0 = lightnessIndex / lightnessSteps;
			const lightness1 = (lightnessIndex + 1) / lightnessSteps;
			const lightnessMid = (lightness0 + lightness1) / 2;
			const maxMid =
				bumps ?
					Math.max(
						1,
						models_.getModelMaxWebChroma(mode, lightnessMid, hueRadians),
					)
				:	1;
			const outer0 = bumps ? getSurfaceRadius(mode, lightness0, hueRadians) : 1;
			const outer1 = bumps ? getSurfaceRadius(mode, lightness1, hueRadians) : 1;
			const color = sampleColorTuple(
				mode,
				lightnessMid,
				hueRadians,
				fractionMid * maxMid,
			);
			if (color === null) {
				continue;
			}
			const y0 = (lightness0 - 0.5) * height;
			const y1 = (lightness1 - 0.5) * height;
			pushQuad(
				quads,
				[
					outer0 * fraction0 * cosine,
					y0,
					outer0 * fraction0 * sine,
					outer0 * fraction1 * cosine,
					y0,
					outer0 * fraction1 * sine,
					outer1 * fraction1 * cosine,
					y1,
					outer1 * fraction1 * sine,
					outer1 * fraction0 * cosine,
					y1,
					outer1 * fraction0 * sine,
				],
				color,
				1,
			);
		}
	}
	return quads;
}
function buildBaseQuads(
	slice: types_.CylinderSlice,
	config: types_.CylinderGeometryConfig,
	steps: {
		readonly angularSteps: number;
		readonly radialSteps: number;
		readonly verticalSteps: number;
	},
): types_.Quad[] {
	switch (slice) {
		case `chroma`: {
			return buildConstantChromaSurface(
				config.mode,
				Math.max(0, config.value),
				steps.angularSteps,
				steps.verticalSteps,
				1,
			);
		}
		case `hue`: {
			return buildHuePlane(
				config.mode,
				(config.value * Math.PI) / 180,
				steps.radialSteps,
				steps.verticalSteps,
				config.bumps,
			);
		}
		case `lightness`: {
			return buildLightnessDisk(
				config.mode,
				clamp(config.value, 0, 1),
				steps.angularSteps,
				steps.radialSteps,
				config.bumps,
			);
		}
		case `none`: {
			let quads =
				config.bumps ?
					buildBumpySurface(
						config.mode,
						steps.angularSteps,
						steps.verticalSteps,
						1,
					)
				:	buildConstantChromaSurface(
						config.mode,
						1,
						steps.angularSteps,
						steps.verticalSteps,
						1,
					);
			quads = quads.concat(
				buildLightnessDisk(
					config.mode,
					0,
					steps.angularSteps,
					steps.radialSteps,
					false,
				),
			);
			return quads.concat(
				buildLightnessDisk(
					config.mode,
					1,
					steps.angularSteps,
					steps.radialSteps,
					false,
				),
			);
		}
		default: {
			return [];
		}
	}
}
function buildCylinderGeometryGeometry(
	config: types_.CylinderGeometryConfig,
): readonly types_.Quad[] {
	const steps = getGeometrySteps(config.resolution);
	let quads = buildBaseQuads(config.slice, config, steps);
	if (config.shell && config.slice !== `none`) {
		const isOuterShellAlready =
			config.slice === `chroma` && config.value === 1 && !config.bumps;
		if (!isOuterShellAlready) {
			const shellQuads =
				config.bumps ?
					buildBumpySurface(
						config.mode,
						steps.angularSteps,
						steps.verticalSteps,
						0.16,
					)
				:	buildConstantChromaSurface(
						config.mode,
						1,
						steps.angularSteps,
						steps.verticalSteps,
						0.16,
					);
			quads = quads.concat(shellQuads);
		}
	}
	return quads;
}
function getCylinderGeometry(
	config: types_.CylinderGeometryConfig,
): readonly types_.Quad[] {
	const cacheKey = [
		config.mode,
		config.slice,
		config.value.toFixed(4),
		Math.round(config.resolution).toString(10),
		config.shell ? `1` : `0`,
		config.bumps ? `1` : `0`,
	].join(`|`);
	const cached = geometryCache.get(cacheKey);
	if (cached !== undefined) {
		return cached;
	}
	const geometry = buildCylinderGeometryGeometry(config);
	if (geometryCache.size >= geometryCacheLimit) {
		const firstKey = geometryCache.keys().next().value;
		if (firstKey !== undefined) {
			geometryCache.delete(firstKey);
		}
	}
	geometryCache.set(cacheKey, geometry);
	return geometry;
}
export {height as cylinderHeight, getCylinderGeometry, getGeometrySteps};
