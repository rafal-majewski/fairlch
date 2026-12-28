<script lang="ts">
	import {resolve} from "$app/paths";
</script>

<svelte:head>
	<title>FairLCH · about the model</title>
	<meta
		content="How FairLCH normalizes OKLCH lightness, hue and chroma, and how the cylinder viewer visualizes chroma above 1."
		name="description" />
</svelte:head>

<h1>About FairLCH</h1>
<section class="panel">
	<h2 class="panel-title">Coordinates</h2>
	<ul class="panel-list">
		<li class="panel-item">
			<strong>Lightness (0–1):</strong> a monotonic warp of OKLCH lightness defined
			by the CIEDE2000 perceptual arc length along the neutral gray axis, normalized
			from black to white.
		</li>
		<li class="panel-item">
			<strong>Hue (radians, 0–2π; UI uses degrees):</strong> arc-length parameterization
			of the reference hue ring. The reference ring is chosen at the lightness where
			the minimax-chroma ring has the largest perceptual circumference.
		</li>
		<li class="panel-item">
			<strong>Chroma:</strong> CIEDE2000 perceptual arc length from gray, divided
			by the arc length from gray to the minimax gamut chroma at the same lightness
			and hue. Equal steps of chroma are therefore equally different. A gamut check
			succeeds if a color fits in sRGB, Display-P3 or Rec.2020.
		</li>
	</ul>
	<p class="panel-text">
		The minimax chroma is the smallest per-hue maximum across all hues at a
		given lightness. Therefore FairLCH chroma <code>1</code> is safe for all
		hues at that lightness, while hues with a wider gamut allow chroma values
		above <code>1</code>. For every lightness/hue the maximum possible chroma is
		computed from the gamut boundary and can be greater than 1.
	</p>
</section>

<section class="panel">
	<h2 class="panel-title">Chroma &gt; 1 and cylinder bumps</h2>
	<p class="panel-text">
		In the <a href={resolve(`/cylinder`)}>cylinder explorer</a>, radius is
		chroma, angle is hue and height is lightness. With “show chroma above 1 as
		surface bumps” enabled, the outer surface radius is exactly the maximum
		FairLCH chroma at that lightness and hue: chroma 1.1 is 10% larger than the
		unit radius, chroma 2 is twice the radius, and so on up to the gamut
		boundary. Slices can also be placed at chroma values greater than 1.
	</p></section>

<section class="panel">
	<h2 class="panel-title">Color models available for comparison</h2>
	<ul class="panel-list">
		<li class="panel-item">
			<strong>FairLCH · exact</strong> (old <code>webcolor</code>): exact
			lightness/hue integrals and exact minimax conversions.
		</li>
		<li class="panel-item">
			<strong>FairLCH · lookup mapping</strong> (old <code>mapped</code>): the
			same model using precomputed piecewise-linear lightness and hue mappings
			for speed.
		</li>
		<li class="panel-item">
			<strong>OKLCH · local chroma limit</strong> (old
			<code>linear-local</code>): OKLCH lightness directly, FairLCH hue angle,
			chroma scaled by the maximum at that lightness and hue.
		</li>
		<li class="panel-item">
			<strong>OKLCH · global chroma limit</strong> (old
			<code>linear-global</code>): OKLCH lightness directly, chroma scaled by
			the minimax chroma at that lightness.
		</li>
		<li class="panel-item">
			<strong>HSL · hue-aligned</strong> (old <code>hsl</code>): HSL with
			saturation mapped to chroma, FairLCH lightness and a hue offset to align
			the hue reference.
		</li>
	</ul>
</section>

<section class="panel">
	<h2 class="panel-title">Rendering and no-JavaScript support</h2>
	<p class="panel-text">
		All pages are server-rendered by SvelteKit. Controls are GET forms backed by
		URL query parameters. The SVG renderer is computed on the server; the CSS 3D
		renderer emits inline transforms that also work without JavaScript on
		dynamic SSR requests. Three.js and WebGL are client-side enhancements that
		fall back to a server-projected SVG when JavaScript or the graphics context
		is unavailable.
	</p>
	<p class="panel-text">
		The static adapter can be used for deployment; in that mode pages are
		prerendered and interactive query-parameter changes rely on client-side
		JavaScript. The Node adapter supports full dynamic SSR for every query
		state.
	</p>
</section>

<style lang="scss">
	.panel {
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 10px;
		margin-bottom: 1rem;
		max-width: 900px;
		padding: 0.9rem 1.1rem;
	}
	.panel-title {
		font-size: 1.05rem;
	}
	.panel-text {
		color: rgb(255 255 255 / 0.82);
	}
	.panel-list {
		padding-left: 1.2rem;
	}
	.panel-item {
		color: rgb(255 255 255 / 0.82);
		margin-bottom: 0.4rem;
	}
</style>
