<script lang="ts">
	import {goto} from "$app/navigation";
	import {resolve} from "$app/paths";
	import {page} from "$app/state";
	import {core_} from "../../core/module.ts";
	import type {PageProps} from "./$types.d.ts";
	import {untrack} from "svelte";
	import {SvelteURLSearchParams} from "svelte/reactivity";
	interface MutableCompareState {
		chromaSteps: number;
		hueDegrees: number;
		lightnessSteps: number;
		model: core_.types_.ColorModelId;
	}
	const props: PageProps = $props();
	function cloneState(
		source: core_.params_.ComparePageState,
	): MutableCompareState {
		return {
			chromaSteps: source.chromaSteps,
			hueDegrees: source.hueDegrees,
			lightnessSteps: source.lightnessSteps,
			model: source.model,
		};
	}
	let state = $state<MutableCompareState>(
		untrack(() => {
			return cloneState(props.data);
		}),
	);
	$effect((): void => {
		const data = props.data;
		state = cloneState(data);
	});
	const selectedModel = $derived(core_.models_.getColorModelInfo(state.model));
	const grid = $derived(core_.tables_.createComparisonGrid(state));
	function syncUrl(): void {
		const params = new SvelteURLSearchParams();
		params.set(`model`, state.model);
		params.set(`hue`, state.hueDegrees.toFixed(1));
		params.set(`lightnessSteps`, Math.round(state.lightnessSteps).toString(10));
		params.set(`chromaSteps`, Math.round(state.chromaSteps).toString(10));
		const target = resolve(`/compare?${params.toString()}`);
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
			state.model = submitter.value;
		}
		syncUrl();
	}
	function formatCellTitle(
		lightness: number,
		chroma: number | undefined,
	): string {
		return `Lightness ${lightness.toFixed(2)}, chroma ${(chroma ?? 0).toFixed(2)}`;
	}
</script>

<svelte:head>
	<title>FairLCH · compare color models</title>
	<meta
		content="Compare FairLCH with OKLCH and HSL on lightness × chroma color grids."
		name="description" />
</svelte:head>

<h1>Compare color models</h1>
<p class="intro">
	Rows are FairLCH lightness from 0 to 1 and columns are chroma from 0 to 1 for
	the chosen hue. Switch the model to compare FairLCH exact, the precomputed
	lookup mapping, OKLCH local/global chroma scaling and hue-aligned HSL.
</p>

<div class="layout">
	<form
		action={resolve(`/compare`)}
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
						aria-pressed={state.model === model.id}
						class="option-button"
						class:active={state.model === model.id}
						name="model"
						type="submit"
						value={model.id}>{model.label}</button>
				{/each}
			</div>
		</div>
		<label>
			Hue ({Math.round(state.hueDegrees).toString(10)}°)
			<output>{Math.round(state.hueDegrees).toString(10)}°</output>
			<input
				max="360"
				min="0"
				name="hue"
				oninput={(event): void => {
					state.hueDegrees = event.currentTarget.valueAsNumber;
					syncUrl();
				}}
				step="1"
				type="range"
				value={state.hueDegrees} />
		</label>
		<label>
			Lightness rows ({Math.round(state.lightnessSteps).toString(10)})
			<output>{Math.round(state.lightnessSteps).toString(10)}</output>
			<input
				max="41"
				min="2"
				name="lightnessSteps"
				oninput={(event): void => {
					state.lightnessSteps = event.currentTarget.valueAsNumber;
					syncUrl();
				}}
				step="1"
				type="range"
				value={state.lightnessSteps} />
		</label>
		<label>
			Chroma columns ({Math.round(state.chromaSteps).toString(10)})
			<output>{Math.round(state.chromaSteps).toString(10)}</output>
			<input
				max="41"
				min="2"
				name="chromaSteps"
				oninput={(event): void => {
					state.chromaSteps = event.currentTarget.valueAsNumber;
					syncUrl();
				}}
				step="1"
				type="range"
				value={state.chromaSteps} />
		</label>
		<div class="actions">
			<button type="submit">Apply / refresh</button>
			<a href={resolve(`/compare`)}>Reset</a>
		</div>
		<p class="model-info">{selectedModel.description}</p>
	</form>

	<div class="table-wrap">
		<table class="color-grid">
			<caption class="grid-caption">
				{selectedModel.label}, hue {Math.round(state.hueDegrees).toString(10)}°:
				lightness rows × chroma columns
			</caption>
			<thead>
				<tr>
					<th
						class="grid-header"
						scope="col">L \ C</th>
					{#each grid.chromas as chroma (chroma)}
						<th
							class="grid-header"
							scope="col">{chroma.toFixed(2)}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each grid.rows as row (row.lightness)}
					<tr>
						<th
							class="grid-header"
							scope="row">{row.lightness.toFixed(2)}</th>
						{#each row.cells as cell, index (index)}
							<td
								class="grid-cell"
								title={formatCellTitle(row.lightness, grid.chromas[index])}>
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
								<span class="cell-label">
									{cell === null ? `out of gamut` : ``}
								</span>
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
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
		@media (width < 850px) {
			grid-template-columns: minmax(0, 1fr);
		}
		align-items: start;
		display: block grid;
		gap: 1rem;
		grid-template-columns: 280px minmax(0, 1fr);
	}
	.controls {
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		display: block flex;
		flex-direction: column;
		gap: 0.7rem;
		padding: 0.85rem;
	}
	.actions {
		align-items: center;
		display: block flex;
		gap: 0.75rem;
	}
	.model-info {
		color: rgb(255 255 255 / 0.66);
		font-size: 0.78rem;
		margin: 0;
	}
	.table-wrap {
		background: rgb(255 255 255 / 0.03);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		max-width: 100%;
		overflow: auto;
		padding: 0.6rem;
	}
	.color-grid {
		border-collapse: collapse;
		font-size: 0.65rem;
		.grid-header {
			color: rgb(255 255 255 / 0.65);
			font-weight: 500;
			padding: 2px;
			white-space: nowrap;
		}
		.grid-caption {
			color: rgb(255 255 255 / 0.75);
			font-size: 0.78rem;
			margin-bottom: 0.5rem;
			text-align: left;
		}
		.grid-cell {
			border: 1px solid rgb(0 0 0 / 0.2);
			height: 20px;
			min-width: 20px;
			padding: 0;
			width: 20px;
		}
		.cell-swatch {
			display: block flow;
			height: 20px;
			width: 20px;
		}
		.cell-label {
			clip-path: inset(50%);
			height: 1px;
			overflow: hidden;
			position: absolute;
			white-space: nowrap;
			width: 1px;
		}
	}
</style>
