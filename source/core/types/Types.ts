export interface FairLCHColor {
	readonly chroma: number;
	readonly hue: number;
	readonly lightness: number;
}
export interface RgbColor {
	readonly b: number;
	readonly g: number;
	readonly r: number;
}
export interface OklchColor {
	readonly c: number;
	readonly h: number;
	readonly l: number;
	readonly mode: `oklch`;
}
export interface HslColor {
	readonly h: number;
	readonly l: number;
	readonly mode: `hsl`;
	readonly s: number;
}
export type GamutId = `p3` | `rec2020` | `rgb`;
export type ColorModelId =
	`fairlch-mapped` | `fairlch` | `hsl` | `oklch-global` | `oklch-local`;
export type CylinderSlice = `chroma` | `hue` | `lightness` | `none`;
export type CylinderRendererId = `css` | `svg` | `three` | `webgl`;
export type GeneratorMethod = `formula` | `interpolation`;
export type GeneratorTarget = `css` | `js` | `ts`;
export interface CameraState {
	readonly pitch: number;
	readonly yaw: number;
	readonly zoom: number;
}
export interface Quad {
	readonly alpha: number;
	readonly color: readonly [number, number, number];
	readonly corners: readonly [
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
	];
}
export interface CylinderGeometryConfig {
	readonly bumps: boolean;
	readonly mode: ColorModelId;
	readonly resolution: number;
	readonly shell: boolean;
	readonly slice: CylinderSlice;
	readonly value: number;
}
export interface SvgPolygonRender {
	readonly fill: string;
	readonly opacity: number;
	readonly points: string;
}
export interface CssQuadRender {
	readonly background: string;
	readonly clipPath: string;
	readonly height: number;
	readonly opacity: number;
	readonly transform: string;
	readonly width: number;
}
