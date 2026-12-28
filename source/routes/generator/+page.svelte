<script lang="ts">
	import {goto} from "$app/navigation";
	import {resolve} from "$app/paths";
	import {page} from "$app/state";
	import {core_} from "../../core/module.ts";
	import type {PageProps} from "./$types.d.ts";
	import {untrack} from "svelte";
	import {SvelteURLSearchParams} from "svelte/reactivity";
	interface MutableGeneratorState {
		fairChromaSamples: number;
		fairHueSamples: number;
		fairLightnessSamples: number;
		method: core_.types_.GeneratorMethod;
		oklchChromaSamples: number;
		oklchHueSamples: number;
		oklchLightnessSamples: number;
		target: core_.types_.GeneratorTarget;
	}
	type NumericGeneratorField =
		| `fairChromaSamples`
		| `fairHueSamples`
		| `fairLightnessSamples`
		| `oklchChromaSamples`
		| `oklchHueSamples`
		| `oklchLightnessSamples`;
	interface SliderDefinition {
		readonly field: NumericGeneratorField;
		readonly label: string;
		readonly max: number;
		readonly min: number;
		readonly name: string;
		readonly value: number;
	}
	const cssLimits = {chroma: 24, hue: 16, lightness: 24} as const;
	const props: PageProps = $props();
	function cloneState(
		source: core_.params_.GeneratorPageState,
	): MutableGeneratorState {
		return {
			fairChromaSamples: source.fairChromaSamples,
			fairHueSamples: source.fairHueSamples,
			fairLightnessSamples: source.fairLightnessSamples,
			method: source.method,
			oklchChromaSamples: source.oklchChromaSamples,
			oklchHueSamples: source.oklchHueSamples,
			oklchLightnessSamples: source.oklchLightnessSamples,
			target: source.target,
		};
	}
	let generatorState = $state<MutableGeneratorState>(
		untrack(() => {
			return cloneState(props.data);
		}),
	);
	let copyMessage = $state(``);
	$effect((): void => {
		const data = props.data;
		generatorState = cloneState(data);
	});
	const generated = $derived(
		core_.standalone_.generateGeneratorCode(generatorState),
	);
	const generatedSizeKb = $derived(
		(new TextEncoder().encode(generated).length / 1024).toFixed(1),
	);
	function getOutputTitle(target: core_.types_.GeneratorTarget): string {
		if (target === `css`) {
			return `Generated CSS function`;
		}
		if (target === `ts`) {
			return `Generated TypeScript`;
		}
		return `Generated JavaScript`;
	}
	const outputTitle = $derived(getOutputTitle(generatorState.target));
	function fairSliders(): readonly SliderDefinition[] {
		const isCss = generatorState.target === `css`;
		return [
			{
				field: `fairHueSamples`,
				label: `FairLCH hue samples (wrapped)`,
				max: isCss ? cssLimits.hue : 128,
				min: 4,
				name: `fh`,
				value: generatorState.fairHueSamples,
			},
			{
				field: `fairLightnessSamples`,
				label: `FairLCH lightness samples (0–1)`,
				max: isCss ? cssLimits.lightness : 192,
				min: 4,
				name: `fl`,
				value: generatorState.fairLightnessSamples,
			},
			{
				field: `fairChromaSamples`,
				label: `FairLCH chroma samples`,
				max: isCss ? cssLimits.chroma : 128,
				min: 4,
				name: `fc`,
				value: generatorState.fairChromaSamples,
			},
		];
	}
	function oklchSliders(): readonly SliderDefinition[] {
		return [
			{
				field: `oklchHueSamples`,
				label: `OKLCH hue samples (wrapped)`,
				max: 128,
				min: 4,
				name: `oh`,
				value: generatorState.oklchHueSamples,
			},
			{
				field: `oklchLightnessSamples`,
				label: `OKLCH lightness samples (0–1)`,
				max: 192,
				min: 4,
				name: `ol`,
				value: generatorState.oklchLightnessSamples,
			},
			{
				field: `oklchChromaSamples`,
				label: `OKLCH chroma samples`,
				max: 128,
				min: 4,
				name: `oc`,
				value: generatorState.oklchChromaSamples,
			},
		];
	}
	function syncUrl(): void {
		const params = new SvelteURLSearchParams();
		params.set(`target`, generatorState.target);
		params.set(`method`, generatorState.method);
		params.set(`fh`, Math.round(generatorState.fairHueSamples).toString(10));
		params.set(
			`fl`,
			Math.round(generatorState.fairLightnessSamples).toString(10),
		);
		params.set(`fc`, Math.round(generatorState.fairChromaSamples).toString(10));
		params.set(`oh`, Math.round(generatorState.oklchHueSamples).toString(10));
		params.set(
			`ol`,
			Math.round(generatorState.oklchLightnessSamples).toString(10),
		);
		params.set(
			`oc`,
			Math.round(generatorState.oklchChromaSamples).toString(10),
		);
		const target = resolve(`/generator?${params.toString()}`);
		goto(target, {
			replace: true,
			reset: false,
			shallow: true,
			state: page.state,
		});
	}
	function clampCssSamples(): void {
		if (generatorState.target !== `css`) {
			return;
		}
		generatorState.fairHueSamples = Math.min(
			generatorState.fairHueSamples,
			cssLimits.hue,
		);
		generatorState.fairLightnessSamples = Math.min(
			generatorState.fairLightnessSamples,
			cssLimits.lightness,
		);
		generatorState.fairChromaSamples = Math.min(
			generatorState.fairChromaSamples,
			cssLimits.chroma,
		);
	}
	function handleSubmit(event: SubmitEvent): void {
		event.preventDefault();
		const submitter = event.submitter;
		if (submitter instanceof HTMLButtonElement) {
			if (submitter.name === `target`) {
				if (
					submitter.value === `css`
					|| submitter.value === `js`
					|| submitter.value === `ts`
				) {
					generatorState.target = submitter.value;
					clampCssSamples();
				}
			} else if (submitter.name === `method`) {
				if (
					submitter.value === `formula`
					|| submitter.value === `interpolation`
				) {
					generatorState.method = submitter.value;
				}
			}
		}
		syncUrl();
	}
	async function handleCopy(): Promise<void> {
		try {
			await navigator.clipboard.writeText(generated);
			copyMessage = `Copied generated code to clipboard.`;
		} catch {
			copyMessage = `Clipboard is not available; select and copy the text below.`;
		}
	}
	function handleNumberChange(
		field: NumericGeneratorField,
		value: number,
	): void {
		generatorState[field] = value;
		syncUrl();
	}
</script>

<svelte:head>
	<title>FairLCH · CSS function generator</title>
	<meta
		content="Generate a native CSS @function implementation of FairLCH, or a standalone JavaScript and TypeScript module."
		name="description" />
</svelte:head>

<h1>CSS function generator</h1>
<p class="intro">
	Generate a native CSS <code>@function --fairlch(L, C, H, alpha)</code> that returns
	an OKLCH color. Choose the target and method: interpolation uses piecewise-linear
	tables similar to the JavaScript/TypeScript target, while the formula method uses
	fitted analytic curves and numerical solvers. JavaScript and TypeScript targets
	use the standalone interpolation module.
</p>

<div class="layout">
	<form
		action={resolve(`/generator`)}
		class="controls"
		method="get"
		onsubmit={handleSubmit}>
		<fieldset class="control-group">
			<legend class="control-legend">Target</legend>
			<div class="option-field">
				<span class="option-heading">Output target</span>
				<div
					aria-label="Output target"
					class="option-group"
					role="group">
					<button
						aria-pressed={generatorState.target === `css`}
						class="option-button"
						class:active={generatorState.target === `css`}
						name="target"
						type="submit"
						value="css">CSS function</button>
					<button
						aria-pressed={generatorState.target === `js`}
						class="option-button"
						class:active={generatorState.target === `js`}
						name="target"
						type="submit"
						value="js">JavaScript</button>
					<button
						aria-pressed={generatorState.target === `ts`}
						class="option-button"
						class:active={generatorState.target === `ts`}
						name="target"
						type="submit"
						value="ts">TypeScript</button>
				</div>
			</div>
		</fieldset>

		<fieldset class="control-group">
			<legend class="control-legend">Method</legend>
			<div class="option-field">
				<span class="option-heading">Implementation</span>
				<div
					aria-label="Implementation method"
					class="option-group"
					role="group">
					<button
						aria-pressed={generatorState.method === `interpolation`}
						class="option-button"
						class:active={generatorState.method === `interpolation`}
						name="method"
						type="submit"
						value="interpolation">Interpolation</button>
					<button
						aria-pressed={generatorState.method === `formula`}
						class="option-button"
						class:active={generatorState.method === `formula`}
						name="method"
						type="submit"
						value="formula">Formula (friend's method)</button>
				</div>
			</div>
			<p class="model-info">
				{#if generatorState.method === `formula`}
					Analytic implementation with fitted lightness/hue curves, gamut
					bisection and a secant chroma solver. No sample tables.
				{:else}
					Piecewise-linear interpolation over precomputed FairLCH ↔ OKLCH
					tables.
				{/if}
			</p>
		</fieldset>

		{#if generatorState.method === `interpolation`}
			<fieldset class="control-group">
				<legend class="control-legend">FairLCH grid → OKLCH cache</legend>
				{#each fairSliders() as slider (slider.name)}
					<label>
						{slider.label} ({Math.round(slider.value).toString(10)})
						<output>{Math.round(slider.value).toString(10)}</output>
						<input
							max={slider.max}
							min={slider.min}
							name={slider.name}
							onchange={(event): void => {
								handleNumberChange(
									slider.field,
									event.currentTarget.valueAsNumber,
								);
							}}
							step="1"
							type="range"
							value={slider.value} />
					</label>
				{/each}
			</fieldset>
		{/if}

		{#if generatorState.method === `interpolation` && generatorState.target !== `css`}
			<fieldset class="control-group">
				<legend class="control-legend">OKLCH grid → FairLCH cache</legend>
				{#each oklchSliders() as slider (slider.name)}
					<label>
						{slider.label} ({Math.round(slider.value).toString(10)})
						<output>{Math.round(slider.value).toString(10)}</output>
						<input
							max={slider.max}
							min={slider.min}
							name={slider.name}
							onchange={(event): void => {
								handleNumberChange(
									slider.field,
									event.currentTarget.valueAsNumber,
								);
							}}
							step="1"
							type="range"
							value={slider.value} />
					</label>
				{/each}
			</fieldset>
		{/if}

		<div class="form-actions">
			<button type="submit">Apply / refresh</button>
			<a href={resolve(`/generator`)}>Reset</a>
		</div>
	</form>

	<section class="output-panel">
		<div class="output-header">
			<h2 class="output-title">{outputTitle}</h2>
			<span class="output-meta">{generatedSizeKb} kB</span>
			<button
				onclick={handleCopy}
				type="button">Copy code</button>
			{#if copyMessage.length > 0}
				<span class="copy-message">{copyMessage}</span>
			{/if}
		</div>
		<textarea
			class="code-output"
			readonly
			rows="26"
			spellcheck="false"
			value={generated}></textarea>
	</section>
</div>

<style lang="scss">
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
		gap: 1rem;
		grid-template-columns: 300px minmax(0, 1fr);
	}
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
	.controls {
		display: block flex;
		flex-direction: column;
		gap: 0.8rem;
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
	.model-info {
		color: rgb(255 255 255 / 0.66);
		font-size: 0.78rem;
		margin: 0;
	}
	.form-actions {
		align-items: center;
		display: block flex;
		flex-wrap: wrap;
		gap: 0.85rem;
	}
	.output-panel {
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		min-width: 0;
		padding: 0.85rem;
	}
	.output-header {
		align-items: center;
		display: block flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 0.55rem;
	}
	.output-title {
		font-size: 0.95rem;
		margin: 0;
	}
	.output-meta {
		color: rgb(255 255 255 / 0.6);
		font-size: 0.78rem;
	}
	.copy-message {
		color: rgb(255 255 255 / 0.66);
		font-size: 0.78rem;
	}
	.code-output {
		font-family: ui-monospace, monospace;
		font-size: 0.72rem;
		line-height: 1.35;
		width: 100%;
	}
</style>
