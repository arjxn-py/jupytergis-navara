# jupytergis-navara

A [Navara](https://github.com/maplibre/navara) 3D globe renderer for [JupyterGIS](https://github.com/geojupyter/jupytergis).

![JupyterGIS with the Navara renderer](https://raw.githubusercontent.com/geojupyter/jupytergis-navara/main/screenshot.jpg)

<sub>Imagery: [Sentinel-2 cloudless](https://s2maps.eu) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020).</sub>

## Try it

[Open the example in JupyterLite](https://geojupyter.github.io/jupytergis-navara/lab/index.html?path=navara.jGIS). It runs in your browser, nothing to install.

## Install

```bash
pip install jupytergis-navara
```

It needs JupyterGIS 0.19 or later.

## Usage

Open a `.jGIS` file, click the renderer name in the status bar and pick Navara.

Navara is experimental. Some layer types and tools, such as drawing and layer swipe, are not supported yet. The renderer dialog lists what works.

## Development install

Clone this repository and run `pip install .`. It builds the extension with [pnpm](https://pnpm.io).
