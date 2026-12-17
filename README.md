# hmp-school-admin

A standalone Hogwarts School Administration Console for ArcaneMP / NiskalaRP.

## Development status

First implementation milestone: resource manifest, bundled admin UI, client Web-view bridge, persistent staff-role storage, owner-gated appointment handler, and per-character House-room synchronization are being established.

The previous `hmp-school` repository is reference material only. This is a clean implementation.

## Build

Requires Node.js 22+ for development:

```sh
npm ci
npm run verify
```

The build produces `build/hmp-school-admin` and CI creates `hmp-school-admin.zip`. The game server does not run npm or build commands.

## Install

See [INSTALL.md](INSTALL.md). Do not treat the project as production-ready until CI passes and an in-game smoke test verifies the UI, owner appointments and all-House access.
