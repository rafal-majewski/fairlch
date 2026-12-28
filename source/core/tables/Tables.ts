import {fairlch_} from "../fairlch/module.ts";
import {models_} from "../models/module.ts";
import type {params_} from "../params/module.ts";
import type {types_} from "../types/module.ts";
interface GridRow {
	readonly cells: readonly (null | string)[];
	readonly lightness: number;
}
interface ComparisonGrid {
	readonly chromas: readonly number[];
	readonly lightnesses: readonly number[];
	readonly rows: readonly GridRow[];
}
interface PaletteRow {
	readonly cells: readonly (null | string)[];
	readonly lightness: number;
}
interface PaletteSection {
	readonly hueDegrees: number;
	readonly hueRadians: number;
	readonly rows: readonly PaletteRow[];
}
interface PaletteResult {
	readonly chromas: readonly number[];
	readonly cssVariables: string;
	readonly grayscaleDistances: readonly number[];
	readonly lightnesses: readonly number[];
	readonly sections: readonly PaletteSection[];
}
function computeEvenlySpacedValues(count: number): readonly number[] {
	if (count <= 1) {
		return [0.5];
	}
	const values: number[] = [];
	for (let index = 0; index < count; index = index + 1) {
		values.push(index / (count - 1));
	}
	return values;
}
function computeEvenlySpacedHues(
	count: number,
	hueOffsetDegrees: number,
): readonly number[] {
	const hues: number[] = [];
	const offset = (hueOffsetDegrees * Math.PI) / 180;
	for (let index = 0; index < count; index = index + 1) {
		hues.push(fairlch_.wrapRadians(offset + (index * 2 * Math.PI) / count));
	}
	return hues;
}
function cellCss(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | string {
	const rgb = models_.sampleColorRgb(mode, lightness, hueRadians, chroma);
	if (rgb === null) {
		return null;
	}
	return fairlch_.rgbToCss(rgb);
}
function createComparisonGrid(state: params_.ComparePageState): ComparisonGrid {
	const lightnesses = computeEvenlySpacedValues(state.lightnessSteps);
	const chromas = computeEvenlySpacedValues(state.chromaSteps);
	const hueRadians = (state.hueDegrees * Math.PI) / 180;
	const rows: GridRow[] = lightnesses.map((lightness): GridRow => {
		return {
			cells: chromas.map((chroma): null | string => {
				return cellCss(state.model, lightness, hueRadians, chroma);
			}),
			lightness: lightness,
		};
	});
	return {chromas: chromas, lightnesses: lightnesses, rows: rows};
}
function grayscaleOklch(
	mode: types_.ColorModelId,
	lightness: number,
): types_.OklchColor {
	switch (mode) {
		case `fairlch-mapped`:
		case `fairlch`: {
			const converted = fairlch_.convertFairLCHToOklchWithTables(
				fairlch_.createFairLCHColor(lightness, 0, 0),
				mode === `fairlch`,
			);
			return converted ?? fairlch_.createOklch(lightness, 0, 0);
		}
		case `hsl`: {
			return fairlch_.hslToOklch(lightness, 0, 0);
		}
		case `oklch-global`:
		case `oklch-local`: {
			return fairlch_.createOklch(lightness, 0, 0);
		}
		default: {
			return fairlch_.createOklch(lightness, 0, 0);
		}
	}
}
function createPalette(state: params_.PalettePageState): PaletteResult {
	const lightnesses = computeEvenlySpacedValues(state.lightnessSteps);
	const chromas = computeEvenlySpacedValues(state.chromaSteps);
	const hues = computeEvenlySpacedHues(state.hues, state.hueOffsetDegrees);
	const grayscaleDistances: number[] = [];
	for (let index = 0; index < lightnesses.length - 1; index = index + 1) {
		const from = lightnesses[index];
		const to = lightnesses[index + 1];
		if (from !== undefined && to !== undefined) {
			grayscaleDistances.push(
				fairlch_.ciede2000Distance(
					grayscaleOklch(state.model, from),
					grayscaleOklch(state.model, to),
				),
			);
		}
	}
	const cssLines: string[] = [`:root {`];
	for (
		let lightnessIndex = 0;
		lightnessIndex < lightnesses.length;
		lightnessIndex = lightnessIndex + 1
	) {
		const lightness = lightnesses[lightnessIndex];
		if (lightness !== undefined) {
			const css = cellCss(state.model, lightness, 0, 0);
			if (css !== null) {
				cssLines.push(`\t--l${lightnessIndex.toString(10)}: ${css};`);
			}
		}
	}
	const sections: PaletteSection[] = hues.map((hueRadians): PaletteSection => {
		const rows: PaletteRow[] = lightnesses.map((lightness): PaletteRow => {
			const cells = chromas.map((chroma): null | string => {
				const css = cellCss(state.model, lightness, hueRadians, chroma);
				return css;
			});
			return {cells: cells, lightness: lightness};
		});
		return {
			hueDegrees: (hueRadians * 180) / Math.PI,
			hueRadians: hueRadians,
			rows: rows,
		};
	});
	for (let hueIndex = 0; hueIndex < sections.length; hueIndex = hueIndex + 1) {
		const section = sections[hueIndex];
		if (section === undefined) {
			continue;
		}
		for (
			let lightnessIndex = 0;
			lightnessIndex < section.rows.length;
			lightnessIndex = lightnessIndex + 1
		) {
			const row = section.rows[lightnessIndex];
			if (row === undefined) {
				continue;
			}
			for (
				let chromaIndex = 0;
				chromaIndex < row.cells.length;
				chromaIndex = chromaIndex + 1
			) {
				const css = row.cells[chromaIndex];
				if (css !== null && css !== undefined) {
					cssLines.push(
						`\t--h${hueIndex.toString(10)}-l${lightnessIndex.toString(10)}-c${chromaIndex.toString(10)}: ${css};`,
					);
				}
			}
		}
	}
	cssLines.push(`}`);
	return {
		chromas: chromas,
		cssVariables: cssLines.join(`\n`),
		grayscaleDistances: grayscaleDistances,
		lightnesses: lightnesses,
		sections: sections,
	};
}
export {
	computeEvenlySpacedHues,
	computeEvenlySpacedValues,
	createComparisonGrid,
	createPalette,
};
export type {
	ComparisonGrid,
	GridRow,
	PaletteResult,
	PaletteRow,
	PaletteSection,
};
