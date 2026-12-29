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
 * One color is numerically expensive to compute. For a color used in many places, compute it once:
 *   :root { --accent: --fairlch(0.6, 1, 120); }
 * and prefer background-color to background: Safari computes a shorthand again for each of its longhands.
 *
 * The model is by Rafał Majewski: https://rafal-majewski.github.io/fairlch
 * Lightness, hue and the chroma common to all hues are formulas fitted to the original's curves; the gamut edge
 * and the chroma (CIEDE2000 arc length from gray) are solved here, numerically, for every color.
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

/* Min chroma arc length across all hues at this lightness: the C = 1 reference. */
@function --flch-safe-arc(--l <number>) returns <number> {
	result: --flch-safe-arc-p(calc(clamp(0, var(--l), 1) * 128));
}
@function --flch-safe-arc-p(--p <number>) returns <number> {
	result: calc(0 + 0.00072 * clamp(0, var(--p) - 0, 1) + 0.00504 * clamp(0, var(--p) - 1, 1) + 0.01369 * clamp(0, var(--p) - 2, 1) + 0.02663 * clamp(0, var(--p) - 3, 1) + 0.04466 * clamp(0, var(--p) - 4, 1) + 0.06679 * clamp(0, var(--p) - 5, 1) + 0.0916 * clamp(0, var(--p) - 6, 1) + 0.12119 * clamp(0, var(--p) - 7, 1) + 0.15716 * clamp(0, var(--p) - 8, 1) + 0.19524 * clamp(0, var(--p) - 9, 1) + 0.23288 * clamp(0, var(--p) - 10, 1) + 0.27603 * clamp(0, var(--p) - 11, 1) + 0.3217 * clamp(0, var(--p) - 12, 1) + 0.36947 * clamp(0, var(--p) - 13, 1) + 0.42562 * clamp(0, var(--p) - 14, 1) + 0.47774 * clamp(0, var(--p) - 15, 1) + 0.52222 * clamp(0, var(--p) - 16, 1) + 0.57357 * clamp(0, var(--p) - 17, 1) + 0.63449 * clamp(0, var(--p) - 18, 1) + 0.68619 * clamp(0, var(--p) - 19, 1) + 0.72513 * clamp(0, var(--p) - 20, 1) + 0.77225 * clamp(0, var(--p) - 21, 1) + 0.83018 * clamp(0, var(--p) - 22, 1) + 0.87411 * clamp(0, var(--p) - 23, 1) + 0.90102 * clamp(0, var(--p) - 24, 1) + 0.93778 * clamp(0, var(--p) - 25, 1) + 0.94245 * clamp(0, var(--p) - 26, 1) + 0.88578 * clamp(0, var(--p) - 27, 1) + 0.79478 * clamp(0, var(--p) - 28, 1) + 0.34355 * clamp(0, var(--p) - 29, 1) + 0.31812 * clamp(0, var(--p) - 30, 1) + 0.31226 * clamp(0, var(--p) - 31, 1) + 0.32458 * clamp(0, var(--p) - 32, 1) + 0.31781 * clamp(0, var(--p) - 33, 1) + 0.29329 * clamp(0, var(--p) - 34, 1) + 0.28677 * clamp(0, var(--p) - 35, 1) + 0.29671 * clamp(0, var(--p) - 36, 1) + 0.28858 * clamp(0, var(--p) - 37, 1) + 0.26405 * clamp(0, var(--p) - 38, 1) + 0.25589 * clamp(0, var(--p) - 39, 1) + 0.24752 * clamp(0, var(--p) - 40, 1) + 0.23918 * clamp(0, var(--p) - 41, 1) + 0.24501 * clamp(0, var(--p) - 42, 1) + 0.23651 * clamp(0, var(--p) - 43, 1) + 0.21588 * clamp(0, var(--p) - 44, 1) + 0.20978 * clamp(0, var(--p) - 45, 1) + 0.21632 * clamp(0, var(--p) - 46, 1) + 0.21073 * clamp(0, var(--p) - 47, 1) + 0.19455 * clamp(0, var(--p) - 48, 1) + 0.19081 * clamp(0, var(--p) - 49, 1) + 0.19815 * clamp(0, var(--p) - 50, 1) + 0.19465 * clamp(0, var(--p) - 51, 1) + 0.1814 * clamp(0, var(--p) - 52, 1) + 0.17904 * clamp(0, var(--p) - 53, 1) + 0.17688 * clamp(0, var(--p) - 54, 1) + 0.17491 * clamp(0, var(--p) - 55, 1) + 0.18238 * clamp(0, var(--p) - 56, 1) + 0.18031 * clamp(0, var(--p) - 57, 1) + 0.16945 * clamp(0, var(--p) - 58, 1) + 0.16794 * clamp(0, var(--p) - 59, 1) + 0.17517 * clamp(0, var(--p) - 60, 1) + 0.17351 * clamp(0, var(--p) - 61, 1) + 0.16358 * clamp(0, var(--p) - 62, 1) + 0.16231 * clamp(0, var(--p) - 63, 1) + 0.1692 * clamp(0, var(--p) - 64, 1) + 0.16776 * clamp(0, var(--p) - 65, 1) + 0.1585 * clamp(0, var(--p) - 66, 1) + 0.15737 * clamp(0, var(--p) - 67, 1) + 0.15623 * clamp(0, var(--p) - 68, 1) + 0.15513 * clamp(0, var(--p) - 69, 1) + 0.16151 * clamp(0, var(--p) - 70, 1) + 0.16022 * clamp(0, var(--p) - 71, 1) + 0.15166 * clamp(0, var(--p) - 72, 1) + 0.15059 * clamp(0, var(--p) - 73, 1) + 0.15664 * clamp(0, var(--p) - 74, 1) + 0.15541 * clamp(0, var(--p) - 75, 1) + 0.14728 * clamp(0, var(--p) - 76, 1) + 0.14627 * clamp(0, var(--p) - 77, 1) + 0.15206 * clamp(0, var(--p) - 78, 1) + 0.15091 * clamp(0, var(--p) - 79, 1) + 0.14315 * clamp(0, var(--p) - 80, 1) + 0.14219 * clamp(0, var(--p) - 81, 1) + 0.14123 * clamp(0, var(--p) - 82, 1) + 0.14027 * clamp(0, var(--p) - 83, 1) + 0.14571 * clamp(0, var(--p) - 84, 1) + 0.14464 * clamp(0, var(--p) - 85, 1) + 0.13735 * clamp(0, var(--p) - 86, 1) + 0.13644 * clamp(0, var(--p) - 87, 1) + 0.14166 * clamp(0, var(--p) - 88, 1) + 0.14065 * clamp(0, var(--p) - 89, 1) - 0.20482 * clamp(0, var(--p) - 90, 1) - 0.21783 * clamp(0, var(--p) - 91, 1) - 0.2257 * clamp(0, var(--p) - 92, 1) - 0.24139 * clamp(0, var(--p) - 93, 1) - 0.25844 * clamp(0, var(--p) - 94, 1) - 0.27675 * clamp(0, var(--p) - 95, 1) - 0.29619 * clamp(0, var(--p) - 96, 1) - 0.31674 * clamp(0, var(--p) - 97, 1) - 0.32872 * clamp(0, var(--p) - 98, 1) - 0.35025 * clamp(0, var(--p) - 99, 1) - 0.3727 * clamp(0, var(--p) - 100, 1) - 0.39608 * clamp(0, var(--p) - 101, 1) - 0.42044 * clamp(0, var(--p) - 102, 1) - 0.44582 * clamp(0, var(--p) - 103, 1) - 0.45917 * clamp(0, var(--p) - 104, 1) - 0.48545 * clamp(0, var(--p) - 105, 1) - 0.51294 * clamp(0, var(--p) - 106, 1) - 0.54176 * clamp(0, var(--p) - 107, 1) - 0.55595 * clamp(0, var(--p) - 108, 1) - 0.58614 * clamp(0, var(--p) - 109, 1) - 0.63568 * clamp(0, var(--p) - 110, 1) - 0.67087 * clamp(0, var(--p) - 111, 1) - 0.66829 * clamp(0, var(--p) - 112, 1) - 0.70282 * clamp(0, var(--p) - 113, 1) - 0.76057 * clamp(0, var(--p) - 114, 1) - 0.80035 * clamp(0, var(--p) - 115, 1) - 0.81808 * clamp(0, var(--p) - 116, 1) - 0.85977 * clamp(0, var(--p) - 117, 1) - 0.90412 * clamp(0, var(--p) - 118, 1) - 0.95168 * clamp(0, var(--p) - 119, 1) - 0.97364 * clamp(0, var(--p) - 120, 1) - 1.02641 * clamp(0, var(--p) - 121, 1) - 1.08422 * clamp(0, var(--p) - 122, 1) - 1.14803 * clamp(0, var(--p) - 123, 1) - 1.219 * clamp(0, var(--p) - 124, 1) - 1.29854 * clamp(0, var(--p) - 125, 1) - 1.34616 * clamp(0, var(--p) - 126, 1) - 1.44221 * clamp(0, var(--p) - 127, 1));
}

/* 2. FairLCH chroma 1 guess: the largest OKLCH chroma that every hue has at this lightness. */
@function --flch-one(--edge <number>) returns <number> {
	result: --flch-arc-start(
		clamp(.000001, min(.241039 * var(--l), (1 - var(--l)) * ((((-.041292789 * (1 - var(--l)) + -.017422437) * (1 - var(--l)) + .030173793) * (1 - var(--l)) + .167815098) * (1 - var(--l)) + .519301306)), var(--edge))
	);
}

/* 3. Solve arcLength(x) / arcLength(one) = C with Newton iterations.
   Below .02 the arc is linear, so solve for .02 and scale the result at the end. */
@function --flch-arc-start(--one <number>) returns <number> {
	result: --flch-newton-1(
		clamp(.000001, var(--one) * max(var(--c), .02), var(--edge)),
		max(.000001, max(var(--c), .02) * --flch-safe-arc(var(--l)))
	);
}
@function --flch-newton-1(--x1 <number>, --arc-target <number>) returns <number> {
	result: --flch-newton-2(
		clamp(.000001, calc(var(--x1) - (--flch-chroma-arc(var(--x1)) - var(--arc-target)) / max(--flch-chroma-speed(var(--x1)), .000001)), var(--edge))
	);
}
@function --flch-newton-2(--x2 <number>) returns <number> {
	result: --flch-newton-3(
		clamp(.000001, calc(var(--x2) - (--flch-chroma-arc(var(--x2)) - var(--arc-target)) / max(--flch-chroma-speed(var(--x2)), .000001)), var(--edge))
	);
}
@function --flch-newton-3(--x3 <number>) returns <number> {
	result: --flch-newton-4(
		clamp(.000001, calc(var(--x3) - (--flch-chroma-arc(var(--x3)) - var(--arc-target)) / max(--flch-chroma-speed(var(--x3)), .000001)), var(--edge))
	);
}
@function --flch-newton-4(--x4 <number>) returns <number> {
	result: --flch-finish(
		clamp(.000001, calc(var(--x4) - (--flch-chroma-arc(var(--x4)) - var(--arc-target)) / max(--flch-chroma-speed(var(--x4)), .000001)), var(--edge))
	);
}
@function --flch-finish(--x <number>) returns <number> {
	result: calc(var(--x) * min(1, var(--c) / .02));
}

/* 12-point Gauss-Legendre quadrature of CIEDE2000 speed along the chroma ray. */
@function --flch-chroma-arc(--to <number>) returns <number> {
	result: calc(var(--to) * (
		.023587668193 * --flch-chroma-speed(calc(var(--to) * .009219682877))
		+ .053469662998 * --flch-chroma-speed(calc(var(--to) * .047941371815))
		+ .080039164272 * --flch-chroma-speed(calc(var(--to) * .115048662903))
		+ .101583713362 * --flch-chroma-speed(calc(var(--to) * .206341022857))
		+ .116746268269 * --flch-chroma-speed(calc(var(--to) * .316084250501))
		+ .124573522907 * --flch-chroma-speed(calc(var(--to) * .437383295744))
		+ .124573522907 * --flch-chroma-speed(calc(var(--to) * .562616704256))
		+ .116746268269 * --flch-chroma-speed(calc(var(--to) * .683915749499))
		+ .101583713362 * --flch-chroma-speed(calc(var(--to) * .793658977143))
		+ .080039164272 * --flch-chroma-speed(calc(var(--to) * .884951337097))
		+ .053469662998 * --flch-chroma-speed(calc(var(--to) * .952058628185))
		+ .023587668193 * --flch-chroma-speed(calc(var(--to) * .990780317123))
	));
}

@function --flch-chroma-speed(--x <number>) returns <number> {
	result: --flch-chroma-speed-2(max(.000001, calc(var(--x) * .01)));
}
@function --flch-chroma-speed-2(--dx <number>) returns <number> {
	result: calc(--flch-ciede(var(--x), var(--dx)) / (2 * var(--dx)));
}

/* Full CIEDE2000 between the two colors at chroma cx - cd and cx + cd. */
@function --flch-ciede(--cx <number>, --cd <number>) returns <number> {
	result: --flch-ciede-2(
		pow(var(--l) + var(--p) * (var(--cx) - var(--cd)), 3),
		pow(var(--l) + var(--q) * (var(--cx) - var(--cd)), 3),
		pow(var(--l) + var(--r) * (var(--cx) - var(--cd)), 3),
		pow(var(--l) + var(--p) * (var(--cx) + var(--cd)), 3),
		pow(var(--l) + var(--q) * (var(--cx) + var(--cd)), 3),
		pow(var(--l) + var(--r) * (var(--cx) + var(--cd)), 3)
	);
}
@function --flch-ciede-2(--u1 <number>, --v1 <number>, --w1 <number>, --u2 <number>, --v2 <number>, --w2 <number>) returns <number> {
	result: --flch-ciede-3(
		--flch-lab-f(calc((1.226879876 * var(--u1) - .557814994 * var(--v1) + .281391046 * var(--w1)) / .950455927)),
		--flch-lab-f(calc(-.040575745 * var(--u1) + 1.112286803 * var(--v1) - .071711058 * var(--w1))),
		--flch-lab-f(calc((-.076372937 * var(--u1) - .421493332 * var(--v1) + 1.58692402 * var(--w1)) / 1.089057751)),
		--flch-lab-f(calc((1.226879876 * var(--u2) - .557814994 * var(--v2) + .281391046 * var(--w2)) / .950455927)),
		--flch-lab-f(calc(-.040575745 * var(--u2) + 1.112286803 * var(--v2) - .071711058 * var(--w2))),
		--flch-lab-f(calc((-.076372937 * var(--u2) - .421493332 * var(--v2) + 1.58692402 * var(--w2)) / 1.089057751))
	);
}
@function --flch-ciede-3(--fx1 <number>, --fy1 <number>, --fz1 <number>, --fx2 <number>, --fy2 <number>, --fz2 <number>) returns <number> {
	result: --flch-ciede-4(
		calc(500 * (var(--fx1) - var(--fy1))),
		calc(200 * (var(--fy1) - var(--fz1))),
		calc(116 * var(--fy1) - 16),
		calc(500 * (var(--fx2) - var(--fy2))),
		calc(200 * (var(--fy2) - var(--fz2))),
		calc(116 * var(--fy2) - 16)
	);
}
@function --flch-ciede-4(--a1 <number>, --b1 <number>, --s1 <number>, --a2 <number>, --b2 <number>, --s2 <number>) returns <number> {
	result: --flch-ciede-5(
		hypot(var(--a1), var(--b1)),
		hypot(var(--a2), var(--b2))
	);
}
@function --flch-ciede-5(--c1 <number>, --c2 <number>) returns <number> {
	result: --flch-ciede-6(
		calc(.5 * (1 - sqrt(pow((var(--c1) + var(--c2)) / 2, 7) / (pow((var(--c1) + var(--c2)) / 2, 7) + 6103515625))))
	);
}
@function --flch-ciede-6(--g <number>) returns <number> {
	result: --flch-ciede-7(
		calc((1 + var(--g)) * var(--a1)),
		calc((1 + var(--g)) * var(--a2))
	);
}
@function --flch-ciede-7(--a1p <number>, --a2p <number>) returns <number> {
	result: --flch-ciede-8(
		hypot(var(--a1p), var(--b1)),
		hypot(var(--a2p), var(--b2))
	);
}
@function --flch-ciede-8(--c1p <number>, --c2p <number>) returns <number> {
	result: --flch-ciede-9(
		calc(atan2(var(--b1), var(--a1p)) / 1deg),
		calc(atan2(var(--b2), var(--a2p)) / 1deg)
	);
}
@function --flch-ciede-9(--h1p <number>, --h2p <number>) returns <number> {
	result: --flch-ciede-10(
		calc(mod((var(--h2p) - var(--h1p)) + 180, 360) - 180)
	);
}
@function --flch-ciede-10(--dh <number>) returns <number> {
	result: --flch-ciede-11(
		calc(mod(var(--h1p) + var(--dh) / 2, 360))
	);
}
@function --flch-ciede-11(--hbar <number>) returns <number> {
	result: --flch-ciede-12(
		calc((var(--s2) - var(--s1)) / (1 + .015 * pow((var(--s1) + var(--s2)) / 2 - 50, 2) / sqrt(20 + pow((var(--s1) + var(--s2)) / 2 - 50, 2)))),
		calc((var(--c2p) - var(--c1p)) / (1 + .045 * (var(--c1p) + var(--c2p)) / 2)),
		calc(2 * sqrt(var(--c1p) * var(--c2p)) * sin(var(--dh) / 2 * 1deg) / (1 + .015 * (var(--c1p) + var(--c2p)) / 2 * (1 - .17 * cos((var(--hbar) - 30) * 1deg) + .24 * cos(2 * var(--hbar) * 1deg) + .32 * cos((3 * var(--hbar) + 6) * 1deg) - .20 * cos((4 * var(--hbar) - 63) * 1deg)))),
		calc(-1 * sin(2 * 30 * exp(-1 * pow((var(--hbar) - 275) / 25, 2)) * 1deg) * 2 * sqrt(pow((var(--c1p) + var(--c2p)) / 2, 7) / (pow((var(--c1p) + var(--c2p)) / 2, 7) + 6103515625)))
	);
}
@function --flch-ciede-12(--dl-s <number>, --dc-s <number>, --dh-s <number>, --rt <number>) returns <number> {
	result: sqrt(
		pow(var(--dl-s), 2)
		+ pow(var(--dc-s), 2)
		+ pow(var(--dh-s), 2)
		+ var(--rt) * var(--dc-s) * var(--dh-s)
	);
}

/* The f() of CIE Lab: a cube root with a linear start. */
@function --flch-lab-f(--x <number>) returns <number> {
	result: calc(pow(max(var(--x), 216 / 24389), 1 / 3) + min(0, var(--x) - 216 / 24389) * 24389 / 27 / 116);
}
`;
