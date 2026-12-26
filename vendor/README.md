# vendored libraries

These are checked in so the site stays a static, build-free GitHub Pages site.
They are loaded lazily by `js/helix.js`; the preloader and page paint do not
wait on them.

## three.js

- version: 0.160.0
- file: `three/three.module.min.js`
- license: MIT (see `three/LICENSE`)
- source: https://www.npmjs.com/package/three/v/0.160.0

## gsap + ScrollTrigger

- version: 3.15.1
- files: `gsap/gsap.min.js`, `gsap/ScrollTrigger.min.js`
- license: GSAP standard "no charge" license — https://gsap.com/standard-license
- source: https://www.npmjs.com/package/gsap/v/3.15.1
