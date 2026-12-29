<script lang="ts">
	import {resolve} from "$app/paths";
</script>

<svelte:head
	><title>FairLCH · perceptual color model explorer</title></svelte:head>

<section class="hero">
	<h1>FairLCH</h1>
	<p class="lead">
		A perceptual color model built on OKLCH: lightness and hue are warped by
		CIEDE2000 arc length, and chroma is normalized to the minimum hue-ray arc
		length to the minimax gamut chroma, so value <code>1</code> is safe for
		every hue at that lightness. Values above <code>1</code> may not be displayable
		for all hues.
	</p>
	<p class="lead">
		The whole site is server-rendered. Controls are plain GET forms and URL
		parameters, so most pages and views work with JavaScript disabled.
	</p>
</section>

<section
	aria-label="Tools"
	class="cards">
	<article class="card">
		<h2 class="card-title">Cylinder explorer</h2>
		<p class="card-text">
			Visualize every color model as a 3D cylinder. Slice by lightness, hue or
			chroma, and toggle the chroma bumps that protrude past radius 1 where the
			gamut allows chroma greater than 1.
		</p>
		<p>
			Selectable renderers: server SVG, CSS 3D, raw WebGL and Three.js. SVG and
			CSS views can be generated on the server.
		</p>
		<a href={resolve(`/cylinder`)}>Open cylinder explorer</a>
	</article>
	<article class="card">
		<h2 class="card-title">Compare models</h2>
		<p class="card-text">
			Explore lightness × chroma grids for a chosen hue and compare FairLCH with
			lookup-mapped FairLCH, OKLCH local/global chroma scaling and hue-aligned
			HSL.
		</p>
		<a href={resolve(`/compare`)}>Compare color models</a>
	</article>
	<article class="card">
		<h2 class="card-title">Palette generator</h2>
		<p class="card-text">
			Generate evenly spaced hue, lightness and chroma ladders, inspect
			CIEDE2000 gray-step distances and copy CSS custom properties.
		</p>
		<a href={resolve(`/palette`)}>Generate a palette</a>
	</article>
	<article class="card">
		<h2 class="card-title">CSS function generator</h2>
		<p class="card-text">
			Generate a native CSS <code>@function --fairlch()</code> using interpolation
			tables or analytic formulas, or output a standalone JavaScript/TypeScript converter
			module.
		</p>
		<a href={resolve(`/generator`)}>Open generator</a>
	</article>
	<article class="card">
		<h2 class="card-title">Convert &amp; interpolate</h2>
		<p class="card-text">
			Convert FairLCH to OKLCH, sRGB, hex and CSS, check gamut membership, and
			preview the shortest-hue interpolation between two FairLCH colors.
		</p>
		<a href={resolve(`/convert`)}>Open converter</a>
	</article>
</section>

<section class="notes">
	<h2 class="notes-title">How the model works</h2>
	<ul class="notes-list">
		<li class="notes-item">
			<strong>Lightness:</strong> a monotonic warp of OKLCH lightness based on CIEDE2000
			perceptual distance along the gray axis.
		</li>
		<li class="notes-item">
			<strong>Hue:</strong> arc-length parameterization of the reference hue ring
			(the lightness/chroma ring with the largest circumference).
		</li>
		<li class="notes-item">
			<strong>Chroma:</strong> perceptual arc length from gray divided by the minimum,
			across hues at that lightness, of the arc length to the minimax chroma. Equal
			chroma steps are therefore equal across hues at a given lightness. Gamut checks
			use sRGB, Display-P3 and Rec.2020.
		</li>
		<li class="notes-item">
			<strong>Chroma above 1:</strong> values above 1 may not fit every hue or lightness.
			The cylinder viewer draws values above radius 1 as hills/bumps on the outer
			surface.
		</li>
	</ul>
</section>

<style lang="scss">
	.hero {
		max-width: 780px;
	}
	.lead {
		color: rgb(255 255 255 / 0.82);
		font-size: 1.02rem;
	}
	.cards {
		display: block grid;
		gap: 1rem;
		grid-template-columns: repeat(auto-fit, minmax(245px, 1fr));
		margin: 1.5rem 0;
	}
	.card {
		background: rgb(255 255 255 / 0.045);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 12px;
		padding: 1rem 1.1rem;
	}
	.card-title {
		font-size: 1.1rem;
	}
	.card-text {
		color: rgb(255 255 255 / 0.76);
		font-size: 0.92rem;
	}
	.notes {
		background: rgb(255 255 255 / 0.035);
		border: 1px solid rgb(255 255 255 / 0.1);
		border-radius: 12px;
		margin-top: 1.5rem;
		padding: 1rem 1.25rem;
	}
	.notes-title {
		font-size: 1.05rem;
	}
	.notes-list {
		margin: 0;
		padding-left: 1.2rem;
	}
	.notes-item {
		margin-bottom: 0.45rem;
	}
</style>
