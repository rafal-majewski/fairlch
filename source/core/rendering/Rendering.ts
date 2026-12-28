import {fairlch_} from "../fairlch/module.ts";
import type {types_} from "../types/module.ts";
const nearPlane = 0.1;
const cssQuadCache = new WeakMap<
	readonly types_.Quad[],
	Map<string, readonly types_.CssQuadRender[]>
>();
const svgPolygonCache = new WeakMap<
	readonly types_.Quad[],
	Map<string, readonly types_.SvgPolygonRender[]>
>();
const renderCacheLimit = 8;
function clamp(value: number, minimum: number, maximum: number): number {
	return Math.min(maximum, Math.max(minimum, value));
}
function createMat4(): Float32Array {
	return new Float32Array(16);
}
function mat4Perspective(
	out: Float32Array,
	fovY: number,
	aspect: number,
	near: number,
	far: number,
): Float32Array {
	const f = 1 / Math.tan(fovY / 2);
	const nf = 1 / (near - far);
	out.fill(0);
	out[0] = f / aspect;
	out[5] = f;
	out[10] = (far + near) * nf;
	out[11] = -1;
	out[14] = 2 * far * near * nf;
	return out;
}
function mat4Multiply(
	out: Float32Array,
	a: Float32Array,
	b: Float32Array,
): Float32Array {
	const a00 = a[0] ?? 0;
	const a01 = a[1] ?? 0;
	const a02 = a[2] ?? 0;
	const a03 = a[3] ?? 0;
	const a10 = a[4] ?? 0;
	const a11 = a[5] ?? 0;
	const a12 = a[6] ?? 0;
	const a13 = a[7] ?? 0;
	const a20 = a[8] ?? 0;
	const a21 = a[9] ?? 0;
	const a22 = a[10] ?? 0;
	const a23 = a[11] ?? 0;
	const a30 = a[12] ?? 0;
	const a31 = a[13] ?? 0;
	const a32 = a[14] ?? 0;
	const a33 = a[15] ?? 0;
	let b0 = b[0] ?? 0;
	let b1 = b[1] ?? 0;
	let b2 = b[2] ?? 0;
	let b3 = b[3] ?? 0;
	out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
	b0 = b[4] ?? 0;
	b1 = b[5] ?? 0;
	b2 = b[6] ?? 0;
	b3 = b[7] ?? 0;
	out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
	b0 = b[8] ?? 0;
	b1 = b[9] ?? 0;
	b2 = b[10] ?? 0;
	b3 = b[11] ?? 0;
	out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
	b0 = b[12] ?? 0;
	b1 = b[13] ?? 0;
	b2 = b[14] ?? 0;
	b3 = b[15] ?? 0;
	out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
	out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
	out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
	out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
	return out;
}
function mat4LookAt(
	out: Float32Array,
	eye: readonly [number, number, number],
	center: readonly [number, number, number],
	up: readonly [number, number, number],
): Float32Array {
	let zx = eye[0] - center[0];
	let zy = eye[1] - center[1];
	let zz = eye[2] - center[2];
	let length = Math.hypot(zx, zy, zz);
	if (length > 0) {
		zx = zx / length;
		zy = zy / length;
		zz = zz / length;
	}
	let xx = up[1] * zz - up[2] * zy;
	let xy = up[2] * zx - up[0] * zz;
	let xz = up[0] * zy - up[1] * zx;
	length = Math.hypot(xx, xy, xz);
	if (length > 0) {
		xx = xx / length;
		xy = xy / length;
		xz = xz / length;
	}
	const yx = zy * xz - zz * xy;
	const yy = zz * xx - zx * xz;
	const yz = zx * xy - zy * xx;
	out[0] = xx;
	out[1] = yx;
	out[2] = zx;
	out[3] = 0;
	out[4] = xy;
	out[5] = yy;
	out[6] = zy;
	out[7] = 0;
	out[8] = xz;
	out[9] = yz;
	out[10] = zz;
	out[11] = 0;
	out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
	out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
	out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
	out[15] = 1;
	return out;
}
function zoomToDistance(zoom: number): number {
	return 8 - clamp(zoom, 0, 1) * (8 - 1.2);
}
function distanceToZoom(distance: number): number {
	return (8 - distance) / (8 - 1.2);
}
function computeEye(
	distance: number,
	yaw: number,
	pitch: number,
): readonly [number, number, number] {
	return [
		distance * Math.cos(pitch) * Math.sin(yaw),
		distance * Math.sin(pitch),
		distance * Math.cos(pitch) * Math.cos(yaw),
	];
}
function computeViewProjection(
	camera: types_.CameraState,
	aspect: number,
): Float32Array {
	const distance = zoomToDistance(camera.zoom);
	const projection = mat4Perspective(
		createMat4(),
		Math.PI / 4,
		aspect,
		nearPlane,
		100,
	);
	const eye = computeEye(distance, camera.yaw, camera.pitch);
	const view = mat4LookAt(createMat4(), eye, [0, 0, 0], [0, 1, 0]);
	return mat4Multiply(createMat4(), projection, view);
}
function computeViewMatrix(camera: types_.CameraState): Float32Array {
	const distance = zoomToDistance(camera.zoom);
	const eye = computeEye(distance, camera.yaw, camera.pitch);
	return mat4LookAt(createMat4(), eye, [0, 0, 0], [0, 1, 0]);
}
function computeProjectionMatrix(aspect: number): Float32Array {
	return mat4Perspective(createMat4(), Math.PI / 4, aspect, nearPlane, 100);
}
function quadsColorCss(
	color: readonly [number, number, number],
	alpha: number,
): string {
	const rgb = {b: color[2], g: color[1], r: color[0]};
	if (alpha >= 1) {
		return fairlch_.rgbToCss(rgb);
	}
	return fairlch_.rgbaToCss(rgb, alpha);
}
function applyMatrixToPoint(
	matrix: Float32Array,
	point: readonly [number, number, number],
): readonly [number, number, number, number] {
	const x = point[0];
	const y = point[1];
	const z = point[2];
	return [
		(matrix[0] ?? 0) * x
			+ (matrix[4] ?? 0) * y
			+ (matrix[8] ?? 0) * z
			+ (matrix[12] ?? 0),
		(matrix[1] ?? 0) * x
			+ (matrix[5] ?? 0) * y
			+ (matrix[9] ?? 0) * z
			+ (matrix[13] ?? 0),
		(matrix[2] ?? 0) * x
			+ (matrix[6] ?? 0) * y
			+ (matrix[10] ?? 0) * z
			+ (matrix[14] ?? 0),
		(matrix[3] ?? 0) * x
			+ (matrix[7] ?? 0) * y
			+ (matrix[11] ?? 0) * z
			+ (matrix[15] ?? 0),
	];
}
function clipPolygonNearPlane(
	polygon: readonly (readonly [number, number, number])[],
): readonly (readonly [number, number, number])[] {
	const result: (readonly [number, number, number])[] = [];
	for (let index = 0; index < polygon.length; index = index + 1) {
		const current = polygon[index];
		const next = polygon[(index + 1) % polygon.length];
		if (current === undefined || next === undefined) {
			continue;
		}
		const currentVisible = current[2] <= -nearPlane;
		const nextVisible = next[2] <= -nearPlane;
		if (currentVisible) {
			result.push(current);
		}
		const crosses =
			(currentVisible && !nextVisible) || (!currentVisible && nextVisible);
		if (crosses) {
			const denominator = next[2] - current[2];
			const t = denominator === 0 ? 0 : (-nearPlane - current[2]) / denominator;
			result.push([
				current[0] + (next[0] - current[0]) * t,
				current[1] + (next[1] - current[1]) * t,
				-nearPlane,
			]);
		}
	}
	return result;
}
function projectPoint(
	projection: Float32Array,
	point: readonly [number, number, number],
	width: number,
	height: number,
): null | readonly [number, number] {
	const clip = applyMatrixToPoint(projection, point);
	if (clip[3] <= 0) {
		return null;
	}
	const x = clip[0] / clip[3];
	const y = clip[1] / clip[3];
	return [(x * 0.5 + 0.5) * width, (1 - (y * 0.5 + 0.5)) * height];
}
function getSvgPolygons(
	quads: readonly types_.Quad[],
	camera: types_.CameraState,
	width: number,
	height: number,
): readonly types_.SvgPolygonRender[] {
	const cacheKey = `${camera.yaw.toFixed(4)}|${camera.pitch.toFixed(4)}|${camera.zoom.toFixed(4)}|${width.toFixed(0)}|${height.toFixed(0)}`;
	let cache = svgPolygonCache.get(quads);
	if (cache === undefined) {
		cache = new Map();
		svgPolygonCache.set(quads, cache);
	}
	const cached = cache.get(cacheKey);
	if (cached !== undefined) {
		return cached;
	}
	const view = computeViewMatrix(camera);
	const projection = computeProjectionMatrix(width / height);
	const entries: {
		readonly depth: number;
		readonly fill: string;
		readonly opacity: number;
		readonly points: string;
	}[] = [];
	for (const quad of quads) {
		const corners: readonly (readonly [number, number, number])[] = [
			[quad.corners[0], quad.corners[1], quad.corners[2]],
			[quad.corners[3], quad.corners[4], quad.corners[5]],
			[quad.corners[6], quad.corners[7], quad.corners[8]],
			[quad.corners[9], quad.corners[10], quad.corners[11]],
		];
		const viewCorners = corners.map(
			(corner): readonly [number, number, number] => {
				const transformed = applyMatrixToPoint(view, corner);
				return [transformed[0], transformed[1], transformed[2]];
			},
		);
		const clipped = clipPolygonNearPlane(viewCorners);
		if (clipped.length < 3) {
			continue;
		}
		let depth = 0;
		const points: string[] = [];
		let valid = true;
		for (const corner of clipped) {
			depth = depth + corner[2];
			const projected = projectPoint(projection, corner, width, height);
			if (projected === null) {
				valid = false;
				break;
			}
			points.push(`${projected[0].toFixed(2)},${projected[1].toFixed(2)}`);
		}
		if (!valid) {
			continue;
		}
		entries.push({
			depth: depth / clipped.length,
			fill: quadsColorCss(quad.color, 1),
			opacity: quad.alpha,
			points: points.join(` `),
		});
	}
	entries.sort((left, right) => {
		return left.depth - right.depth;
	});
	const computed = entries.map((entry): types_.SvgPolygonRender => {
		return {fill: entry.fill, opacity: entry.opacity, points: entry.points};
	});
	if (cache.size >= renderCacheLimit) {
		const firstKey = cache.keys().next().value;
		if (firstKey !== undefined) {
			cache.delete(firstKey);
		}
	}
	cache.set(cacheKey, computed);
	return computed;
}
function getCssQuads(
	quads: readonly types_.Quad[],
	camera: types_.CameraState,
	width: number,
	height: number,
): readonly types_.CssQuadRender[] {
	const cacheKey = `${camera.yaw.toFixed(4)}|${camera.pitch.toFixed(4)}|${camera.zoom.toFixed(4)}|${width.toFixed(0)}|${height.toFixed(0)}`;
	let cache = cssQuadCache.get(quads);
	if (cache === undefined) {
		cache = new Map();
		cssQuadCache.set(quads, cache);
	}
	const cached = cache.get(cacheKey);
	if (cached !== undefined) {
		return cached;
	}
	const polygons = getSvgPolygons(quads, camera, width, height);
	const computed = polygons.map((polygon): types_.CssQuadRender => {
		const coordinates = polygon.points
			.split(` `)
			.map((point): readonly [number, number] => {
				const parts = point.split(`,`);
				return [
					Number.parseFloat(parts[0] ?? `0`),
					Number.parseFloat(parts[1] ?? `0`),
				];
			});
		let minX = Infinity;
		let maxX = -Infinity;
		let minY = Infinity;
		let maxY = -Infinity;
		for (const coordinate of coordinates) {
			minX = Math.min(minX, coordinate[0]);
			maxX = Math.max(maxX, coordinate[0]);
			minY = Math.min(minY, coordinate[1]);
			maxY = Math.max(maxY, coordinate[1]);
		}
		const centerX = (minX + maxX) / 2;
		const centerY = (minY + maxY) / 2;
		const polygonWidth = Math.max(1, maxX - minX + 1);
		const polygonHeight = Math.max(1, maxY - minY + 1);
		const clipPoints = coordinates
			.map((coordinate): string => {
				const offsetX = coordinate[0] - centerX;
				const offsetY = coordinate[1] - centerY;
				const length = Math.hypot(offsetX, offsetY);
				const expandedX =
					length > 0 ? offsetX + (offsetX / length) * 1 : offsetX;
				const expandedY =
					length > 0 ? offsetY + (offsetY / length) * 1 : offsetY;
				return `${(expandedX + polygonWidth / 2).toFixed(2)}px ${(expandedY + polygonHeight / 2).toFixed(2)}px`;
			})
			.join(`, `);
		return {
			background: polygon.fill,
			clipPath: `polygon(${clipPoints})`,
			height: polygonHeight,
			opacity: polygon.opacity,
			transform: `translate(${(centerX - polygonWidth / 2).toFixed(2)}px, ${(centerY - polygonHeight / 2).toFixed(2)}px)`,
			width: polygonWidth,
		};
	});
	if (cache.size >= renderCacheLimit) {
		const firstKey = cache.keys().next().value;
		if (firstKey !== undefined) {
			cache.delete(firstKey);
		}
	}
	cache.set(cacheKey, computed);
	return computed;
}
export {
	computeEye,
	computeProjectionMatrix,
	computeViewMatrix,
	computeViewProjection,
	createMat4,
	distanceToZoom,
	getCssQuads,
	getSvgPolygons,
	mat4LookAt,
	mat4Multiply,
	mat4Perspective,
	zoomToDistance,
};
