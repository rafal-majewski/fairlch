<script lang="ts">
	/* eslint-disable svelte/no-inline-styles, svelte/require-optimized-style-attribute */
	import {core_} from "../../core/module.ts";
	import {onMount} from "svelte";
	interface RendererController {
		readonly dispose: () => void;
		readonly resize: () => void;
		readonly update: (
			quads: readonly core_.types_.Quad[],
			camera: core_.types_.CameraState,
		) => void;
	}
	interface Props {
		readonly camera: core_.types_.CameraState;
		readonly config: core_.types_.CylinderGeometryConfig;
		readonly onCameraChange: (camera: core_.types_.CameraState) => void;
		readonly renderer: core_.types_.CylinderRendererId;
	}
	const props: Props = $props();
	let viewerElement: HTMLDivElement | undefined = $state();
	let canvasElement: HTMLCanvasElement | undefined = $state();
	let mounted = $state(false);
	let cssWidth = $state(800);
	let cssHeight = $state(500);
	let renderError = $state<null | string>(null);
	let activeRenderer = $state.raw<null | RendererController>(null);
	let dragging = false;
	let lastPointerX = 0;
	let lastPointerY = 0;
	const geometry = $derived(core_.geometry_.getCylinderGeometry(props.config));
	const needsSvg = $derived(
		props.renderer === `svg`
			|| props.renderer === `three`
			|| props.renderer === `webgl`,
	);
	const svgPolygons = $derived(
		needsSvg ?
			core_.rendering_.getSvgPolygons(geometry, props.camera, 800, 500)
		:	[],
	);
	const cssQuads = $derived(
		props.renderer === `css` ?
			core_.rendering_.getCssQuads(geometry, props.camera, cssWidth, cssHeight)
		:	[],
	);
	function formatCssQuadStyle(quad: core_.types_.CssQuadRender): string {
		return [
			`background:${quad.background}`,
			`clip-path:${quad.clipPath}`,
			`height:${quad.height.toFixed(2)}px`,
			`opacity:${quad.opacity.toFixed(3)}`,
			`transform:${quad.transform}`,
			`width:${quad.width.toFixed(2)}px`,
		].join(`;`);
	}
	function getViewerSize(): {readonly height: number; readonly width: number} {
		if (viewerElement !== undefined) {
			const width = viewerElement.clientWidth;
			const height = viewerElement.clientHeight;
			if (width > 0 && height > 0) {
				return {height: height, width: width};
			}
		}
		return {height: cssHeight, width: cssWidth};
	}
	function updateViewerSize(): void {
		const size = getViewerSize();
		if (size.width !== cssWidth) {
			cssWidth = size.width;
		}
		if (size.height !== cssHeight) {
			cssHeight = size.height;
		}
	}
	function handleResize(): void {
		updateViewerSize();
		if (activeRenderer !== null) {
			activeRenderer.resize();
			activeRenderer.update(geometry, props.camera);
		}
	}
	function clampPitch(pitch: number): number {
		return Math.min(1.5, Math.max(-1.5, pitch));
	}
	function handlePointerDown(event: PointerEvent): void {
		dragging = true;
		lastPointerX = event.clientX;
		lastPointerY = event.clientY;
		if (viewerElement !== undefined) {
			viewerElement.setPointerCapture(event.pointerId);
		}
	}
	function handlePointerMove(event: PointerEvent): void {
		if (!dragging) {
			return;
		}
		const deltaX = event.clientX - lastPointerX;
		const deltaY = event.clientY - lastPointerY;
		lastPointerX = event.clientX;
		lastPointerY = event.clientY;
		const yaw = core_.fairlch_.wrapRadians(props.camera.yaw - deltaX * 0.008);
		const pitch = clampPitch(props.camera.pitch + deltaY * 0.008);
		props.onCameraChange({pitch: pitch, yaw: yaw, zoom: props.camera.zoom});
	}
	function handlePointerUp(event: PointerEvent): void {
		if (!dragging) {
			return;
		}
		dragging = false;
		if (viewerElement !== undefined) {
			viewerElement.releasePointerCapture(event.pointerId);
		}
	}
	function handleWheel(event: WheelEvent): void {
		if (event.cancelable) {
			event.preventDefault();
		}
		const distance = core_.rendering_.zoomToDistance(props.camera.zoom);
		const nextDistance = Math.min(
			8,
			Math.max(1.2, distance * (1 + event.deltaY * 0.001)),
		);
		const zoom = core_.rendering_.distanceToZoom(nextDistance);
		props.onCameraChange({
			pitch: props.camera.pitch,
			yaw: props.camera.yaw,
			zoom: Math.min(1, Math.max(0, zoom)),
		});
	}
	onMount((): (() => void) => {
		mounted = true;
		updateViewerSize();
		return (): void => {
			mounted = false;
		};
	});
	$effect((): (() => void) | undefined => {
		const rendererId = props.renderer;
		const isMounted = mounted;
		const canvas = canvasElement;
		if (
			!isMounted
			|| canvas === undefined
			|| (rendererId !== `three` && rendererId !== `webgl`)
		) {
			return undefined;
		}
		const cancellation = {cancelled: false};
		renderError = null;
		const setup = async (): Promise<void> => {
			try {
				let controller: null | RendererController = null;
				if (rendererId === `three`) {
					const module = await import(`./three-renderer/module.ts`);
					if (cancellation.cancelled) {
						return;
					}
					controller = module.threeRenderer_.createThreeRenderer(
						canvas,
						getViewerSize,
					);
				} else {
					const module = await import(`./webgl-renderer/module.ts`);
					if (cancellation.cancelled) {
						return;
					}
					controller = module.webglRenderer_.createWebglRenderer(
						canvas,
						getViewerSize,
					);
				}
				activeRenderer = controller;
			} catch (error) {
				if (!cancellation.cancelled) {
					renderError =
						error instanceof Error ?
							error.message
						:	`Could not start renderer.`;
				}
			}
		};
		setup().catch((error: unknown): void => {
			renderError =
				error instanceof Error ? error.message : `Could not start renderer.`;
		});
		return (): void => {
			cancellation.cancelled = true;
			if (activeRenderer !== null) {
				activeRenderer.dispose();
				activeRenderer = null;
			}
		};
	});
	$effect((): void => {
		const quads = geometry;
		const camera = props.camera;
		const controller = activeRenderer;
		if (controller !== null) {
			controller.resize();
			controller.update(quads, camera);
		}
	});
</script>

<div
	aria-label="3D FairLCH color cylinder visualization. Drag to rotate and scroll to zoom."
	bind:this={viewerElement}
	class="viewer"
	onpointercancel={handlePointerUp}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onwheel={handleWheel}
	role="img">
	{#if props.renderer === `css`}
		<div class="css-stage">
			{#each cssQuads as quad, index (index)}
				<!-- eslint-disable-next-line svelte/no-inline-styles -->
				<div
					class="css-quad"
					style={formatCssQuadStyle(quad)}></div>
			{/each}
		</div>
	{:else if props.renderer === `svg`}
		<svg
			aria-label="Projected color cylinder"
			class="svg-view"
			preserveAspectRatio="xMidYMid meet"
			role="img"
			viewBox="0 0 800 500">
			<title>Projected color cylinder</title>
			{#each svgPolygons as polygon, index (index)}
				<polygon
					fill={polygon.fill}
					fill-opacity={polygon.opacity}
					points={polygon.points}
					stroke={polygon.fill}
					stroke-opacity={polygon.opacity}
					stroke-width="0.6" />
			{/each}
		</svg>
	{:else}
		<canvas
			bind:this={canvasElement}
			class="canvas-view"></canvas>
		{#if !mounted || renderError !== null}
			<svg
				aria-label="Projected color cylinder fallback"
				class="svg-view fallback-view"
				preserveAspectRatio="xMidYMid meet"
				role="img"
				viewBox="0 0 800 500">
				<title>Projected color cylinder fallback</title>
				{#each svgPolygons as polygon, index (index)}
					<polygon
						fill={polygon.fill}
						fill-opacity={polygon.opacity}
						points={polygon.points}
						stroke={polygon.fill}
						stroke-opacity={polygon.opacity}
						stroke-width="0.6" />
				{/each}
			</svg>
		{/if}
	{/if}
	{#if renderError !== null}
		<p class="error">{renderError}</p>
	{/if}
</div>

<svelte:window onresize={handleResize} />

<style lang="scss">
	.viewer {
		aspect-ratio: 8 / 5;
		background: rgb(27 27 34);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 12px;
		cursor: grab;
		overflow: hidden;
		position: relative;
		touch-action: none;
		user-select: none;
		width: 100%;
		&:active {
			cursor: grabbing;
		}
	}
	.svg-view,
	.canvas-view {
		display: block flow;
		height: 100%;
		width: 100%;
	}
	.fallback-view {
		inset: 0;
		position: absolute;
	}
	.css-stage {
		height: 100%;
		inset: 0;
		position: absolute;
		width: 100%;
	}
	.css-quad {
		left: 0;
		position: absolute;
		top: 0;
	}
	.error {
		background: rgb(107 29 29 / 0.92);
		border-radius: 8px;
		bottom: 12px;
		color: rgb(255 215 215);
		left: 50%;
		margin: 0;
		max-width: 90%;
		padding: 8px 14px;
		position: absolute;
		transform: translateX(-50%);
	}
</style>
