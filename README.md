# Rho Kappa Sigma website demo

Working demo of the redesigned site for the Rho Kappa Sigma Alumni Chapter of
Phi Beta Sigma Fraternity, Inc. (Loudoun County, Virginia), including a
click-through of the chapter app screens. Content is sample content.

- `dist/` is the finished site. Netlify publishes this folder (see `netlify.toml`).
- `src/` holds the page designs exported from the design canvas.
- `static/` holds the shared stylesheet and script (menus, banner, slideshow, phone layout).
- `assets_raw/` holds the original images.
- `build.py` rebuilds `dist/` from the three folders above: `python3 build.py`
  (needs the `beautifulsoup4` and `Pillow` packages).

Nothing on the site sends email, takes payment or signs anyone in.

Live demo: https://stunning-faloodeh-844955.netlify.app
