declare module "culori" {
	export interface Color {
		readonly a?: number;
		readonly b?: number;
		readonly c?: number;
		readonly g?: number;
		readonly h?: number;
		readonly l?: number;
		readonly mode: string;
		readonly r?: number;
		readonly s?: number;
	}
	export interface Rgb extends Color {
		readonly b: number;
		readonly g: number;
		readonly mode: `p3` | `rec2020` | `rgb`;
		readonly r: number;
	}
	export interface Oklch extends Color {
		readonly c: number;
		readonly h: number;
		readonly l: number;
		readonly mode: `oklch`;
	}
	export interface Lab65 extends Color {
		readonly a: number;
		readonly b: number;
		readonly l: number;
		readonly mode: `lab65`;
	}
	export function converter(
		mode: `p3` | `rec2020` | `rgb`,
	): (color: Color) => Rgb;
	export function converter(mode: `oklch`): (color: Color) => Oklch;
	export function converter(mode: `lab65`): (color: Color) => Lab65;
	export function differenceCiede2000(): (a: Color, b: Color) => number;
	export function inGamut(mode: string): (color: Color) => boolean;
}
