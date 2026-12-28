export const friendCss = String.raw`/*
 * --fairlch(): the FairLCH color model as a native CSS function. No JavaScript, no build step.
 *
 *   color: --fairlch(0.6, 1, 120);
 *   color: --fairlch(60%, 100%, 120deg);
 *   color: --fairlch(0.6, 1, 120, 0.5);
 *
 *   L      0-1 or 0%-100%   lightness, even CIEDE2000 steps from black to white
 *   C      0+  or 0%+       chroma: 1 (100%) fits every hue at that lightness; more goes up to the edge of
 *                           the gamut (Display P3 + Rec. 2020), and anything beyond is clamped to that edge
 *   H      degrees or an <angle>   hue, even CIEDE2000 steps around the wheel
 *   alpha  0-1 or 0%-100%   optional, 1 by default
 *
 * Works in Chrome/Edge 140+ and Safari 27.3+. Firefox has no @function yet. A plain color first is enough there:
 *   color: #998f00;  color: --fairlch(0.6, 1, 120);
 * but not with a var() inside (or in a custom property); then use  @supports (color: --fairlch(1, 1, 1)) { ... }
 *
 * One color takes about 1-2 ms to compute. For a color used in many places, compute it once:
 *   :root { --accent: --fairlch(0.6, 1, 120); }
 * and prefer background-color to background: Safari computes a shorthand again for each of its longhands.
 *
 * The model is by Rafał Majewski: https://rafal-majewski.github.io/fairlch
 * Lightness, hue and the chroma common to all hues are formulas fitted to the original's curves; the gamut edge
 * and the chroma (CIEDE2000 distance from gray) are solved here, numerically, for every color.
 */

/*
 * How it is written: every function takes ready numbers and passes its results on as arguments of the next one.
 * No local variables on purpose: browsers evaluate them lazily, and Chrome then takes two nested calls of the same
 * helper for recursion and drops the color. For the same reason each step of a loop is a separate function.
 * A function sees the arguments of the functions that called it, so --l, --p, --edge etc. aren't repeated.
 */

@function --fairlch(
	--l-in type(<number> | <percentage>),
	--c-in type(<number> | <percentage>),
	--h-in type(<number> | <angle>),
	--alpha type(<number> | <percentage>): 1
) returns <color> {
	result: --flch-color(
		--flch-lightness(clamp(0, --flch-number(var(--l-in)) + --flch-percentage(var(--l-in)), 1)),
		max(0, --flch-number(var(--c-in)) + --flch-percentage(var(--c-in))),
		--flch-hue(calc(--flch-number(var(--h-in)) * 1deg + --flch-angle(var(--h-in))))
	);
}
@function --flch-color(--l <number>, --c <number>, --h <number>) returns <color> {
	result: oklch(var(--l) --flch-chroma(cos(var(--h) * 1deg), sin(var(--h) * 1deg)) var(--h) / var(--alpha));
}

/* A value of another type falls back to the default, so number(x) + percentage(x) reads either. */
@function --flch-number(--x <number>: 0) returns <number> {
	result: var(--x);
}
@function --flch-percentage(--x <percentage>: 0%) returns <number> {
	result: calc(var(--x) / 100%);
}
@function --flch-angle(--x <angle>: 0deg) returns <angle> {
	result: var(--x);
}

/* ---------- Lightness: FairLCH -> OKLCH ---------- */

/* Inverse of the CIEDE2000 arc length along the grays, as CIE L*, then L* -> OKLCH lightness. */
@function --flch-lightness(--x <number>) returns <number> {
	result: --flch-lightness-2(calc(2 * var(--x) - 1));
}
@function --flch-lightness-2(--u <number>) returns <number> {
	result: --flch-lightness-3(calc(var(--u) * var(--u) / (var(--u) * var(--u) + .48602787)));
}
@function --flch-lightness-3(--v <number>) returns <number> {
	result: --flch-lightness-4(max(0, 50 + var(--u) * (((((117.053815742 * var(--v) + -193.003552718) * var(--v) + 147.053542469) * var(--v) + -53.214642773) * var(--v) + 22.356346422) * var(--v) + 37.666815729)));
}
@function --flch-lightness-4(--s <number>) returns <number> {
	result: calc(pow(min(var(--s), 8) * 27 / 24389, 1 / 3) + max(0, var(--s) - 8) / 116);
}

/* ---------- Hue: FairLCH -> OKLCH, in degrees ---------- */

/* Inverse of the CIEDE2000 arc length around the reference ring, as a Fourier series. */
@function --flch-hue(--t <angle>) returns <number> {
	result: calc(
		mod(var(--t), 360deg) / 1deg - 14.119185
		+ 9.208959 * sin(1 * var(--t) + 61.5093deg)
		+ 4.003883 * sin(2 * var(--t) + 68.6554deg)
		+ 1.831119 * sin(3 * var(--t) + 102.6059deg)
		+ .738897 * sin(4 * var(--t) + 30.4683deg)
		+ .652473 * sin(5 * var(--t) + 179.5447deg)
		+ .156406 * sin(6 * var(--t) + 103.3522deg)
		+ .067183 * sin(7 * var(--t) + 3.0054deg)
		+ .085459 * sin(8 * var(--t) - 71.6987deg)
		+ .066108 * sin(9 * var(--t) + 144.0965deg)
		+ .039051 * sin(10 * var(--t) + 86.199deg)
		+ .030631 * sin(11 * var(--t) - 54.3071deg)
		+ .016273 * sin(12 * var(--t) - 127.2236deg)
		+ .019711 * sin(13 * var(--t) + 125.4429deg)
		+ .009038 * sin(14 * var(--t) - 4.9906deg)
		+ .010607 * sin(15 * var(--t) - 61.6705deg)
		+ .005994 * sin(16 * var(--t) + 163.4893deg)
		+ .00492 * sin(17 * var(--t) + 74.8357deg)
		+ .004641 * sin(18 * var(--t) - 20.537deg)
		+ .002048 * sin(19 * var(--t) - 85.3955deg)
		+ .003786 * sin(20 * var(--t) + 100.8141deg)
		+ .002849 * sin(21 * var(--t) + 60.5804deg)
		+ .000707 * sin(22 * var(--t) + 106.4944deg)
		+ .002532 * sin(23 * var(--t) - 175.9323deg)
		+ .001334 * sin(24 * var(--t) + 98.6267deg)
	);
}

/* ---------- Chroma: FairLCH -> OKLCH ---------- */

/* The ray of growing chroma at this lightness and hue: LMS' = l + (p, q, r) * chroma. */
@function --flch-chroma(--a <number>, --b <number>) returns <number> {
	result: --flch-edge-1(
		calc(.396337777 * var(--a) + .215803757 * var(--b)),
		calc(-.105561346 * var(--a) - .063854173 * var(--b)),
		calc(-.089484178 * var(--a) - 1.291485548 * var(--b))
	);
}

/* 1. The edge of the gamut on that ray, by bisection. */
@function --flch-edge-1(--p <number>, --q <number>, --r <number>) returns <number> {
	result: --flch-edge-2(calc(.25 + .125 * --flch-inside(.25)));
}
@function --flch-edge-2(--x <number>) returns <number> {
	result: --flch-edge-3(calc(var(--x) + .0625 * --flch-inside(var(--x))));
}
@function --flch-edge-3(--x <number>) returns <number> {
	result: --flch-edge-4(calc(var(--x) + .03125 * --flch-inside(var(--x))));
}
@function --flch-edge-4(--x <number>) returns <number> {
	result: --flch-edge-5(calc(var(--x) + .015625 * --flch-inside(var(--x))));
}
@function --flch-edge-5(--x <number>) returns <number> {
	result: --flch-edge-6(calc(var(--x) + .0078125 * --flch-inside(var(--x))));
}
@function --flch-edge-6(--x <number>) returns <number> {
	result: --flch-edge-7(calc(var(--x) + .00390625 * --flch-inside(var(--x))));
}
@function --flch-edge-7(--x <number>) returns <number> {
	result: --flch-edge-8(calc(var(--x) + .001953125 * --flch-inside(var(--x))));
}
@function --flch-edge-8(--x <number>) returns <number> {
	result: --flch-edge-9(calc(var(--x) + .0009765625 * --flch-inside(var(--x))));
}
@function --flch-edge-9(--x <number>) returns <number> {
	result: --flch-edge-10(calc(var(--x) + .00048828125 * --flch-inside(var(--x))));
}
@function --flch-edge-10(--x <number>) returns <number> {
	result: --flch-edge-11(calc(var(--x) + .000244140625 * --flch-inside(var(--x))));
}
@function --flch-edge-11(--x <number>) returns <number> {
	result: --flch-edge-12(calc(var(--x) + .0001220703125 * --flch-inside(var(--x))));
}
@function --flch-edge-12(--x <number>) returns <number> {
	result: --flch-edge-13(calc(var(--x) + .00006103515625 * --flch-inside(var(--x))));
}
@function --flch-edge-13(--x <number>) returns <number> {
	result: --flch-edge-14(calc(var(--x) + .000030517578125 * --flch-inside(var(--x))));
}
@function --flch-edge-14(--x <number>) returns <number> {
	result: --flch-edge-15(calc(var(--x) + .0000152587890625 * --flch-inside(var(--x))));
}
@function --flch-edge-15(--x <number>) returns <number> {
	result: --flch-edge-16(calc(var(--x) + .00000762939453125 * --flch-inside(var(--x))));
}
@function --flch-edge-16(--x <number>) returns <number> {
	result: --flch-one(max(.000001, calc(var(--x) + .000003814697265625 * --flch-inside(var(--x)))));
}

/* 1 when the color with chroma x fits in Display P3 or Rec. 2020, -1 when it doesn't. */
@function --flch-inside(--x <number>) returns <number> {
	result: --flch-inside-2(
		pow(var(--l) + var(--p) * var(--x), 3),
		pow(var(--l) + var(--q) * var(--x), 3),
		pow(var(--l) + var(--r) * var(--x), 3)
	);
}
@function --flch-inside-2(--u <number>, --v <number>, --w <number>) returns <number> {
	result: sign(.00000002 + max(
		min(3.127768971 * var(--u) - 2.257135763 * var(--v) + .129366791 * var(--w), 1 - (3.127768971 * var(--u) - 2.257135763 * var(--v) + .129366791 * var(--w)),
			-1.091009018 * var(--u) + 2.41333171 * var(--v) - .322322692 * var(--w), 1 - (-1.091009018 * var(--u) + 2.41333171 * var(--v) - .322322692 * var(--w)),
			-.026010802 * var(--u) - .508041332 * var(--v) + 1.534052134 * var(--w), 1 - (-.026010802 * var(--u) - .508041332 * var(--v) + 1.534052134 * var(--w))),
		min(2.13990673 * var(--u) - 1.246389494 * var(--v) + .106482763 * var(--w), 1 - (2.13990673 * var(--u) - 1.246389494 * var(--v) + .106482763 * var(--w)),
			-.884735836 * var(--u) + 2.163230938 * var(--v) - .278495103 * var(--w), 1 - (-.884735836 * var(--u) + 2.163230938 * var(--v) - .278495103 * var(--w)),
			-.048573746 * var(--u) - .45450315 * var(--v) + 1.503076896 * var(--w), 1 - (-.048573746 * var(--u) - .45450315 * var(--v) + 1.503076896 * var(--w)))
	));
}

/* 2. FairLCH chroma 1: the largest OKLCH chroma that every hue has at this lightness. */
@function --flch-one(--edge <number>) returns <number> {
	result: --flch-target(
		clamp(.000001, min(.241039 * var(--l), (1 - var(--l)) * ((((-.041292789 * (1 - var(--l)) + -.017422437) * (1 - var(--l)) + .030173793) * (1 - var(--l)) + .167815098) * (1 - var(--l)) + .519301306)), var(--edge)),
		calc(116 * --flch-lab-f(pow(var(--l), 3)) - 16)
	);
}

/* 3. The wanted CIEDE2000 distance from gray: C times the distance of chroma 1.
   Below .02 the distance is linear, so solve for .02 and scale the result down at the end. */
@function --flch-target(--one <number>, --l0 <number>) returns <number> {
	result: --flch-start(max(.000001, max(var(--c), .02) * --flch-distance(var(--one))));
}

/* 4. The chroma with that distance: secant method on logarithms, from chroma 1. */
@function --flch-start(--target <number>) returns <number> {
	result: --flch-solve-1(
		var(--one),
		calc(-1 * log(max(var(--c), .02))),
		clamp(.000001, var(--one) * max(var(--c), .02), var(--edge))
	);
}
@function --flch-solve-1(--x0 <number>, --e0 <number>, --x1 <number>) returns <number> {
	result: --flch-secant-1(--flch-error(var(--x1)));
}
@function --flch-secant-1(--e1 <number>) returns <number> {
	result: --flch-solve-2(var(--x1), var(--e1), --flch-secant(var(--x0), var(--e0), var(--x1), var(--e1)));
}
@function --flch-solve-2(--x0 <number>, --e0 <number>, --x1 <number>) returns <number> {
	result: --flch-secant-2(--flch-error(var(--x1)));
}
@function --flch-secant-2(--e1 <number>) returns <number> {
	result: --flch-solve-3(var(--x1), var(--e1), --flch-secant(var(--x0), var(--e0), var(--x1), var(--e1)));
}
@function --flch-solve-3(--x0 <number>, --e0 <number>, --x1 <number>) returns <number> {
	result: --flch-secant-3(--flch-error(var(--x1)));
}
@function --flch-secant-3(--e1 <number>) returns <number> {
	result: --flch-solve-4(var(--x1), var(--e1), --flch-secant(var(--x0), var(--e0), var(--x1), var(--e1)));
}
@function --flch-solve-4(--x0 <number>, --e0 <number>, --x1 <number>) returns <number> {
	result: --flch-secant-4(--flch-error(var(--x1)));
}
@function --flch-secant-4(--e1 <number>) returns <number> {
	result: --flch-finish(--flch-secant(var(--x0), var(--e0), var(--x1), var(--e1)));
}
@function --flch-finish(--x <number>) returns <number> {
	result: calc(var(--x) * min(1, var(--c) / .02));
}

@function --flch-error(--x <number>) returns <number> {
	result: log(max(--flch-distance(var(--x)), .000001) / var(--target));
}
/* Zero of the line through (log x0, e0) and (log x1, e1). */
@function --flch-secant(--x0 <number>, --e0 <number>, --x1 <number>, --e1 <number>) returns <number> {
	result: clamp(
		.000001,
		var(--x1) * exp(-1 * var(--e1) / clamp(
			.1, (var(--e1) - var(--e0)) / (log(var(--x1) / var(--x0)) + .000000001), 3
		)),
		var(--edge)
	);
}

/* CIEDE2000 between the color with chroma x and the gray of the same OKLCH lightness (whose L* is l0). */
@function --flch-distance(--x <number>) returns <number> {
	result: --flch-distance-2(
		pow(var(--l) + var(--p) * var(--x), 3),
		pow(var(--l) + var(--q) * var(--x), 3),
		pow(var(--l) + var(--r) * var(--x), 3)
	);
}
@function --flch-distance-2(--u <number>, --v <number>, --w <number>) returns <number> {
	result: --flch-distance-3(
		--flch-lab-f(calc((1.226879876 * var(--u) - .557814994 * var(--v) + .281391046 * var(--w)) / .950455927)),
		--flch-lab-f(calc(-.040575745 * var(--u) + 1.112286803 * var(--v) - .071711058 * var(--w))),
		--flch-lab-f(calc((-.076372937 * var(--u) - .421493332 * var(--v) + 1.58692402 * var(--w)) / 1.089057751))
	);
}
@function --flch-distance-3(--fx <number>, --fy <number>, --fz <number>) returns <number> {
	result: --flch-distance-4(
		calc(500 * (var(--fx) - var(--fy))),
		calc(200 * (var(--fy) - var(--fz))),
		calc(116 * var(--fy) - 16)
	);
}
@function --flch-distance-4(--a <number>, --b <number>, --s <number>) returns <number> {
	result: --flch-distance-5(pow(hypot(var(--a), var(--b)) / 50, 7), pow((var(--s) + var(--l0)) / 2 - 50, 2));
}
@function --flch-distance-5(--k <number>, --m <number>) returns <number> {
	result: --flch-distance-6(
		hypot(var(--a) * (1.5 - .5 * sqrt(var(--k) / (var(--k) + 1))), var(--b)),
		calc((var(--s) - var(--l0)) / (1 + .015 * var(--m) / sqrt(20 + var(--m))))
	);
}
@function --flch-distance-6(--cp <number>, --dl <number>) returns <number> {
	result: hypot(var(--dl), var(--cp) / (1 + .0225 * var(--cp)));
}

/* The f() of CIE Lab: a cube root with a linear start. */
@function --flch-lab-f(--x <number>) returns <number> {
	result: calc(pow(max(var(--x), 216 / 24389), 1 / 3) + min(0, var(--x) - 216 / 24389) * 24389 / 27 / 116);
}
`;
