import {source_} from "../source/module.ts";
import {describe, expect, it} from "vitest";
const core = source_.core_;
type CylinderGeometryConfig = Parameters<
	typeof core.geometry_.getCylinderGeometry
>[0];
type CameraState = Parameters<typeof core.rendering_.getSvgPolygons>[1];
describe(`FairLCH core`, (): void => {
	it(`matches the POC exact conversion values`, (): void => {
		const converted = core.fairlch_.convertCuloriColorToFairLCH(
			core.fairlch_.createOklch(0.5, 0.1, 50),
		);
		expect(converted.lightness).toBeCloseTo(0.3979037813288782, 10);
		expect(converted.hue).toBeCloseTo(1.016889306896318, 10);
	});
	it(`supports chroma above 1 up to the gamut boundary`, (): void => {
		const maximum = core.models_.getModelMaxWebChroma(
			`fairlch`,
			0.6,
			(120 * Math.PI) / 180,
		);
		expect(maximum).toBeGreaterThan(1);
		const inside = core.models_.sampleColorRgb(
			`fairlch`,
			0.6,
			(120 * Math.PI) / 180,
			Math.min(1.1, maximum * 0.95),
		);
		expect(inside).not.toBeNull();
		expect(
			core.models_.sampleColorRgb(
				`fairlch`,
				0.6,
				(120 * Math.PI) / 180,
				maximum * 1.1 + 0.01,
			),
		).toBeNull();
		const converted = core.fairlch_.convertCuloriColorToFairLCH(
			core.fairlch_.createOklch(0.6, 0.2, 120),
		);
		expect(converted.chroma).toBeGreaterThan(1);
	});
	it(`round-trips FairLCH through OKLCH`, (): void => {
		const original = core.fairlch_.createFairLCHColor(
			0.55,
			0.7,
			(75 * Math.PI) / 180,
		);
		const oklch = core.fairlch_.tryConvertFairLCHToCuloriColor(original);
		expect(oklch).not.toBeNull();
		if (oklch === null) {
			return;
		}
		const roundTripped = core.fairlch_.convertCuloriColorToFairLCH(oklch);
		expect(roundTripped.lightness).toBeCloseTo(original.lightness, 3);
		expect(roundTripped.chroma).toBeCloseTo(original.chroma, 2);
		expect(roundTripped.hue).toBeCloseTo(original.hue, 3);
	});
	it(`keeps model chroma bounds at least 1 and flat at lightness poles`, (): void => {
		expect(core.models_.getModelMaxWebChroma(`fairlch`, 0, 0)).toBe(1);
		expect(core.models_.getModelMaxWebChroma(`fairlch`, 1, 0)).toBe(1);
		expect(core.models_.getModelMaxWebChroma(`hsl`, 0.5, 0)).toBe(1);
		expect(
			core.models_.getModelMaxWebChroma(`fairlch`, 0.5, 0),
		).toBeGreaterThanOrEqual(1);
	});
	it(`measures chroma as the CIEDE2000 arc length from gray`, (): void => {
		const converted = core.fairlch_.convertCuloriColorToFairLCH(
			core.fairlch_.createOklch(0.5, 0.1, 50),
		);
		expect(converted.chroma).toBeCloseTo(1.2014, 4);
	});
	it(`makes equal chroma steps equally different`, (): void => {
		for (const precise of [true, false]) {
			for (const lightness of [0.1, 0.3, 0.5, 0.7, 0.9]) {
				for (const hueDegrees of [0, 60, 120, 180, 240, 300]) {
					const colors = [0, 0.25, 0.5, 0.75, 1].map((chroma) => {
						const color = core.fairlch_.convertFairLCHToOklchWithTables(
							core.fairlch_.createFairLCHColor(
								lightness,
								chroma,
								(hueDegrees * Math.PI) / 180,
							),
							precise,
						);
						if (color === null) {
							throw new Error(`Chroma ${chroma.toString(10)} is out of gamut`);
						}
						return color;
					});
					const distances = colors.slice(1).map((color, index) => {
						return core.fairlch_.ciede2000Distance(
							colors[index] ?? color,
							color,
						);
					});
					expect(Math.max(...distances) / Math.min(...distances)).toBeLessThan(
						1.05,
					);
				}
			}
		}
	});
	it(`keeps horizontal chroma steps uniform across hues`, (): void => {
		for (const lightness of [0.25, 0.5, 0.75]) {
			const firstSteps: number[] = [];
			for (const hueDegrees of [0, 60, 120, 180, 240, 300]) {
				const colors = [0, 0.25, 0.5, 0.75, 1].map((chroma) => {
					const color = core.fairlch_.convertFairLCHToOklchWithTables(
						core.fairlch_.createFairLCHColor(
							lightness,
							chroma,
							(hueDegrees * Math.PI) / 180,
						),
						true,
					);
					if (color === null) {
						throw new Error(`Chroma ${chroma.toString(10)} is out of gamut`);
					}
					return color;
				});
				const steps = colors.slice(1).map((color, index) => {
					return core.fairlch_.ciede2000Distance(colors[index] ?? color, color);
				});
				expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.03);
				firstSteps.push(steps[0] ?? 0);
			}
			expect(Math.max(...firstSteps) / Math.min(...firstSteps)).toBeLessThan(
				1.03,
			);
		}
	});
	it(`interpolates along the shortest hue arc`, (): void => {
		const result = core.fairlch_.interpolateFairLCHColors(
			core.fairlch_.createFairLCHColor(0.2, 0.3, 0.1),
			core.fairlch_.createFairLCHColor(0.8, 0.9, 0.2),
			4,
		);
		expect(result).toHaveLength(5);
		expect(result[0]?.lightness).toBeCloseTo(0.2, 6);
		expect(result[4]?.lightness).toBeCloseTo(0.8, 6);
	});
});
describe(`FairLCH geometry and renderers`, (): void => {
	const baseConfig: CylinderGeometryConfig = {
		bumps: false,
		mode: `fairlch`,
		resolution: 16,
		shell: false,
		slice: `none`,
		value: 0,
	};
	it(`builds cylinder geometry without bumps at radius 1`, (): void => {
		const quads = core.geometry_.getCylinderGeometry(baseConfig);
		expect(quads.length).toBeGreaterThan(0);
		let maximumRadius = 0;
		for (const quad of quads) {
			for (let corner = 0; corner < 4; corner = corner + 1) {
				const x = quad.corners[corner * 3] ?? 0;
				const z = quad.corners[corner * 3 + 2] ?? 0;
				maximumRadius = Math.max(maximumRadius, Math.hypot(x, z));
			}
		}
		expect(maximumRadius).toBeCloseTo(1, 5);
	});
	it(`adds hills for chroma above 1 without exploding near poles`, (): void => {
		const quads = core.geometry_.getCylinderGeometry({
			...baseConfig,
			bumps: true,
		});
		let maximumRadius = 0;
		for (const quad of quads) {
			for (let corner = 0; corner < 4; corner = corner + 1) {
				const x = quad.corners[corner * 3] ?? 0;
				const z = quad.corners[corner * 3 + 2] ?? 0;
				maximumRadius = Math.max(maximumRadius, Math.hypot(x, z));
			}
		}
		expect(maximumRadius).toBeGreaterThan(1.05);
		expect(maximumRadius).toBeLessThan(2.5);
	});
	it(`supports slices and shells`, (): void => {
		const chroma = core.geometry_.getCylinderGeometry({
			...baseConfig,
			shell: true,
			slice: `chroma`,
			value: 0.6,
		});
		expect(chroma.length).toBeGreaterThan(0);
		const lightness = core.geometry_.getCylinderGeometry({
			...baseConfig,
			slice: `lightness`,
			value: 0.5,
		});
		expect(lightness.length).toBeGreaterThan(0);
		const hue = core.geometry_.getCylinderGeometry({
			...baseConfig,
			slice: `hue`,
			value: 120,
		});
		expect(hue.length).toBeGreaterThan(0);
	});
	it(`projects clean SVG and CSS polygons`, (): void => {
		const quads = core.geometry_.getCylinderGeometry(baseConfig);
		const camera: CameraState = {pitch: 0.45, yaw: 0.8, zoom: 0.71};
		const svg = core.rendering_.getSvgPolygons(quads, camera, 800, 500);
		expect(svg.length).toBe(quads.length);
		for (const polygon of svg) {
			expect(polygon.points).not.toContain(`NaN`);
			expect(polygon.points).not.toContain(`Infinity`);
		}
		const css = core.rendering_.getCssQuads(quads, camera, 800, 500);
		expect(css.length).toBeGreaterThan(0);
		for (const quad of css) {
			expect(quad.clipPath).toContain(`polygon(`);
			expect(quad.transform).toContain(`translate(`);
		}
	});
});
describe(`Standalone generator`, (): void => {
	it(`infers chroma limits and parses generator parameters`, (): void => {
		expect(core.standalone_.inferredChromaLimits).toEqual({
			fairChromaMax: 5,
			oklchChromaMax: 0.45,
		});
		const state = core.params_.parseGeneratePageState(
			new URLSearchParams(`lang=ts&fh=999&fl=1&fc=0&oh=1&ol=500&oc=0`),
		);
		expect(state.language).toBe(`ts`);
		expect(state.fairHueSamples).toBe(128);
		expect(state.fairLightnessSamples).toBe(4);
		expect(state.fairChromaSamples).toBe(4);
		expect(state.oklchHueSamples).toBe(8);
		expect(state.oklchLightnessSamples).toBe(192);
		expect(state.oklchChromaSamples).toBe(4);
		const defaults = core.params_.parseGeneratePageState(new URLSearchParams());
		const automatic = core.standalone_.determineGenerateSampleCounts();
		expect(defaults.fairChromaSamples).toBe(automatic.fairChromaSamples);
		expect(defaults.fairHueSamples).toBe(automatic.fairHueSamples);
		expect(defaults.fairLightnessSamples).toBe(automatic.fairLightnessSamples);
		expect(defaults.oklchChromaSamples).toBe(automatic.oklchChromaSamples);
		expect(defaults.oklchHueSamples).toBe(automatic.oklchHueSamples);
		expect(defaults.oklchLightnessSamples).toBe(
			automatic.oklchLightnessSamples,
		);
	});
	it(`generates working JavaScript and TypeScript sources`, async (): Promise<void> => {
		const options = {
			fairChromaSamples: 32,
			fairHueSamples: 24,
			fairLightnessSamples: 64,
			language: `js` as const,
			oklchChromaSamples: 33,
			oklchHueSamples: 24,
			oklchLightnessSamples: 49,
		};
		const js = core.standalone_.generateStandaloneCode(options);
		expect(js).toContain(`export function oklchToFairLCH(oklch) {`);
		expect(js).toContain(`export function fairLCHToOklch(fairlch) {`);
		expect(js).toContain(`const FAIR_CHROMA_MAX = 5;`);
		expect(js).toContain(`const FAIR_HUE_COUNT = 24;`);
		expect(js).toContain(`const OKLCH_CHROMA_MAX = 0.45;`);
		expect(js).toContain(`const FAIR_TO_OKLCH_HUE = [`);
		expect(js).toContain(`const FAIR_TO_OKLCH_LIGHTNESS = [`);
		expect(js).toContain(`const FAIR_TO_OKLCH_CHROMA = [`);
		expect(js).toContain(`const OKLCH_TO_FAIR_HUE = [`);
		expect(js).toContain(`const OKLCH_TO_FAIR_LIGHTNESS = [`);
		expect(js).toContain(`const OKLCH_TO_FAIR_CHROMA = [`);
		expect(js).not.toContain(`const FAIR_TO_OKLCH = [`);
		expect(js).not.toContain(`export interface OklchColor`);
		expect(js).not.toMatch(/base64|atob|btoa|ciede|deltaE|isInGamut/iu);
		const ts = core.standalone_.generateStandaloneCode({
			...options,
			language: `ts`,
		});
		expect(ts).toContain(`export interface OklchColor`);
		expect(ts).toContain(
			`export function oklchToFairLCH(oklch: OklchColor): FairLCHColor {`,
		);
		expect(ts).toContain(
			`export function fairLCHToOklch(fairlch: FairLCHColor): OklchColor {`,
		);
		const moduleUrl = `data:text/javascript;base64,${Buffer.from(js).toString(`base64`)}`;
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		const generated = (await import(/* @vite-ignore */ moduleUrl)) as {
			readonly fairLCHToOklch: (color: {c: number; h: number; l: number}) => {
				c: number;
				h: number;
				l: number;
			};
			readonly oklchToFairLCH: (color: {c: number; h: number; l: number}) => {
				c: number;
				h: number;
				l: number;
			};
		};
		for (const sample of [
			{c: 0.06, h: 260, l: 0.3},
			{c: 0.1, h: 50, l: 0.5},
			{c: 0.12, h: 145, l: 0.7},
		]) {
			const exact = core.fairlch_.convertCuloriColorToFairLCH(
				core.fairlch_.createOklch(sample.l, sample.c, sample.h),
			);
			const converted = generated.oklchToFairLCH(sample);
			expect(converted.l).toBeCloseTo(exact.lightness, 2);
			expect(converted.c).toBeCloseTo(exact.chroma, 1);
			expect(converted.h).toBeCloseTo(exact.hue, 2);
			const roundTripped = generated.fairLCHToOklch(converted);
			expect(roundTripped.l).toBeCloseTo(sample.l, 2);
			expect(roundTripped.c).toBeCloseTo(sample.c, 2);
			let hueDifference = Math.abs(roundTripped.h - sample.h) % 360;
			hueDifference = Math.min(hueDifference, 360 - hueDifference);
			expect(hueDifference).toBeLessThan(1.5);
		}
	});
});
describe(`FairLCH pages data`, (): void => {
	it(`parses and clamps cylinder query parameters`, (): void => {
		const state = core.params_.parseCylinderPageState(
			new URLSearchParams(
				`mode=hsl&renderer=css&slice=chroma&value=9&resolution=999&bumps=1&yaw=-4&pitch=9&zoom=2`,
			),
		);
		expect(state.config.mode).toBe(`hsl`);
		expect(state.renderer).toBe(`css`);
		expect(state.config.slice).toBe(`chroma`);
		expect(state.config.value).toBe(1);
		expect(state.config.resolution).toBe(96);
		expect(state.config.bumps).toBe(true);
		expect(state.camera.yaw).toBe(0);
		expect(state.camera.pitch).toBe(1.5);
		expect(state.camera.zoom).toBe(1);
	});
	it(`creates comparison grids and palettes`, (): void => {
		const grid = core.tables_.createComparisonGrid({
			chromaSteps: 4,
			hueDegrees: 30,
			lightnessSteps: 5,
			model: `fairlch`,
		});
		expect(grid.rows).toHaveLength(5);
		expect(grid.rows[0]?.cells).toHaveLength(4);
		const palette = core.tables_.createPalette({
			chromaSteps: 3,
			hueOffsetDegrees: 30,
			hues: 2,
			lightnessSteps: 4,
			model: `fairlch-mapped`,
		});
		expect(palette.sections).toHaveLength(2);
		expect(palette.grayscaleDistances).toHaveLength(3);
		expect(palette.cssVariables).toContain(`--h0-l0-c0:`);
		const section = palette.sections[0];
		expect(section?.horizontalDistances).toHaveLength(4);
		expect(section?.horizontalDistances[0]).toHaveLength(2);
		expect(section?.verticalDistances).toHaveLength(3);
		expect(section?.verticalDistances[0]).toHaveLength(3);
		expect(section?.referenceHueDistance).toBeGreaterThan(0);
		expect(palette.unsafeChromas).toEqual([1.5, 2]);
		expect(section?.rows[0]?.unsafeCells).toHaveLength(2);
		expect(section?.crossHorizontalDistances).toHaveLength(4);
		expect(section?.unsafeHorizontalDistances[0]).toHaveLength(1);
		expect(section?.unsafeVerticalDistances[0]).toHaveLength(2);
	});
	it(`generates CSS and formula generator targets`, async (): Promise<void> => {
		const defaults = core.params_.parseGeneratorPageState(
			new URLSearchParams(),
		);
		expect(defaults.target).toBe(`css`);
		expect(defaults.method).toBe(`interpolation`);
		const css = core.standalone_.generateGeneratorCode({
			...defaults,
			fairChromaSamples: 4,
			fairHueSamples: 4,
			fairLightnessSamples: 4,
		});
		expect(css).toContain(`@function --fairlch(`);
		expect(css).toContain(`@function --flch-chroma-sum(`);
		const formulaCss = core.standalone_.generateGeneratorCode({
			...defaults,
			method: `formula`,
		});
		expect(formulaCss).toContain(`@function --fairlch(`);
		expect(formulaCss).toContain(`@function --flch-chroma-arc(`);
		expect(formulaCss).toContain(`@function --flch-ciede(`);
		const formulaJs = core.standalone_.generateGeneratorCode({
			...defaults,
			method: `formula`,
			target: `js`,
		});
		expect(formulaJs).toContain(`export function fairLCHToOklch(fairlch) {`);
		expect(formulaJs).toContain(`export function oklchToFairLCH(oklch) {`);
		const moduleUrl = `data:text/javascript;base64,${Buffer.from(formulaJs).toString(`base64`)}`;
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		const generated = (await import(/* @vite-ignore */ moduleUrl)) as {
			readonly fairLCHToOklch: (color: {c: number; h: number; l: number}) => {
				c: number;
				h: number;
				l: number;
			};
			readonly oklchToFairLCH: (color: {c: number; h: number; l: number}) => {
				c: number;
				h: number;
				l: number;
			};
		};
		const sample = {c: 0.1, h: 50, l: 0.5};
		const converted = generated.oklchToFairLCH(sample);
		const roundTripped = generated.fairLCHToOklch(converted);
		expect(roundTripped.l).toBeCloseTo(sample.l, 4);
		expect(roundTripped.c).toBeCloseTo(sample.c, 4);
		expect(roundTripped.h).toBeCloseTo(sample.h, 2);
		const standalone = core.standalone_.generateGeneratorCode({
			...defaults,
			fairChromaSamples: 4,
			fairHueSamples: 4,
			fairLightnessSamples: 4,
			target: `ts`,
		});
		expect(standalone).toContain(`export interface FairLCHColor`);
		expect(standalone).toContain(
			`export function fairLCHToOklch(fairlch: FairLCHColor)`,
		);
	});
});
