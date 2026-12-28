<script lang="ts">
	import {goto} from "$app/navigation";
	import {resolve} from "$app/paths";
	import {page} from "$app/state";
	import {core_} from "../../core/module.ts";
	import type {PageProps} from "./$types.d.ts";
	import {untrack} from "svelte";
	import {SvelteURLSearchParams} from "svelte/reactivity";
	interface MutableGenerateState {
		fairChromaSamples: number;
		fairHueSamples: number;
		fairLightnessSamples: number;
		language: `js` | `ts`;
		oklchChromaSamples: number;
		oklchHueSamples: number;
		oklchLightnessSamples: number;
	}
	type NumericGenerateField = Exclude<keyof MutableGenerateState, `language`>;
	interface SliderDefinition {
		readonly digits: number;
		readonly field: NumericGenerateField;
		readonly label: string;
		readonly max: number;
		readonly min: number;
		readonly name: string;
		readonly step: number;
		readonly value: number;
	}
	const props: PageProps = $props();
	function cloneState(
		source: core_.params_.GeneratePageState,
	): MutableGenerateState {
		return {
			fairChromaSamples: source.fairChromaSamples,
			fairHueSamples: source.fairHueSamples,
			fairLightnessSamples: source.fairLightnessSamples,
			language: source.language,
			oklchChromaSamples: source.oklchChromaSamples,
			oklchHueSamples: source.oklchHueSamples,
			oklchLightnessSamples: source.oklchLightnessSamples,
		};
	}
	let generateState = $state<MutableGenerateState>(
		untrack(() => {
			return cloneState(props.data);
		}),
	);
	let copyMessage = $state(``);
	$effect((): void => {
		const data = props.data;
		generateState = cloneState(data);
	});
	const generated = $derived(
		core_.standalone_.generateStandaloneCode(generateState),
	);
	const generatedSizeKb = $derived(
		(new TextEncoder().encode(generated).length / 1024).toFixed(1),
	);
	const chromaLimits = core_.standalone_.inferredChromaLimits;
	function fairSliders(): readonly SliderDefinition[] {
		return [
			{
				digits: 0,
				field: `fairHueSamples`,
				label: `Hue samples (wrapped)`,
				max: 128,
				min: 8,
				name: `fh`,
				step: 1,
				value: generateState.fairHueSamples,
			},
			{
				digits: 0,
				field: `fairLightnessSamples`,
				label: `Lightness samples (0–1)`,
				max: 192,
				min: 4,
				name: `fl`,
				step: 1,
				value: generateState.fairLightnessSamples,
			},
			{
				digits: 0,
				field: `fairChromaSamples`,
				label: `Chroma samples`,
				max: 128,
				min: 4,
				name: `fc`,
				step: 1,
				value: generateState.fairChromaSamples,
			},
		];
	}
	function oklchSliders(): readonly SliderDefinition[] {
		return [
			{
				digits: 0,
				field: `oklchHueSamples`,
				label: `Hue samples (wrapped)`,
				max: 128,
				min: 8,
				name: `oh`,
				step: 1,
				value: generateState.oklchHueSamples,
			},
			{
				digits: 0,
				field: `oklchLightnessSamples`,
				label: `Lightness samples (0–1)`,
				max: 192,
				min: 4,
				name: `ol`,
				step: 1,
				value: generateState.oklchLightnessSamples,
			},
			{
				digits: 0,
				field: `oklchChromaSamples`,
				label: `Chroma samples`,
				max: 128,
				min: 4,
				name: `oc`,
				step: 1,
				value: generateState.oklchChromaSamples,
			},
		];
	}
	function formatSlider(value: number, digits: number): string {
		return digits === 0 ?
				Math.round(value).toString(10)
			:	value.toFixed(digits);
	}
	function syncUrl(): void {
		const params = new SvelteURLSearchParams();
		params.set(`lang`, generateState.language);
		params.set(`fh`, Math.round(generateState.fairHueSamples).toString(10));
		params.set(
			`fl`,
			Math.round(generateState.fairLightnessSamples).toString(10),
		);
		params.set(`fc`, Math.round(generateState.fairChromaSamples).toString(10));
		params.set(`oh`, Math.round(generateState.oklchHueSamples).toString(10));
		params.set(
			`ol`,
			Math.round(generateState.oklchLightnessSamples).toString(10),
		);
		params.set(`oc`, Math.round(generateState.oklchChromaSamples).toString(10));
		const target = resolve(`/generate?${params.toString()}`);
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
			if (submitter.name === `lang`) {
				if (submitter.value === `ts` || submitter.value === `js`) {
					generateState.language = submitter.value;
				}
			} else if (submitter.name === `auto`) {
				generateState = {
					...generateState,
					...core_.standalone_.determineGenerateSampleCounts(),
				};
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
		field: NumericGenerateField,
		value: number,
	): void {
		generateState[field] = value;
		syncUrl();
	}
</script>

<svelte:head>
	<title>FairLCH · standalone cache generator</title>
	<meta
		content="Generate a standalone JavaScript or TypeScript OKLCH ↔ FairLCH converter using independent hue/lightness tables and a 3D chroma cache."
		name="description" />
</svelte:head>

<h1>Standalone cache generator</h1>
<p class="intro">
	Generates a dependency-free JavaScript or TypeScript module with
	<code>fairLCHToOklch</code> and <code>oklchToFairLCH</code>. Each direction
	uses a 3D cache sampled uniformly along hue (wrapping around the circle),
	lightness and chroma, stored as plain nested JavaScript arrays. A lookup finds
	the 8 surrounding cached nodes and interpolates their
	<code>[h, l, c]</code> values. Chroma ranges are inferred from the model
	automatically (FairLCH 0–{chromaLimits.fairChromaMax}, OKLCH 0–{chromaLimits.oklchChromaMax}).
</p>

<div class="layout">
	<form
		action={resolve(`/generate`)}
		class="controls"
		method="get"
		onsubmit={handleSubmit}>
		<fieldset class="control-group">
			<legend class="control-legend">Output language</legend>
			<div class="option-field">
				<span class="option-heading">Language</span>
				<div
					aria-label="Output language"
					class="option-group"
					role="group">
					<button
						aria-pressed={generateState.language === `js`}
						class="option-button"
						class:active={generateState.language === `js`}
						name="lang"
						type="submit"
						value="js">JavaScript (ES module)</button>
					<button
						aria-pressed={generateState.language === `ts`}
						class="option-button"
						class:active={generateState.language === `ts`}
						name="lang"
						type="submit"
						value="ts">TypeScript</button>
				</div>
			</div>
		</fieldset>

		<fieldset class="control-group">
			<legend class="control-legend">FairLCH grid → OKLCH cache</legend>
			{#each fairSliders() as slider (slider.name)}
				<label>
					{slider.label} ({formatSlider(slider.value, slider.digits)})
					<output>{formatSlider(slider.value, slider.digits)}</output>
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
						step={slider.step}
						type="range"
						value={slider.value} />
				</label>
			{/each}
		</fieldset>

		<fieldset class="control-group">
			<legend class="control-legend">OKLCH grid → FairLCH cache</legend>
			{#each oklchSliders() as slider (slider.name)}
				<label>
					{slider.label} ({formatSlider(slider.value, slider.digits)})
					<output>{formatSlider(slider.value, slider.digits)}</output>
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
						step={slider.step}
						type="range"
						value={slider.value} />
				</label>
			{/each}
			<p class="model-info">
				Inputs outside the inferred chroma range are clamped. Chroma is inferred
				from the gamut; only sampling resolution is adjustable.
			</p>
		</fieldset>

		<div class="form-actions">
			<button type="submit">Apply / refresh</button>
			<button
				name="auto"
				type="submit"
				value="1">Auto (near-perfect)</button>
			<a href={resolve(`/generate`)}>Reset</a>
		</div>
	</form>

	<section class="output-panel">
		<div class="output-header">
			<h2 class="output-title">
				{generateState.language === `ts` ?
					`Generated TypeScript`
				:	`Generated JavaScript`}
			</h2>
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
