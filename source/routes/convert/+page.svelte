<script lang="ts">
	import {goto} from "$app/navigation";
	import {resolve} from "$app/paths";
	import {page} from "$app/state";
	import {core_} from "../../core/module.ts";
	import type {PageProps} from "./$types.d.ts";
	import {untrack} from "svelte";
	import {SvelteURLSearchParams} from "svelte/reactivity";
	interface MutableConvertState {
		fromC: number;
		fromH: number;
		fromL: number;
		interpolateC1: number;
		interpolateC2: number;
		interpolateH1: number;
		interpolateH2: number;
		interpolateL1: number;
		interpolateL2: number;
		interpolateSteps: number;
		toC: number;
		toH: number;
		toL: number;
	}
	const props: PageProps = $props();
	function cloneState(
		source: core_.params_.ConvertPageState,
	): MutableConvertState {
		return {
			fromC: source.fromC,
			fromH: source.fromH,
			fromL: source.fromL,
			interpolateC1: source.interpolateC1,
			interpolateC2: source.interpolateC2,
			interpolateH1: source.interpolateH1,
			interpolateH2: source.interpolateH2,
			interpolateL1: source.interpolateL1,
			interpolateL2: source.interpolateL2,
			interpolateSteps: source.interpolateSteps,
			toC: source.toC,
			toH: source.toH,
			toL: source.toL,
		};
	}
	let state = $state<MutableConvertState>(
		untrack(() => {
			return cloneState(props.data);
		}),
	);
	$effect((): void => {
		const data = props.data;
		state = cloneState(data);
	});
	function syncUrl(): void {
		const params = new SvelteURLSearchParams();
		params.set(`l`, state.fromL.toFixed(3));
		params.set(`c`, state.fromC.toFixed(3));
		params.set(`h`, state.fromH.toFixed(1));
		params.set(`toL`, state.toL.toFixed(3));
		params.set(`toC`, state.toC.toFixed(3));
		params.set(`toH`, state.toH.toFixed(1));
		params.set(`l1`, state.interpolateL1.toFixed(3));
		params.set(`c1`, state.interpolateC1.toFixed(3));
		params.set(`h1`, state.interpolateH1.toFixed(1));
		params.set(`l2`, state.interpolateL2.toFixed(3));
		params.set(`c2`, state.interpolateC2.toFixed(3));
		params.set(`h2`, state.interpolateH2.toFixed(1));
		params.set(`steps`, Math.round(state.interpolateSteps).toString(10));
		const target = resolve(`/convert?${params.toString()}`);
		goto(target, {
			replace: true,
			reset: false,
			shallow: true,
			state: page.state,
		});
	}
	function handleSubmit(event: SubmitEvent): void {
		event.preventDefault();
		syncUrl();
	}
	const fairLchColor = $derived(
		core_.fairlch_.createFairLCHColor(
			state.fromL,
			state.fromC,
			(state.fromH * Math.PI) / 180,
		),
	);
	const fairLchMax = $derived(
		core_.fairlch_.getTableMaxWebChroma(
			state.fromL,
			(state.fromH * Math.PI) / 180,
			false,
		),
	);
	const fairLchOklch = $derived(
		core_.fairlch_.convertFairLCHToOklchWithTables(fairLchColor, true)
			?? core_.fairlch_.convertFairLCHToOklchWithTables(
				core_.fairlch_.createFairLCHColor(
					state.fromL,
					Math.min(state.fromC, fairLchMax),
					(state.fromH * Math.PI) / 180,
				),
				true,
			),
	);
	const fairLchRgb = $derived(
		fairLchOklch === null ? null : core_.fairlch_.oklchToRgb(fairLchOklch),
	);
	const fairLchCss = $derived(
		fairLchRgb === null ? `rgb(0 0 0)` : core_.fairlch_.rgbToCss(fairLchRgb),
	);
	const fairLchHex = $derived(
		fairLchRgb === null ? `—` : core_.fairlch_.rgbToHex(fairLchRgb),
	);
	const fairLchOklchCss = $derived(
		fairLchOklch === null ? `—` : core_.fairlch_.oklchToCss(fairLchOklch),
	);
	const fairLchGamuts = $derived(
		fairLchOklch === null ?
			[]
		:	core_.fairlch_.gamutsContainingCuloriColor(fairLchOklch),
	);
	const isOutOfRange = $derived(state.fromC > fairLchMax + 1e-5);
	const oklchInput = $derived(
		core_.fairlch_.createOklch(state.toL, state.toC, state.toH),
	);
	const oklchToFair = $derived(
		core_.fairlch_.convertCuloriColorToFairLCHWithTables(oklchInput, true),
	);
	const oklchRgb = $derived(core_.fairlch_.oklchToRgb(oklchInput));
	const oklchCss = $derived(core_.fairlch_.rgbToCss(oklchRgb));
	const oklchHex = $derived(core_.fairlch_.rgbToHex(oklchRgb));
	const oklchGamuts = $derived(
		core_.fairlch_.gamutsContainingCuloriColor(oklchInput),
	);
	const interpolation = $derived.by(() => {
		const from = core_.fairlch_.createFairLCHColor(
			state.interpolateL1,
			state.interpolateC1,
			(state.interpolateH1 * Math.PI) / 180,
		);
		const to = core_.fairlch_.createFairLCHColor(
			state.interpolateL2,
			state.interpolateC2,
			(state.interpolateH2 * Math.PI) / 180,
		);
		const steps = core_.fairlch_.interpolateFairLCHColors(
			from,
			to,
			state.interpolateSteps,
		);
		const items = steps.map((color) => {
			const rgb = core_.fairlch_.fairLCHToRgbWithTables(color, false);
			return {
				chroma: color.chroma,
				css: rgb === null ? `rgb(0 0 0)` : core_.fairlch_.rgbToCss(rgb),
				hueDegrees: (core_.fairlch_.wrapRadians(color.hue) * 180) / Math.PI,
				lightness: color.lightness,
			};
		});
		return {
			gradient: `linear-gradient(to right, ${items
				.map((item) => {
					return item.css;
				})
				.join(`, `)})`,
			items: items,
		};
	});
	function formatGamuts(gamuts: readonly core_.types_.GamutId[]): string {
		if (gamuts.length === 0) {
			return `none (outside checked gamuts)`;
		}
		return gamuts
			.map((gamut) => {
				return gamut.toUpperCase();
			})
			.join(`, `);
	}
</script>

<svelte:head>
	<title>FairLCH · convert &amp; interpolate</title>
	<meta
		content="Convert between FairLCH, OKLCH, sRGB, hex and CSS; inspect gamut membership and interpolate FairLCH colors."
		name="description" />
</svelte:head>

<h1>Convert &amp; interpolate</h1>
<p class="intro">
	FairLCH values are <code>lightness</code> 0–1, <code>chroma</code> (0 is gray;
	1 is safe for every hue at that lightness; values above 1 may not fit every
	hue) and <code>hue</code> in degrees. Gamut membership is checked against sRGB,
	Display-P3 and Rec.2020. Swatch conversions use the fast lookup tables; exact formulas
	are available on the server and in tests.
</p>

<div class="layout">
	<section class="panel">
		<h2 class="panel-title">FairLCH → OKLCH / sRGB / hex</h2>
		<form
			action={resolve(`/convert`)}
			class="panel-form"
			method="get"
			onsubmit={handleSubmit}>
			<svg
				aria-label="FairLCH color swatch"
				class="swatch"
				preserveAspectRatio="none"
				role="img"
				viewBox="0 0 1 1">
				<rect
					fill={fairLchCss}
					height="1"
					width="1" />
			</svg>
			<label>
				Lightness ({state.fromL.toFixed(2)})
				<output>{state.fromL.toFixed(2)}</output>
				<input
					max="1"
					min="0"
					name="l"
					oninput={(event): void => {
						state.fromL = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.005"
					type="range"
					value={state.fromL} />
			</label>
			<label>
				Chroma ({state.fromC.toFixed(2)}; max here {fairLchMax.toFixed(2)})
				<output>{state.fromC.toFixed(2)}</output>
				<input
					max="4"
					min="0"
					name="c"
					oninput={(event): void => {
						state.fromC = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.01"
					type="range"
					value={state.fromC} />
			</label>
			<label>
				Hue ({Math.round(state.fromH).toString(10)}°)
				<output>{Math.round(state.fromH).toString(10)}°</output>
				<input
					max="360"
					min="0"
					name="h"
					oninput={(event): void => {
						state.fromH = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="1"
					type="range"
					value={state.fromH} />
			</label>
			{#if isOutOfRange}
				<p class="warning">
					Chroma {state.fromC.toFixed(2)} is above the representable boundary at this
					lightness and hue; the swatch is clamped to the gamut boundary ({fairLchMax.toFixed(
						2,
					)}).
				</p>
			{/if}
			<dl class="readout">
				<dt class="readout-key">CSS</dt>
				<dd class="readout-value"><code>{fairLchCss}</code></dd>
				<dt class="readout-key">Hex</dt>
				<dd class="readout-value"><code>{fairLchHex}</code></dd>
				<dt class="readout-key">OKLCH</dt>
				<dd class="readout-value"><code>{fairLchOklchCss}</code></dd>
				<dt class="readout-key">Gamuts</dt>
				<dd class="readout-value">{formatGamuts(fairLchGamuts)}</dd>
			</dl>
			<button type="submit">Apply / refresh</button>
		</form>
	</section>

	<section class="panel">
		<h2 class="panel-title">OKLCH → FairLCH</h2>
		<form
			action={resolve(`/convert`)}
			class="panel-form"
			method="get"
			onsubmit={handleSubmit}>
			<svg
				aria-label="OKLCH color swatch"
				class="swatch"
				preserveAspectRatio="none"
				role="img"
				viewBox="0 0 1 1">
				<rect
					fill={oklchCss}
					height="1"
					width="1" />
			</svg>
			<label>
				OKLCH lightness ({state.toL.toFixed(2)})
				<output>{state.toL.toFixed(2)}</output>
				<input
					max="1"
					min="0"
					name="toL"
					oninput={(event): void => {
						state.toL = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.005"
					type="range"
					value={state.toL} />
			</label>
			<label>
				OKLCH chroma ({state.toC.toFixed(3)})
				<output>{state.toC.toFixed(3)}</output>
				<input
					max="0.5"
					min="0"
					name="toC"
					oninput={(event): void => {
						state.toC = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.005"
					type="range"
					value={state.toC} />
			</label>
			<label>
				OKLCH hue ({Math.round(state.toH).toString(10)}°)
				<output>{Math.round(state.toH).toString(10)}°</output>
				<input
					max="360"
					min="0"
					name="toH"
					oninput={(event): void => {
						state.toH = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="1"
					type="range"
					value={state.toH} />
			</label>
			<dl class="readout">
				<dt class="readout-key">FairLCH lightness</dt>
				<dd class="readout-value"
					><code>{oklchToFair.lightness.toFixed(4)}</code></dd>
				<dt class="readout-key">FairLCH chroma</dt>
				<dd class="readout-value"
					><code>{oklchToFair.chroma.toFixed(4)}</code></dd>
				<dt class="readout-key">FairLCH hue</dt>
				<dd class="readout-value">
					<code>
						{(
							(core_.fairlch_.wrapRadians(oklchToFair.hue) * 180)
							/ Math.PI
						).toFixed(2)}°
					</code>
				</dd>
				<dt class="readout-key">CSS</dt>
				<dd class="readout-value"><code>{oklchCss}</code></dd>
				<dt class="readout-key">Hex</dt>
				<dd class="readout-value"><code>{oklchHex}</code></dd>
				<dt class="readout-key">Gamuts</dt>
				<dd class="readout-value">{formatGamuts(oklchGamuts)}</dd>
			</dl>
			<button type="submit">Apply / refresh</button>
		</form>
	</section>
</div>

<section class="panel interpolation-panel">
	<h2 class="panel-title">Interpolate between two FairLCH colors</h2>
	<form
		action={resolve(`/convert`)}
		class="interpolation-form"
		method="get"
		onsubmit={handleSubmit}>
		<fieldset class="interpolation-fieldset">
			<legend class="interpolation-legend">From</legend>
			<label>
				Lightness ({state.interpolateL1.toFixed(2)})
				<input
					max="1"
					min="0"
					name="l1"
					oninput={(event): void => {
						state.interpolateL1 = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.005"
					type="range"
					value={state.interpolateL1} />
			</label>
			<label>
				Chroma ({state.interpolateC1.toFixed(2)})
				<input
					max="2"
					min="0"
					name="c1"
					oninput={(event): void => {
						state.interpolateC1 = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.01"
					type="range"
					value={state.interpolateC1} />
			</label>
			<label>
				Hue ({Math.round(state.interpolateH1).toString(10)}°)
				<input
					max="360"
					min="0"
					name="h1"
					oninput={(event): void => {
						state.interpolateH1 = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="1"
					type="range"
					value={state.interpolateH1} />
			</label>
		</fieldset>
		<fieldset class="interpolation-fieldset">
			<legend class="interpolation-legend">To</legend>
			<label>
				Lightness ({state.interpolateL2.toFixed(2)})
				<input
					max="1"
					min="0"
					name="l2"
					oninput={(event): void => {
						state.interpolateL2 = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.005"
					type="range"
					value={state.interpolateL2} />
			</label>
			<label>
				Chroma ({state.interpolateC2.toFixed(2)})
				<input
					max="2"
					min="0"
					name="c2"
					oninput={(event): void => {
						state.interpolateC2 = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="0.01"
					type="range"
					value={state.interpolateC2} />
			</label>
			<label>
				Hue ({Math.round(state.interpolateH2).toString(10)}°)
				<input
					max="360"
					min="0"
					name="h2"
					oninput={(event): void => {
						state.interpolateH2 = event.currentTarget.valueAsNumber;
						syncUrl();
					}}
					step="1"
					type="range"
					value={state.interpolateH2} />
			</label>
		</fieldset>
		<label class="steps-label">
			Steps ({Math.round(state.interpolateSteps).toString(10)})
			<input
				max="40"
				min="1"
				name="steps"
				oninput={(event): void => {
					state.interpolateSteps = event.currentTarget.valueAsNumber;
					syncUrl();
				}}
				step="1"
				type="range"
				value={state.interpolateSteps} />
		</label>
		<button type="submit">Apply / refresh</button>
	</form>
	<svg
		aria-label="Interpolation gradient"
		class="gradient"
		preserveAspectRatio="none"
		role="img"
		viewBox="0 0 100 10">
		<defs>
			<linearGradient
				id="interpolation-gradient"
				x1="0"
				x2="1"
				y1="0"
				y2="0">
				{#each interpolation.items as item, index (index)}
					<stop
						offset={(
							index / Math.max(1, interpolation.items.length - 1)
						).toFixed(4)}
						stop-color={item.css} />
				{/each}
			</linearGradient>
		</defs>
		<rect
			fill="url(#interpolation-gradient)"
			height="10"
			width="100" />
	</svg>
	<div class="swatches">
		{#each interpolation.items as item, index (index)}
			<div class="swatch-item">
				<svg
					aria-label="Interpolation step {index.toString(10)}"
					class="swatch"
					preserveAspectRatio="none"
					role="img"
					viewBox="0 0 1 1">
					<rect
						fill={item.css}
						height="1"
						width="1" />
				</svg>
				<span>
					{index.toString(10)}: L {item.lightness.toFixed(2)} C {item.chroma.toFixed(
						2,
					)}
					H {item.hueDegrees.toFixed(0)}°
				</span>
			</div>
		{/each}
	</div>
	<h3>CSS gradient</h3>
	<pre class="css-gradient">{interpolation.gradient}</pre>
</section>

<style lang="scss">
	.intro {
		color: rgb(255 255 255 / 0.82);
		max-width: 850px;
	}
	.layout {
		display: block grid;
		gap: 1rem;
		grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
	}
	.panel {
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		padding: 0.85rem;
	}
	.panel-title {
		font-size: 1rem;
	}
	.panel-form {
		display: block flex;
		flex-direction: column;
		gap: 0.65rem;
	}
	.swatch {
		border: 1px solid rgb(255 255 255 / 0.2);
		border-radius: 8px;
		height: 64px;
		width: 100%;
	}
	.warning {
		background: rgb(102 76 24 / 0.45);
		border: 1px solid rgb(207 164 65 / 0.55);
		border-radius: 6px;
		color: rgb(255 235 184);
		font-size: 0.78rem;
		margin: 0;
		padding: 0.45rem 0.55rem;
	}
	.readout {
		display: block grid;
		font-size: 0.8rem;
		gap: 0.3rem 0.6rem;
		grid-template-columns: max-content minmax(0, 1fr);
		margin: 0;
	}
	.readout-key {
		color: rgb(255 255 255 / 0.62);
	}
	.readout-value {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.interpolation-panel {
		margin-top: 1rem;
	}
	.panel .interpolation-form {
		display: block flex;
		flex-wrap: wrap;
		gap: 0.8rem;
	}
	.interpolation-fieldset {
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 8px;
		display: block flex;
		flex: 1 1 250px;
		flex-direction: column;
		gap: 0.5rem;
		margin: 0;
		padding: 0.6rem;
	}
	.interpolation-legend {
		font-size: 0.8rem;
	}
	.steps-label {
		flex: 1 1 160px;
	}
	.gradient {
		border: 1px solid rgb(255 255 255 / 0.2);
		border-radius: 8px;
		height: 48px;
		margin: 0.85rem 0;
	}
	.swatches {
		display: block flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}
	.swatch-item {
		display: block flex;
		flex: 1 1 110px;
		flex-direction: column;
		font-size: 0.65rem;
		gap: 0.2rem;
		min-width: 90px;
		.swatch {
			height: 34px;
		}
	}
	.css-gradient {
		background: rgb(30 30 40);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 6px;
		font-size: 0.72rem;
		overflow: auto;
		padding: 0.5rem;
		white-space: pre-wrap;
	}
</style>
