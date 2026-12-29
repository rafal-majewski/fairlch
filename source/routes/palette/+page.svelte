<script lang="ts">
	import {goto} from "$app/navigation";
	import {resolve} from "$app/paths";
	import {page} from "$app/state";
	import {core_} from "../../core/module.ts";
	import type {PageProps} from "./$types.d.ts";
	import {untrack} from "svelte";
	import {SvelteURLSearchParams} from "svelte/reactivity";
	interface MutablePaletteState {
		chromaSteps: number;
		hueOffsetDegrees: number;
		hues: number;
		lightnessSteps: number;
		model: core_.types_.ColorModelId;
	}
	const props: PageProps = $props();
	function cloneState(
		source: core_.params_.PalettePageState,
	): MutablePaletteState {
		return {
			chromaSteps: source.chromaSteps,
			hueOffsetDegrees: source.hueOffsetDegrees,
			hues: source.hues,
			lightnessSteps: source.lightnessSteps,
			model: source.model,
		};
	}
	let paletteState = $state<MutablePaletteState>(
		untrack(() => {
			return cloneState(props.data);
		}),
	);
	let copyMessage = $state(``);
	$effect((): void => {
		const data = props.data;
		paletteState = cloneState(data);
	});
	const selectedModel = $derived(
		core_.models_.getColorModelInfo(paletteState.model),
	);
	const palette = $derived(core_.tables_.createPalette(paletteState));
	function syncUrl(): void {
		const params = new SvelteURLSearchParams();
		params.set(`model`, paletteState.model);
		params.set(`hues`, Math.round(paletteState.hues).toString(10));
		params.set(
			`lightnesses`,
			Math.round(paletteState.lightnessSteps).toString(10),
		);
		params.set(`chromas`, Math.round(paletteState.chromaSteps).toString(10));
		params.set(`hueOffset`, paletteState.hueOffsetDegrees.toFixed(2));
		const target = resolve(`/palette?${params.toString()}`);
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
		if (
			submitter instanceof HTMLButtonElement
			&& submitter.name === `model`
			&& core_.models_.isColorModelId(submitter.value)
		) {
			paletteState.model = submitter.value;
		}
		syncUrl();
	}
	async function handleCopy(): Promise<void> {
		try {
			await navigator.clipboard.writeText(palette.cssVariables);
			copyMessage = `Copied CSS variables to clipboard.`;
		} catch {
			copyMessage = `Clipboard is not available; select and copy the text below.`;
		}
	}
	function formatHue(hueDegrees: number): string {
		return `${Math.round(hueDegrees).toString(10)}°`;
	}
	function formatDistance(distance: null | number | undefined): string {
		return distance === null || distance === undefined ?
				`—`
			:	distance.toFixed(1);
	}
</script>

<svelte:head>
	<title>FairLCH · palette generator</title>
	<meta
		content="Generate FairLCH, OKLCH or HSL palettes and CSS custom properties."
		name="description" />
</svelte:head>

<h1>Palette generator</h1>
<p class="intro">
	Generate evenly spaced hues, lightness levels and chroma levels. Each table
	shows lightness rows against chroma columns; numbers between cells show the
	CIEDE2000 difference between every pair of neighboring colors, vertically and
	horizontally. Columns up to chroma 1 are safe for every hue at that lightness;
	after the divider, unsafe columns above 1 may be unavailable for some hues and
	lightnesses. Between hue tables, the CIEDE2000 difference between adjacent
	hues is shown on the FairLCH reference ring, wrapping around the hue circle.
	The CSS textarea contains custom properties for the whole palette.
</p>

<form
	action={resolve(`/palette`)}
	class="controls"
	method="get"
	onsubmit={handleSubmit}>
	<div class="option-field">
		<span class="option-heading">Color model</span>
		<div
			aria-label="Color model"
			class="option-group"
			role="group">
			{#each core_.models_.colorModels as model (model.id)}
				<button
					aria-pressed={paletteState.model === model.id}
					class="option-button"
					class:active={paletteState.model === model.id}
					name="model"
					type="submit"
					value={model.id}>{model.label}</button>
			{/each}
		</div>
	</div>
	<label class="control-label">
		Hues ({Math.round(paletteState.hues).toString(10)})
		<output>{Math.round(paletteState.hues).toString(10)}</output>
		<input
			max="12"
			min="1"
			name="hues"
			oninput={(event): void => {
				paletteState.hues = event.currentTarget.valueAsNumber;
				syncUrl();
			}}
			step="1"
			type="range"
			value={paletteState.hues} />
	</label>
	<label class="control-label">
		Lightnesses ({Math.round(paletteState.lightnessSteps).toString(10)})
		<output>{Math.round(paletteState.lightnessSteps).toString(10)}</output>
		<input
			max="36"
			min="1"
			name="lightnesses"
			oninput={(event): void => {
				paletteState.lightnessSteps = event.currentTarget.valueAsNumber;
				syncUrl();
			}}
			step="1"
			type="range"
			value={paletteState.lightnessSteps} />
	</label>
	<label class="control-label">
		Chromas ({Math.round(paletteState.chromaSteps).toString(10)})
		<output>{Math.round(paletteState.chromaSteps).toString(10)}</output>
		<input
			max="12"
			min="1"
			name="chromas"
			oninput={(event): void => {
				paletteState.chromaSteps = event.currentTarget.valueAsNumber;
				syncUrl();
			}}
			step="1"
			type="range"
			value={paletteState.chromaSteps} />
	</label>
	<label class="control-label">
		Hue offset ({paletteState.hueOffsetDegrees.toFixed(1)}°)
		<output>{paletteState.hueOffsetDegrees.toFixed(1)}°</output>
		<input
			max="360"
			min="0"
			name="hueOffset"
			oninput={(event): void => {
				paletteState.hueOffsetDegrees = event.currentTarget.valueAsNumber;
				syncUrl();
			}}
			step="0.1"
			type="range"
			value={paletteState.hueOffsetDegrees} />
	</label>
	<div class="actions">
		<button type="submit">Apply / refresh</button>
		<a href={resolve(`/palette`)}>Reset</a>
	</div>
	<p class="model-info">{selectedModel.description}</p>
</form>

<div class="sections">
	{#each palette.sections as section, hueIndex (hueIndex)}
		<section class="palette-section">
			<h2 class="palette-title">
				Hue {hueIndex.toString(10)} · {formatHue(section.hueDegrees)}
			</h2>
			<div class="table-wrap">
				<table class="palette-grid">
					<thead>
						<tr>
							<th
								class="palette-header"
								scope="col">L \ C</th>
							{#each palette.chromas as chroma, chromaIndex (chromaIndex)}
								<th
									class="palette-header"
									scope="col">{chroma.toFixed(2)}</th>
								{#if chromaIndex < palette.chromas.length - 1}
									<th
										class="palette-header distance-header"
										scope="col"
										title="CIEDE2000 between adjacent chroma columns">ΔE</th>
								{/if}
							{/each}
							{#if palette.unsafeChromas.length > 0}
								<th
									class="palette-header distance-header chroma-divider"
									scope="col"
									title="CIEDE2000 across the safe / unsafe chroma boundary"
									>ΔE</th>
								{#each palette.unsafeChromas as chroma, chromaIndex (chromaIndex)}
									<th
										class="palette-header unsafe-header"
										scope="col"
										title="Unsafe chroma: may not exist for all hues and lightnesses"
										>{chroma.toFixed(2)}</th>
									{#if chromaIndex < palette.unsafeChromas.length - 1}
										<th
											class="palette-header distance-header"
											scope="col"
											title="CIEDE2000 between adjacent unsafe chroma columns"
											>ΔE</th>
									{/if}
								{/each}
							{/if}
						</tr>
					</thead>
					<tbody>
						{#each section.rows as row, lightnessIndex (lightnessIndex)}
							<tr>
								<th
									class="palette-header"
									scope="row">{row.lightness.toFixed(2)}</th>
								{#each row.cells as cell, chromaIndex (chromaIndex)}
									<td class="palette-cell">
										<svg
											aria-hidden="true"
											class="cell-swatch"
											preserveAspectRatio="none"
											viewBox="0 0 1 1">
											<rect
												fill={cell ?? `rgb(255 255 255 / 0.04)`}
												height="1"
												width="1" />
										</svg>
									</td>
									{#if chromaIndex < palette.chromas.length - 1}
										<td
											class="distance-cell horizontal-distance-cell"
											title="CIEDE2000 between adjacent chroma columns">
											{formatDistance(
												section.horizontalDistances[lightnessIndex]?.[
													chromaIndex
												],
											)}
										</td>
									{/if}
								{/each}
								{#if palette.unsafeChromas.length > 0}
									<td
										class="distance-cell horizontal-distance-cell chroma-divider"
										title="CIEDE2000 across the safe / unsafe chroma boundary">
										{formatDistance(
											section.crossHorizontalDistances[lightnessIndex],
										)}
									</td>
									{#each row.unsafeCells as cell, chromaIndex (chromaIndex)}
										<td
											class="palette-cell"
											title={cell === null ?
												`Unavailable for this hue and lightness`
											:	undefined}>
											<svg
												aria-hidden="true"
												class="cell-swatch"
												preserveAspectRatio="none"
												viewBox="0 0 1 1">
												<rect
													fill={cell ?? `rgb(255 255 255 / 0.04)`}
													height="1"
													width="1" />
											</svg>
										</td>
										{#if chromaIndex < palette.unsafeChromas.length - 1}
											<td
												class="distance-cell horizontal-distance-cell"
												title="CIEDE2000 between adjacent unsafe chroma columns">
												{formatDistance(
													section.unsafeHorizontalDistances[lightnessIndex]?.[
														chromaIndex
													],
												)}
											</td>
										{/if}
									{/each}
								{/if}
							</tr>
							{#if lightnessIndex < section.rows.length - 1}
								<tr class="distance-row">
									<th
										class="palette-header distance-header"
										scope="row"
										title="CIEDE2000 between adjacent lightness rows">ΔE</th>
									{#each palette.chromas as chroma, chromaIndex (chromaIndex)}
										<td
											class="distance-cell"
											title="CIEDE2000 between adjacent lightness rows">
											{formatDistance(
												section.verticalDistances[lightnessIndex]?.[
													chromaIndex
												],
											)}
										</td>
										{#if chromaIndex < palette.chromas.length - 1}
											<td
												aria-hidden="true"
												class="distance-cell"></td>
										{/if}
									{/each}
									{#if palette.unsafeChromas.length > 0}
										<td
											aria-hidden="true"
											class="distance-cell chroma-divider"></td>
										{#each palette.unsafeChromas as chroma, chromaIndex (chromaIndex)}
											<td
												class="distance-cell"
												title="CIEDE2000 between adjacent lightness rows">
												{formatDistance(
													section.unsafeVerticalDistances[lightnessIndex]?.[
														chromaIndex
													],
												)}
											</td>
											{#if chromaIndex < palette.unsafeChromas.length - 1}
												<td
													aria-hidden="true"
													class="distance-cell"></td>
											{/if}
										{/each}
									{/if}
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		</section>
		{#if palette.sections.length > 1}
			{@const nextHueIndex = (hueIndex + 1) % palette.sections.length}
			{@const nextSection = palette.sections[nextHueIndex]}
			<div
				class="hue-distance"
				title="CIEDE2000 between Hue {hueIndex.toString(10)} · {formatHue(
					section.hueDegrees,
				)} and Hue {nextHueIndex.toString(10)} · {formatHue(
					nextSection?.hueDegrees ?? 0,
				)} on the FairLCH reference ring">
				<span>ΔE</span>
				<span class="hue-distance-value">
					{formatDistance(section.referenceHueDistance)}
				</span>
			</div>
		{/if}
	{/each}
</div>

<section class="css-output">
	<div class="css-header">
		<h2 class="css-output-title">CSS custom properties</h2>
		<button
			onclick={handleCopy}
			type="button">Copy CSS</button>
		{#if copyMessage.length > 0}
			<span class="copy-message">{copyMessage}</span>
		{/if}
	</div>
	<textarea
		class="css-textarea"
		readonly
		rows="12"
		spellcheck="false"
		value={palette.cssVariables}></textarea>
</section>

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
	.controls {
		align-items: end;
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		display: block flex;
		flex-wrap: wrap;
		gap: 0.85rem;
		margin-bottom: 1.2rem;
		padding: 0.85rem;
		.control-label {
			min-width: 145px;
		}
	}
	.actions {
		align-items: center;
		display: block flex;
		gap: 0.75rem;
	}
	.model-info {
		color: rgb(255 255 255 / 0.66);
		flex-basis: 100%;
		font-size: 0.78rem;
		margin: 0;
	}
	.sections {
		display: block flex;
		flex-wrap: wrap;
		gap: 1.2rem;
	}
	.palette-section {
		background: rgb(255 255 255 / 0.03);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		max-width: 100%;
		padding: 0.75rem;
	}
	.palette-title {
		color: rgb(255 255 255 / 0.8);
		font-size: 0.85rem;
		margin-bottom: 0.5rem;
	}
	.table-wrap {
		max-width: 100%;
		overflow: auto;
	}
	.palette-grid {
		border-collapse: collapse;
		font-size: 0.62rem;
		.palette-header {
			color: rgb(255 255 255 / 0.62);
			font-weight: 400;
			padding: 2px;
			text-align: center;
		}
		.palette-cell {
			background-clip: padding-box;
			border: 1px solid rgb(0 0 0 / 0.06);
			height: 24px;
			padding: 0;
			width: 24px;
		}
		.cell-swatch {
			display: block flow;
			height: 24px;
			width: 24px;
		}
		.distance-header {
			font-size: 0.5rem;
			width: 22px;
		}
		.distance-cell {
			border: none;
			color: rgb(255 255 255 / 0.55);
			font-size: 0.52rem;
			height: 12px;
			padding: 0 2px;
			text-align: center;
			white-space: nowrap;
		}
		.horizontal-distance-cell {
			width: 26px;
		}
		.unsafe-header {
			color: rgb(255 204 153 / 0.85);
		}
		.palette-header.chroma-divider,
		.distance-cell.chroma-divider {
			border-left: 2px solid rgb(255 255 255 / 0.34);
		}
		.distance-row .distance-cell {
			height: 12px;
		}
	}
	.hue-distance {
		align-items: center;
		align-self: center;
		color: rgb(255 255 255 / 0.55);
		display: block flex;
		font-size: 0.52rem;
		gap: 0.25rem;
		white-space: nowrap;
	}
	.hue-distance-value {
		color: rgb(255 255 255 / 0.7);
		font-variant-numeric: tabular-nums;
	}
	.css-output {
		margin-top: 1.4rem;
	}
	.css-output-title {
		font-size: 0.95rem;
		margin: 0;
	}
	.css-textarea {
		width: 100%;
	}
	.css-header {
		align-items: center;
		display: block flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 0.5rem;
	}
	.copy-message {
		color: rgb(255 255 255 / 0.66);
		font-size: 0.78rem;
	}
</style>
