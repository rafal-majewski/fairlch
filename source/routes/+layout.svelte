<script lang="ts">
	import {asset, resolve} from "$app/paths";
	import type {LayoutProps} from "./$types.d.ts";
	const props: LayoutProps = $props();
</script>

<svelte:head>
	<title>FairLCH</title>
	<meta
		content="Perceptual FairLCH color model explorer: cylinder visualizations, gamut bumps, palette generator and converters."
		name="description" />
	<link
		href={asset(`favicon.svg`)}
		rel="icon"
		type="image/svg+xml" />
	<link
		href={asset(`manifest.json`)}
		rel="manifest" />
	<meta
		content="rgb(18 18 24)"
		name="theme-color" />
</svelte:head>

<div class="site">
	<header class="site-header">
		<a
			class="brand"
			href={resolve(`/`)}>FairLCH</a>
		<nav
			aria-label="Main navigation"
			class="site-nav">
			<a
				class="nav-link"
				href={resolve(`/cylinder`)}>Cylinder</a>
			<a
				class="nav-link"
				href={resolve(`/compare`)}>Compare</a>
			<a
				class="nav-link"
				href={resolve(`/palette`)}>Palette</a>
			<a
				class="nav-link"
				href={resolve(`/convert`)}>Convert</a>
			<a
				class="nav-link"
				href={resolve(`/generator`)}>Generator</a>
			<a
				class="nav-link"
				href={resolve(`/about`)}>About</a>
		</nav>
	</header>
	<main class="site-main">
		{@render props.children()}
	</main>
	<footer class="site-footer">
		<p class="footer-text"
			>FairLCH · perceptual OKLCH-based color model · server-rendered SvelteKit
			app</p>
	</footer>
</div>

<style lang="scss">
	:global {
		*,
		*::after,
		*::before {
			box-sizing: border-box;
		}
		html {
			background: rgb(18 18 24);
			color-scheme: dark;
			font-family: system-ui, sans-serif;
		}
		body {
			background: rgb(18 18 24);
			color: rgb(238 238 244);
			line-height: 1.5;
			margin: 0;
		}
		a {
			color: rgb(151 205 255);
		}
		a:hover {
			color: rgb(197 226 255);
		}
		code,
		pre,
		textarea {
			font-family: ui-monospace, monospace;
		}
		label {
			display: block flex;
			flex-direction: column;
			font-size: 0.82rem;
			gap: 0.25rem;
		}
		[type="range"] {
			accent-color: rgb(117 183 255);
		}
		:where(select, textarea) {
			background: rgb(30 30 40);
			border: 1px solid rgb(255 255 255 / 0.16);
			border-radius: 6px;
			color: inherit;
			padding: 0.35rem 0.5rem;
		}
		:where(button) {
			background: rgb(58 116 196);
			border: 1px solid rgb(128 178 247);
			border-radius: 6px;
			color: rgb(255 255 255);
			cursor: pointer;
			padding: 0.45rem 0.85rem;
		}
		button:hover {
			background: rgb(76 134 214);
		}
		h1,
		h2,
		h3 {
			line-height: 1.2;
			margin-top: 0;
		}
	}
	.site {
		display: block flex;
		flex-direction: column;
		margin: 0 auto;
		max-width: 1180px;
		min-height: 100vh;
		padding: 0 1rem;
	}
	.site-header {
		align-items: center;
		border-bottom: 1px solid rgb(255 255 255 / 0.12);
		display: block flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.5rem;
		justify-content: space-between;
		padding: 0.85rem 0;
	}
	.brand {
		color: rgb(255 255 255);
		font-size: 1.2rem;
		font-weight: 700;
		letter-spacing: 0.03em;
		text-decoration: none;
	}
	.site-nav {
		display: block flex;
		flex-wrap: wrap;
		gap: 0.4rem 1rem;
	}
	.nav-link {
		text-decoration: none;
	}
	.site-main {
		flex: 1;
		padding: 1.5rem 0 2.5rem;
	}
	.site-footer {
		border-top: 1px solid rgb(255 255 255 / 0.12);
		color: rgb(255 255 255 / 0.55);
		font-size: 0.8rem;
		padding: 0.9rem 0 1.4rem;
	}
	.footer-text {
		margin: 0;
	}
</style>
