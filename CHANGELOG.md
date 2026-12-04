# Changelog

## 0.3.4

### Added

- The package README asks apps to add a line to their `CLAUDE.md` / `AGENTS.md`, so that AI assistants write an issue for a component problem instead of changing the library.
- The package contains a `CLAUDE.md` and an `AGENTS.md` with the same line, for apps that don't have it yet.

### Fixed

- `gd-item-list` can be scrolled by swiping on touchscreens. The tooltip of the list items no longer reacts to touch, so it doesn't block scrolling or a long press any more.

## 0.3.3

The components themselves are unchanged.

### Added

- The package contains the guide for creating a dashboard (`docs/create-dashboard/`) and the TypeScript sources of the components (`src/lib/`), so that an AI coding assistant can read them locally.
- Commands for the person who builds a dashboard with the guide: "help", "what next", "history" and "revert".

### Changed

- New dashboards refer to the guide in the installed package instead of the one on GitHub.
  Existing dashboards keep using the one on GitHub. To switch, install this version and replace the line in their `AGENTS.md` and `CLAUDE.md` with:

  ```markdown
  To change this dashboard, read and follow `node_modules/@geodienst/dashkit/docs/create-dashboard/INSTRUCTIONS.md`. If it doesn't exist, run `npm install` first.
  ```

- The guide is easier to follow for simpler AI models.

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
