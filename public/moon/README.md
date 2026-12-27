# /moon/ assets, used by the 3D Moon on `/sky/`

`three.js` is also used by `/hills/hills.js` and `/ring.js` (`/groups/` and `/links/`). If you rebuild it, raise the `?v=` number where both import it.

- `moon.js`: hand-written. Loads the files below only when the Moon is close to the screen.
- `three.js`: three.js r188 (MIT, `three-LICENSE.txt`), from the `three` npm package (devDependency), cut down to the parts used here.
  To rebuild, put these lines in `.three-entry.mjs` at the repository root:
  `export { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, MeshStandardMaterial, DirectionalLight, AmbientLight, TextureLoader, SRGBColorSpace, BufferGeometry, BufferAttribute, Vector3 } from 'three';`
  `export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';`
  then run `npx rolldown ./.three-entry.mjs --file public/moon/three.js --format esm --minify` and delete the entry file.
- `color.jpg`, `height.jpg`: Moon colour and height maps, NASA's Scientific Visualization Studio, CGI Moon Kit
  (https://svs.gsfc.nasa.gov/4720). Not subject to copyright in the United States; NASA must be credited.
