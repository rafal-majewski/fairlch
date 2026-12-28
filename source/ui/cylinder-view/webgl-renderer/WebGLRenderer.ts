import {core_} from "../../../core/module.ts";
interface WebGLRendererController {
	readonly dispose: () => void;
	readonly resize: () => void;
	readonly update: (
		quads: readonly core_.types_.Quad[],
		camera: core_.types_.CameraState,
	) => void;
}
interface Buffers {
	readonly colors: Float32Array;
	readonly count: number;
	readonly indices: Uint16Array | Uint32Array;
	readonly positions: Float32Array;
	readonly useUint32: boolean;
}
interface BufferSet {
	colors: Float32Array | null;
	count: number;
	indices: null | Uint16Array | Uint32Array;
	positions: Float32Array | null;
	useUint32: boolean;
}
const vertexShaderSource = [
	`attribute vec3 aPosition;`,
	`attribute vec4 aColor;`,
	`uniform mat4 uMatrix;`,
	`varying vec4 vColor;`,
	`void main() {`,
	`	gl_Position = uMatrix * vec4(aPosition, 1.0);`,
	`	vColor = aColor;`,
	`}`,
].join(`\n`);
const fragmentShaderSource = [
	`precision mediump float;`,
	`varying vec4 vColor;`,
	`void main() {`,
	`	gl_FragColor = vColor;`,
	`}`,
].join(`\n`);
function compileShader(
	gl: WebGLRenderingContext,
	type: number,
	source: string,
): WebGLShader {
	const shader = gl.createShader(type);
	if (shader === null) {
		throw new Error(`Could not create WebGL shader.`);
	}
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	const compiled = Boolean(gl.getShaderParameter(shader, gl.COMPILE_STATUS));
	if (!compiled) {
		throw new Error(gl.getShaderInfoLog(shader) ?? `Unknown shader error.`);
	}
	return shader;
}
function createProgram(gl: WebGLRenderingContext): WebGLProgram {
	const program = gl.createProgram();
	gl.attachShader(
		program,
		compileShader(gl, gl.VERTEX_SHADER, vertexShaderSource),
	);
	gl.attachShader(
		program,
		compileShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource),
	);
	gl.linkProgram(program);
	const linked = Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
	if (!linked) {
		throw new Error(gl.getProgramInfoLog(program) ?? `Unknown program error.`);
	}
	return program;
}
function buildBuffers(
	quads: readonly core_.types_.Quad[],
	useUint32: boolean,
): Buffers {
	const positions = new Float32Array(quads.length * 4 * 3);
	const colors = new Float32Array(quads.length * 4 * 4);
	const indices =
		useUint32 ?
			new Uint32Array(quads.length * 6)
		:	new Uint16Array(quads.length * 6);
	for (let quadIndex = 0; quadIndex < quads.length; quadIndex = quadIndex + 1) {
		const quad = quads[quadIndex];
		if (quad === undefined) {
			continue;
		}
		for (let cornerIndex = 0; cornerIndex < 4; cornerIndex = cornerIndex + 1) {
			const vertexIndex = quadIndex * 4 + cornerIndex;
			positions[vertexIndex * 3 + 0] = quad.corners[cornerIndex * 3 + 0] ?? 0;
			positions[vertexIndex * 3 + 1] = quad.corners[cornerIndex * 3 + 1] ?? 0;
			positions[vertexIndex * 3 + 2] = quad.corners[cornerIndex * 3 + 2] ?? 0;
			colors[vertexIndex * 4 + 0] = quad.color[0];
			colors[vertexIndex * 4 + 1] = quad.color[1];
			colors[vertexIndex * 4 + 2] = quad.color[2];
			colors[vertexIndex * 4 + 3] = quad.alpha;
		}
		const baseIndex = quadIndex * 4;
		const indexOffset = quadIndex * 6;
		indices[indexOffset + 0] = baseIndex + 0;
		indices[indexOffset + 1] = baseIndex + 1;
		indices[indexOffset + 2] = baseIndex + 2;
		indices[indexOffset + 3] = baseIndex + 0;
		indices[indexOffset + 4] = baseIndex + 2;
		indices[indexOffset + 5] = baseIndex + 3;
	}
	return {
		colors: colors,
		count: quads.length * 6,
		indices: indices,
		positions: positions,
		useUint32: useUint32,
	};
}
function createWebglRenderer(
	canvas: HTMLCanvasElement,
	getSize: () => {readonly height: number; readonly width: number},
): WebGLRendererController {
	const rawContext =
		canvas.getContext(`webgl`, {antialias: true})
		?? canvas.getContext(`experimental-webgl`, {antialias: true});
	if (rawContext === null || !(rawContext instanceof WebGLRenderingContext)) {
		throw new Error(`WebGL is not supported in this browser.`);
	}
	const gl: WebGLRenderingContext = rawContext;
	const uintExtension = gl.getExtension(`OES_element_index_uint`);
	const useUint32 = uintExtension !== null;
	const program = createProgram(gl);
	gl.useProgram(program);
	gl.enable(gl.DEPTH_TEST);
	gl.clearColor(0.106, 0.106, 0.133, 1);
	const positionLocation = gl.getAttribLocation(program, `aPosition`);
	const colorLocation = gl.getAttribLocation(program, `aColor`);
	const matrixLocation = gl.getUniformLocation(program, `uMatrix`);
	if (positionLocation < 0 || colorLocation < 0 || matrixLocation === null) {
		throw new Error(`Could not resolve WebGL shader locations.`);
	}
	const positionBuffer = gl.createBuffer();
	const colorBuffer = gl.createBuffer();
	const indexBuffer = gl.createBuffer();
	const solid: BufferSet = {
		colors: null,
		count: 0,
		indices: null,
		positions: null,
		useUint32: useUint32,
	};
	const shell: BufferSet = {
		colors: null,
		count: 0,
		indices: null,
		positions: null,
		useUint32: useUint32,
	};
	let cameraState: core_.types_.CameraState = {
		pitch: 0.45,
		yaw: 0.8,
		zoom: 0.71,
	};
	function drawBuffers(buffers: BufferSet, useBlending: boolean): void {
		if (
			buffers.count === 0
			|| buffers.positions === null
			|| buffers.colors === null
			|| buffers.indices === null
		) {
			return;
		}
		if (useBlending) {
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
			gl.depthMask(false);
		} else {
			gl.disable(gl.BLEND);
			gl.depthMask(true);
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, buffers.positions, gl.STATIC_DRAW);
		gl.enableVertexAttribArray(positionLocation);
		gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, buffers.colors, gl.STATIC_DRAW);
		gl.enableVertexAttribArray(colorLocation);
		gl.vertexAttribPointer(colorLocation, 4, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, buffers.indices, gl.STATIC_DRAW);
		const type = buffers.useUint32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
		gl.drawElements(gl.TRIANGLES, buffers.count, type, 0);
		gl.depthMask(true);
	}
	function render(): void {
		const width = canvas.width;
		const height = canvas.height;
		if (width === 0 || height === 0) {
			return;
		}
		gl.viewport(0, 0, width, height);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		const matrix = core_.rendering_.computeViewProjection(
			cameraState,
			width / height,
		);
		gl.uniformMatrix4fv(matrixLocation, false, matrix);
		drawBuffers(solid, false);
		drawBuffers(shell, true);
	}
	function update(
		quads: readonly core_.types_.Quad[],
		camera: core_.types_.CameraState,
	): void {
		cameraState = camera;
		const solidQuads: core_.types_.Quad[] = [];
		const shellQuads: core_.types_.Quad[] = [];
		for (const quad of quads) {
			if (quad.alpha >= 1) {
				solidQuads.push(quad);
			} else {
				shellQuads.push(quad);
			}
		}
		const solidBuffers = buildBuffers(solidQuads, useUint32);
		const shellBuffers = buildBuffers(shellQuads, useUint32);
		solid.positions = solidBuffers.positions;
		solid.colors = solidBuffers.colors;
		solid.indices = solidBuffers.indices;
		solid.count = solidBuffers.count;
		shell.positions = shellBuffers.positions;
		shell.colors = shellBuffers.colors;
		shell.indices = shellBuffers.indices;
		shell.count = shellBuffers.count;
		render();
	}
	function resize(): void {
		const size = getSize();
		const pixelRatio = Math.min(window.devicePixelRatio, 2);
		const width = Math.max(1, Math.round(size.width * pixelRatio));
		const height = Math.max(1, Math.round(size.height * pixelRatio));
		canvas.width = width;
		canvas.height = height;
		canvas.style.width = `${Math.max(1, size.width).toFixed(0)}px`;
		canvas.style.height = `${Math.max(1, size.height).toFixed(0)}px`;
		render();
	}
	function dispose(): void {
		gl.deleteBuffer(positionBuffer);
		gl.deleteBuffer(colorBuffer);
		gl.deleteBuffer(indexBuffer);
		gl.deleteProgram(program);
	}
	return {dispose: dispose, resize: resize, update: update};
}
export {createWebglRenderer};
export type {WebGLRendererController};
