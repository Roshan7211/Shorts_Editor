# LUTs

Drop `.cube` files in here and they appear as an extra grade in the Photo Studio
tab, applied after the look and before the finish (sharpen, vignette, grain).

Nothing ships in this folder. The six built-in looks are defined as numbers in
`server/src/photo/looks.ts` and cover the same ground, with two advantages a LUT
does not have: they interpolate with the strength dial, and they can be read and
edited. A LUT is worth adding when you have one you already trust — a scan of a
film stock, or a grade you built in a colour tool — not as a way to get a look
this folder could have described.

Both 33³ and 65³ cubes work. Anything not ending in `.cube` is ignored, and the
name in the picker is the filename without its extension.
