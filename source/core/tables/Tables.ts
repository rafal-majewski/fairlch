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
	readonly unsafeCells: readonly (null | string)[];
}
interface PaletteCell {
	readonly css: string;
	readonly oklch: types_.OklchColor;
}
interface PaletteSection {
	readonly crossHorizontalDistances: readonly (null | number)[];
	readonly horizontalDistances: readonly (readonly (null | number)[])[];
	readonly hueDegrees: number;
	readonly hueRadians: number;
	readonly referenceHueDistance: number;
	readonly rows: readonly PaletteRow[];
	readonly unsafeHorizontalDistances: readonly (readonly (null | number)[])[];
	readonly unsafeVerticalDistances: readonly (readonly (null | number)[])[];
	readonly verticalDistances: readonly (readonly (null | number)[])[];
}
interface PaletteResult {
	readonly chromas: readonly number[];
	readonly cssVariables: string;
	readonly grayscaleDistances: readonly number[];
	readonly lightnesses: readonly number[];
	readonly sections: readonly PaletteSection[];
	readonly unsafeChromas: readonly number[];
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
function computeUnsafeChromas(chromas: readonly number[]): readonly number[] {
	if (chromas.length < 2) {
		return [];
	}
	const step = 1 / (chromas.length - 1);
	const count = chromas.length - 1;
	const values: number[] = [];
	for (let index = 1; index <= count; index = index + 1) {
		values.push(1 + index * step);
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
function sampleCell(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | PaletteCell {
	const oklch = models_.sampleColorOklch(mode, lightness, hueRadians, chroma);
	if (oklch === null) {
		return null;
	}
	return {css: fairlch_.oklchToCss(oklch), oklch: oklch};
}
function cellCss(
	mode: types_.ColorModelId,
	lightness: number,
	hueRadians: number,
	chroma: number,
): null | string {
	return sampleCell(mode, lightness, hueRadians, chroma)?.css ?? null;
}
function neighborDistance(
	left: null | PaletteCell | undefined,
	right: null | PaletteCell | undefined,
): null | number {
	if (
		left === null
		|| left === undefined
		|| right === null
		|| right === undefined
	) {
		return null;
	}
	return fairlch_.ciede2000Distance(left.oklch, right.oklch);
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
	const unsafeChromas = computeUnsafeChromas(chromas);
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
	const referenceRingColors = hues.map((hueRadians): types_.OklchColor => {
		return fairlch_.referenceRingOklchColor(hueRadians);
	});
	const sections: PaletteSection[] = hues.map(
		(hueRadians, sectionIndex): PaletteSection => {
			const sampledRows: readonly (readonly (null | PaletteCell)[])[] =
				lightnesses.map((lightness): readonly (null | PaletteCell)[] => {
					return chromas.map((chroma): null | PaletteCell => {
						return sampleCell(state.model, lightness, hueRadians, chroma);
					});
				});
			const sampledUnsafeRows: readonly (readonly (null | PaletteCell)[])[] =
				unsafeChromas.length === 0 ?
					lightnesses.map((): readonly (null | PaletteCell)[] => {
						return [];
					})
				:	lightnesses.map((lightness): readonly (null | PaletteCell)[] => {
						return unsafeChromas.map((chroma): null | PaletteCell => {
							return sampleCell(state.model, lightness, hueRadians, chroma);
						});
					});
			const rows: PaletteRow[] = sampledRows.map(
				(sampledRow, rowIndex): PaletteRow => {
					const lightness = lightnesses[rowIndex] ?? 0;
					const unsafeRow = sampledUnsafeRows[rowIndex] ?? [];
					return {
						cells: sampledRow.map((cell): null | string => {
							return cell?.css ?? null;
						}),
						lightness: lightness,
						unsafeCells: unsafeRow.map((cell): null | string => {
							return cell?.css ?? null;
						}),
					};
				},
			);
			const crossHorizontalDistances =
				unsafeChromas.length === 0 ?
					[]
				:	sampledRows.map((sampledRow, rowIndex): null | number => {
						return neighborDistance(
							sampledRow[sampledRow.length - 1],
							sampledUnsafeRows[rowIndex]?.[0],
						);
					});
			const unsafeHorizontalDistances = sampledUnsafeRows.map(
				(unsafeRow): readonly (null | number)[] => {
					const distances: (null | number)[] = [];
					for (
						let chromaIndex = 0;
						chromaIndex < unsafeRow.length - 1;
						chromaIndex = chromaIndex + 1
					) {
						distances.push(
							neighborDistance(
								unsafeRow[chromaIndex],
								unsafeRow[chromaIndex + 1],
							),
						);
					}
					return distances;
				},
			);
			const unsafeVerticalDistances: (readonly (null | number)[])[] = [];
			for (
				let lightnessIndex = 0;
				lightnessIndex < sampledUnsafeRows.length - 1;
				lightnessIndex = lightnessIndex + 1
			) {
				const currentRow = sampledUnsafeRows[lightnessIndex];
				const nextRow = sampledUnsafeRows[lightnessIndex + 1];
				if (currentRow === undefined || nextRow === undefined) {
					continue;
				}
				unsafeVerticalDistances.push(
					unsafeChromas.map((_chroma, chromaIndex): null | number => {
						return neighborDistance(
							currentRow[chromaIndex],
							nextRow[chromaIndex],
						);
					}),
				);
			}
			const horizontalDistances = sampledRows.map(
				(sampledRow): readonly (null | number)[] => {
					const distances: (null | number)[] = [];
					for (
						let chromaIndex = 0;
						chromaIndex < sampledRow.length - 1;
						chromaIndex = chromaIndex + 1
					) {
						distances.push(
							neighborDistance(
								sampledRow[chromaIndex],
								sampledRow[chromaIndex + 1],
							),
						);
					}
					return distances;
				},
			);
			const verticalDistances: (readonly (null | number)[])[] = [];
			for (
				let lightnessIndex = 0;
				lightnessIndex < sampledRows.length - 1;
				lightnessIndex = lightnessIndex + 1
			) {
				const currentRow = sampledRows[lightnessIndex];
				const nextRow = sampledRows[lightnessIndex + 1];
				if (currentRow === undefined || nextRow === undefined) {
					continue;
				}
				verticalDistances.push(
					chromas.map((_chroma, chromaIndex): null | number => {
						return neighborDistance(
							currentRow[chromaIndex],
							nextRow[chromaIndex],
						);
					}),
				);
			}
			const currentRingColor =
				referenceRingColors[sectionIndex] ?? referenceRingColors[0];
			const nextRingColor =
				referenceRingColors[(sectionIndex + 1) % referenceRingColors.length]
				?? currentRingColor;
			const referenceHueDistance =
				currentRingColor === undefined || nextRingColor === undefined ?
					0
				:	fairlch_.ciede2000Distance(currentRingColor, nextRingColor);
			return {
				crossHorizontalDistances: crossHorizontalDistances,
				horizontalDistances: horizontalDistances,
				hueDegrees: (hueRadians * 180) / Math.PI,
				hueRadians: hueRadians,
				referenceHueDistance: referenceHueDistance,
				rows: rows,
				unsafeHorizontalDistances: unsafeHorizontalDistances,
				unsafeVerticalDistances: unsafeVerticalDistances,
				verticalDistances: verticalDistances,
			};
		},
	);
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
			for (
				let chromaIndex = 0;
				chromaIndex < row.unsafeCells.length;
				chromaIndex = chromaIndex + 1
			) {
				const css = row.unsafeCells[chromaIndex];
				if (css !== null && css !== undefined) {
					const combinedIndex = chromas.length + chromaIndex;
					cssLines.push(
						`\t--h${hueIndex.toString(10)}-l${lightnessIndex.toString(10)}-c${combinedIndex.toString(10)}: ${css};`,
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
		unsafeChromas: unsafeChromas,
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
