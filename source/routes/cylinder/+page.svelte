<script lang="ts">
	import {goto} from "$app/navigation";
	import {resolve} from "$app/paths";
	import {page} from "$app/state";
	import {core_} from "../../core/module.ts";
	import {ui_} from "../../ui/module.ts";
	import type {PageProps} from "./$types.d.ts";
	import {untrack} from "svelte";
	import {SvelteURLSearchParams} from "svelte/reactivity";
	interface MutableCamera {
		pitch: number;
		yaw: number;
		zoom: number;
	}
	interface MutableConfig {
		bumps: boolean;
		mode: core_.types_.ColorModelId;
		resolution: number;
		shell: boolean;
		slice: core_.types_.CylinderSlice;
		value: number;
	}
	interface MutableState {
		camera: MutableCamera;
		config: MutableConfig;
		maxChroma: number;
		renderer: core_.types_.CylinderRendererId;
	}
	const props: PageProps = $props();
	function cloneState(source: core_.params_.CylinderPageState): MutableState {
		return {
			camera: {
				pitch: source.camera.pitch,
				yaw: source.camera.yaw,
				zoom: source.camera.zoom,
			},
			config: {
				bumps: source.config.bumps,
				mode: source.config.mode,
				resolution: source.config.resolution,
				shell: source.config.shell,
				slice: source.config.slice,
				value: source.config.value,
			},
			maxChroma: source.maxChroma,
			renderer: source.renderer,
		};
	}
	let state = $state<MutableState>(
		untrack(() => {
			return cloneState(props.data);
		}),
	);
	$effect((): void => {
		const data = props.data;
		state = cloneState(data);
	});
	const selectedModel = $derived(
		core_.models_.getColorModelInfo(state.config.mode),
	);
	function serializeParams(): SvelteURLSearchParams {
		const params = new SvelteURLSearchParams();
		params.set(`mode`, state.config.mode);
		params.set(`renderer`, state.renderer);
		params.set(`slice`, state.config.slice);
		params.set(`value`, state.config.value.toFixed(4));
		params.set(`resolution`, Math.round(state.config.resolution).toString(10));
		params.set(`shell`, state.config.shell ? `1` : `0`);
		params.set(`bumps`, state.config.bumps ? `1` : `0`);
		params.set(`yaw`, state.camera.yaw.toFixed(4));
		params.set(`pitch`, state.camera.pitch.toFixed(4));
		params.set(`zoom`, state.camera.zoom.toFixed(4));
		return params;
	}
	function serializeState(): string {
		return serializeParams().toString();
	}
	function hiddenParams(
		excluded: readonly string[],
	): readonly {readonly name: string; readonly value: string}[] {
		const result: {readonly name: string; readonly value: string}[] = [];
		for (const [name, value] of serializeParams().entries()) {
			if (!excluded.includes(name)) {
				result.push({name: name, value: value});
			}
		}
		return result;
	}
	function syncUrl(): void {
		const target = resolve(`/cylinder?${serializeState()}`);
		goto(target, {
			replace: true,
			reset: false,
			shallow: true,
			state: page.state,
		});
	}
	function handleSubmit(event: SubmitEvent): void {
		event.preventDefault();
		const submitter = event.submitter;
		if (submitter instanceof HTMLButtonElement) {
			switch (submitter.name) {
				case `mode`: {
					if (core_.models_.isColorModelId(submitter.value)) {
						state.config.mode = submitter.value;
						state.maxChroma = Math.max(
							1,
							core_.models_.getGlobalMaxWebChroma(submitter.value),
						);
					}
					break;
				}
				case `renderer`: {
					if (core_.params_.isCylinderRendererId(submitter.value)) {
						state.renderer = submitter.value;
					}
					break;
				}
				case `slice`: {
					if (core_.params_.isCylinderSliceId(submitter.value)) {
						state.config.slice = submitter.value;
					}
					break;
				}
				default: {
					break;
				}
			}
		}
		syncUrl();
	}
	function handleCameraChange(camera: core_.types_.CameraState): void {
		state.camera = {pitch: camera.pitch, yaw: camera.yaw, zoom: camera.zoom};
		syncUrl();
	}
	function formatSliceValue(): string {
		switch (state.config.slice) {
			case `chroma`: {
				return state.config.value.toFixed(2);
			}
			case `hue`: {
				return `${Math.round(state.config.value).toString(10)}°`;
			}
			case `lightness`: {
				return `${Math.round(state.config.value * 100).toString(10)}%`;
			}
			case `none`: {
				return `—`;
			}
			default: {
				return `—`;
			}
		}
	}
	function sliceMax(): number {
		switch (state.config.slice) {
			case `chroma`: {
				return state.maxChroma;
			}
			case `hue`: {
				return 360;
			}
			case `lightness`: {
				return 1;
			}
			case `none`: {
				return 1;
			}
			default: {
				return 1;
			}
		}
	}
	function sliceStep(): number {
		switch (state.config.slice) {
			case `chroma`: {
				return 0.01;
			}
			case `hue`: {
				return 1;
			}
			case `lightness`: {
				return 0.01;
			}
			case `none`: {
				return 1;
			}
			default: {
				return 1;
			}
		}
	}
</script>

<svelte:head>
	<title>FairLCH · cylinder explorer</title>
	<meta
		content="Explore FairLCH, OKLCH and HSL color models as a 3D cylinder with chroma > 1 bumps."
		name="description" />
</svelte:head>

<h1>Cylinder explorer</h1>
<p class="intro">
	Every model is shown on the same cylinder: angle is hue, height is lightness
	and radius is chroma. Enabling bumps deforms the outer surface past radius 1
	wherever the model allows chroma greater than 1. Controls are plain GET form
	fields; SVG and CSS views are rendered on the server, while Three.js and WebGL
	render interactively in the browser.
</p>

<div class="layout">
	<div class="viewer-column">
		<ui_.cylinderView_.CylinderView
			camera={state.camera}
			config={state.config}
			onCameraChange={handleCameraChange}
			renderer={state.renderer}></ui_.cylinderView_.CylinderView>
		<p class="hint">
			Drag to rotate · scroll to zoom · camera values are also in the form below
			and survive a page load without JavaScript.
		</p>
		{#if state.renderer === `three` || state.renderer === `webgl`}
			<p class="hint">
				This renderer needs JavaScript. With JavaScript disabled the
				server-rendered SVG projection is shown instead.
			</p>
		{/if}
		{#if state.renderer === `css`}
			<p class="hint">
				The CSS DOM view is generated from projected clip-path polygons and
				works when JavaScript is disabled on dynamic SSR requests.
			</p>
		{/if}
	</div>

	<div class="controls">
		<form
			action={resolve(`/cylinder`)}
			class="control-form"
			method="get"
			onsubmit={handleSubmit}>
			{#each hiddenParams([`renderer`]) as param (param.name)}
				<input
					name={param.name}
					type="hidden"
					value={param.value} />
			{/each}
			<fieldset class="control-group">
				<legend class="control-legend">Renderer</legend>
				<div class="option-field">
					<span class="option-heading">Renderer</span>
					<div
						aria-label="Renderer"
						class="option-group"
						role="group">
						<button
							aria-pressed={state.renderer === `svg`}
							class="option-button"
							class:active={state.renderer === `svg`}
							name="renderer"
							type="submit"
							value="svg">SVG (server)</button>
						<button
							aria-pressed={state.renderer === `css`}
							class="option-button"
							class:active={state.renderer === `css`}
							name="renderer"
							type="submit"
							value="css">CSS (DOM polygons)</button>
						<button
							aria-pressed={state.renderer === `webgl`}
							class="option-button"
							class:active={state.renderer === `webgl`}
							name="renderer"
							type="submit"
							value="webgl">WebGL (raw)</button>
						<button
							aria-pressed={state.renderer === `three`}
							class="option-button"
							class:active={state.renderer === `three`}
							name="renderer"
							type="submit"
							value="three">Three.js</button>
					</div>
				</div>
			</fieldset>
		</form>
		<form
			action={resolve(`/cylinder`)}
			class="control-form"
			method="get"
			onsubmit={handleSubmit}>
			{#each hiddenParams([`mode`]) as param (param.name)}
				<input
					name={param.name}
					type="hidden"
					value={param.value} />
			{/each}
			<fieldset class="control-group">
				<legend class="control-legend">Color model</legend>
				<div class="option-field">
					<span class="option-heading">Model</span>
					<div
						aria-label="Color model"
						class="option-group"
						role="group">
						{#each core_.models_.colorModels as model (model.id)}
							<button
								aria-pressed={state.config.mode === model.id}
								class="option-button"
								class:active={state.config.mode === model.id}
								name="mode"
								type="submit"
								value={model.id}>{model.label}</button>
						{/each}
					</div>
				</div>
				<p class="model-info">
					{selectedModel.description}
				</p>
			</fieldset>
		</form>
		<form
			action={resolve(`/cylinder`)}
			class="control-form"
			method="get"
			onsubmit={handleSubmit}>
			{#each hiddenParams([`slice`, `value`, `shell`]) as param (param.name)}
				<input
					name={param.name}
					type="hidden"
					value={param.value} />
			{/each}
			<fieldset class="control-group">
				<legend class="control-legend">Slice</legend>
				<div class="option-field">
					<span class="option-heading">Slice</span>
					<div
						aria-label="Slice"
						class="option-group"
						role="group">
						<button
							aria-pressed={state.config.slice === `none`}
							class="option-button"
							class:active={state.config.slice === `none`}
							name="slice"
							type="submit"
							value="none">None</button>
						<button
							aria-pressed={state.config.slice === `chroma`}
							class="option-button"
							class:active={state.config.slice === `chroma`}
							name="slice"
							type="submit"
							value="chroma">Chroma surface</button>
						<button
							aria-pressed={state.config.slice === `lightness`}
							class="option-button"
							class:active={state.config.slice === `lightness`}
							name="slice"
							type="submit"
							value="lightness">Lightness disk</button>
						<button
							aria-pressed={state.config.slice === `hue`}
							class="option-button"
							class:active={state.config.slice === `hue`}
							name="slice"
							type="submit"
							value="hue">Hue plane</button>
					</div>
				</div>
				<label>
					Value ({formatSliceValue()})
					<output>{formatSliceValue()}</output>
					<input
						disabled={state.config.slice === `none`}
						max={sliceMax()}
						min="0"
						name="value"
						oninput={(event): void => {
							state.config.value = event.currentTarget.valueAsNumber;
							syncUrl();
						}}
						step={sliceStep()}
						type="range"
						value={state.config.value} />
				</label>
				<label class="checkbox-label">
					<input
						checked={state.config.shell}
						name="shell"
						onchange={(event): void => {
							state.config.shell = event.currentTarget.checked;
							syncUrl();
						}}
						type="checkbox"
						value="1" />
					Show outer shell around slices
				</label>
			</fieldset>
			<div class="form-actions">
				<button type="submit">Apply slice</button>
			</div>
		</form>
		<form
			action={resolve(`/cylinder`)}
			class="control-form"
			method="get"
			onsubmit={handleSubmit}>
			{#each hiddenParams([`bumps`]) as param (param.name)}
				<input
					name={param.name}
					type="hidden"
					value={param.value} />
			{/each}
			<fieldset class="control-group">
				<legend class="control-legend">Chroma &gt; 1 bumps</legend>
				<label class="checkbox-label">
					<input
						checked={state.config.bumps}
						name="bumps"
						onchange={(event): void => {
							state.config.bumps = event.currentTarget.checked;
							syncUrl();
						}}
						type="checkbox"
						value="1" />
					Show chroma above 1 as surface bumps
				</label>
				<p class="model-info">
					The outer radius equals the model's maximum FairLCH chroma at that
					lightness and hue: chroma 1 is radius 1, chroma 1.1 is 10% larger, and
					so on up to the gamut boundary. The model's global chroma bound is {state.maxChroma.toFixed(
						2,
					)}. Chroma slices accept values up to that bound.
				</p>
			</fieldset>
			<div class="form-actions">
				<button type="submit">Apply bumps</button>
			</div>
		</form>
		<form
			action={resolve(`/cylinder`)}
			class="control-form"
			method="get"
			onsubmit={handleSubmit}>
			{#each hiddenParams( [`resolution`, `yaw`, `pitch`, `zoom`] ) as param (param.name)}
				<input
					name={param.name}
					type="hidden"
					value={param.value} />
			{/each}
			<fieldset class="control-group">
				<legend class="control-legend">Mesh &amp; camera</legend>
				<label>
					Resolution ({Math.round(state.config.resolution).toString(10)})
					<output>{Math.round(state.config.resolution).toString(10)}</output>
					<input
						max="96"
						min="8"
						name="resolution"
						oninput={(event): void => {
							state.config.resolution = event.currentTarget.valueAsNumber;
							syncUrl();
						}}
						step="1"
						type="range"
						value={state.config.resolution} />
				</label>
				<label>
					Rotate yaw ({Math.round((state.camera.yaw * 180) / Math.PI).toString(
						10,
					)}°)
					<output>
						{Math.round((state.camera.yaw * 180) / Math.PI).toString(10)}°
					</output>
					<input
						max={2 * Math.PI}
						min="0"
						name="yaw"
						oninput={(event): void => {
							state.camera.yaw = event.currentTarget.valueAsNumber;
							syncUrl();
						}}
						step="0.01"
						type="range"
						value={state.camera.yaw} />
				</label>
				<label>
					Tilt pitch ({Math.round(
						(state.camera.pitch * 180) / Math.PI,
					).toString(10)}°)
					<output>
						{Math.round((state.camera.pitch * 180) / Math.PI).toString(10)}°
					</output>
					<input
						max="1.5"
						min="-1.5"
						name="pitch"
						oninput={(event): void => {
							state.camera.pitch = event.currentTarget.valueAsNumber;
							syncUrl();
						}}
						step="0.01"
						type="range"
						value={state.camera.pitch} />
				</label>
				<label>
					Zoom ({Math.round(state.camera.zoom * 100).toString(10)}%)
					<output>
						{Math.round(state.camera.zoom * 100).toString(10)}%
					</output>
					<input
						max="1"
						min="0"
						name="zoom"
						oninput={(event): void => {
							state.camera.zoom = event.currentTarget.valueAsNumber;
							syncUrl();
						}}
						step="0.01"
						type="range"
						value={state.camera.zoom} />
				</label>
			</fieldset>
			<div class="form-actions">
				<button type="submit">Apply / refresh</button>
				<a href={resolve(`/cylinder`)}>Reset</a>
			</div>
		</form>
	</div>
</div>

<style lang="scss">
	.option-field {
		display: block flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.option-heading {
		color: rgb(255 255 255 / 0.82);
		font-size: 0.78rem;
	}
	.option-group {
		display: block flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.option-button {
		background: rgb(30 30 40);
		border: 1px solid rgb(255 255 255 / 0.16);
		border-radius: 6px;
		color: rgb(238 238 244);
		cursor: pointer;
		font-size: 0.76rem;
		padding: 0.3rem 0.5rem;
		text-align: left;
	}
	.option-button:hover {
		background: rgb(42 42 58);
	}
	.option-button.active {
		background: rgb(58 116 196);
		border-color: rgb(128 178 247);
		color: rgb(255 255 255);
	}
	.intro {
		color: rgb(255 255 255 / 0.82);
		max-width: 850px;
	}
	.layout {
		@media (width < 900px) {
			grid-template-columns: minmax(0, 1fr);
		}
		align-items: start;
		display: block grid;
		gap: 1.25rem;
		grid-template-columns: minmax(0, 1fr) 320px;
	}
	.viewer-column {
		min-width: 0;
	}
	.hint {
		color: rgb(255 255 255 / 0.56);
		font-size: 0.8rem;
		margin: 0.45rem 0 0;
	}
	.controls {
		display: block flex;
		flex-direction: column;
		gap: 0.8rem;
	}
	.control-form {
		display: block flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	.control-group {
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		display: block flex;
		flex-direction: column;
		gap: 0.65rem;
		margin: 0;
		padding: 0.7rem 0.85rem 0.85rem;
	}
	.control-legend {
		color: rgb(255 255 255 / 0.85);
		font-size: 0.82rem;
		font-weight: 600;
		padding: 0 0.3rem;
	}
	.checkbox-label {
		align-items: center;
		flex-direction: row;
		gap: 0.45rem;
	}
	.model-info {
		color: rgb(255 255 255 / 0.66);
		font-size: 0.78rem;
		margin: 0;
	}
	.form-actions {
		align-items: center;
		display: block flex;
		gap: 0.85rem;
	}
</style>
