# Changelog

## Unreleased

### Breaking

- `@geodienst/dashkit/testing`: `MarkerStub` is gone, `gd-map-view` no longer renders `mgl-marker`.
  App tests read the markers from `GeoJSONSourceStub` (`data`) and trigger clicks and hovers on `LayerStub`.

### Changed

- `gd-map-view` draws all markers in one WebGL layer instead of one DOM element per item, so maps with many items stay fast.
  The name of an item is shown in a tooltip at the pointer.

### Added

- `gd-map-view`: `cluster` groups markers that are close to each other into one marker with their number; a click on it zooms in.

## 0.3.0

### Added

- A guide for creating a dashboard with an AI coding assistant, without programming: `docs/create-dashboard/` in the repository, with a plain-language catalogue of all components.
  The package README explains how to get started. The components themselves are unchanged.

## 0.2.1

- Published from GitHub Actions (npm trusted publishing).

## 0.2.0

### Breaking

- Renamed the package from `@geodienst/geodashboard` to `@geodienst/dashkit`.
  Apps change their imports and the `node_modules/@geodienst/…/locale` paths in `angular.json`.

### Added

- Published on npmjs.com under the MIT licence.

## 0.1.0

- First release, as a tarball on the GitHub release.
