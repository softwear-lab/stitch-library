# Brother KH-930 + KR-850 Stitch Library

Interactive web showcase of machine-knitting stitch structures for the **Brother KH-930** (4.5 mm standard gauge, original electronics first) and **KR-850 ribber** — part of the [Softwear Lab](https://softwear-lab.github.io/) suite.

**Live app:** [softwear-lab.github.io/stitch-library/](https://softwear-lab.github.io/stitch-library/)

## Features
- **14 curated stitch structures** (double-bed ribs, racking patterns, Milano/Ponte, pin-tuck welts, quilted blister, 2-color birdseye DBJ, and single-bed KH-930 tuck/slip/thread-lace stitches).
- **Interactive SVG swatch gallery** with live search (`/`), bed-setup filters, and bilingual **EN / PL** UI.
- **Technical visuals & downloads**: Inspect each stitch's SVG swatch, Brother-style numbered 1-bit chart SVG, and KH-930 + KR-850 bed/carriage diagram SVG, and download bit-exact 1-bit PNGs ready for `img2track` / BrotherLink / PDD1.
- **Hub integration**: Shares canonical `tokens.css` (Neo-CLI dark/light themes) and supports `?embed=1` + `postMessage` theme/language sync inside `softwear-lab.github.io`.

## Local Preview
```bash
python3 -m http.server 8000
# Open http://localhost:8000/
```
