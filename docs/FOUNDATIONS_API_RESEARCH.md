# ArcaneMP Foundations API research

Research baseline: HMP Foundations tag `v0.13.0`, dereferenced commit `9f773f5a1eb9e71f1a1cf0c9130c93518a0c7608`.
Do not silently substitute the moving `main` branch for this baseline. Re-check compatibility if the server uses a different Foundations/HogwartsMP build.

## Confirmed UI primitives

- Foundations `types/hogwartsmp.d.ts` at the baseline declares client `Web.createView`, `Web.destroyView`, `Web.on`, `Web.off`, `Web.emit`, `Web.showView`, `Web.hideView`, and `Web.focusView`.
- The previous `hmp-school` client used `fw://resources/<resource>/web/index.html`, `Web.createView`, `Web.on`, `Events.emitServer`, `Events.on`, and `Web.emit` successfully at the source/API level.
- The new resource can bundle its own HTML/CSS/JS UI and use the built-in Web view API. It does not need to depend on the separate `hmp-ui` resource merely to render its own UI.
- All actions initiated by the UI must return to the server and be authorized again server-side. Never trust hidden buttons or client-supplied rank values.

## Confirmed House common-room API

`hmp-houses` v0.13.0 exports `commonRooms` with:

- `list(target)`
- `grant(target, house)`
- `revoke(target, house)`
- `clear(target)`
- `sync(player)`

The four valid House IDs are `gryffindor`, `hufflepuff`, `ravenclaw`, and `slytherin`.

The v0.13.0 `hmp-houses` README documents two supported staff-access paths:

1. Grant other-house common-room access to a character through `Houses.commonRooms.grant(...)`; or
2. Configure `commonRoomGroups` so members of listed `hmp-core` groups receive every common room.

These grants are character-scoped. If school appointments are account-scoped, the resource must deliberately reconcile access when a character loads or changes, and revoke grants when a staff appointment is removed. Do not assume assigning the Deputy title automatically grants room access.

**Host compatibility requirement:** the v0.13.0 `hmp-houses` documentation says common-room access requires HogwartsMP 1.11 or newer and `player.commonRooms`. On older hosts, grants may be stored but players will not be admitted. Confirm the live server host version before promising this feature.

## Confirmed player and command primitives

- `PlayerManager.getAll()` and `PlayerManager.getById(id)` are declared in the v0.13.0 Foundations type definitions.
- The previous school resource registered `/school` by listening to `chatCommand`, reading the raw command and argument array, and routing the `access` subcommand. This is a useful reference implementation, not a reason to copy the old school business logic.

## Resource and packaging lessons

- The previous `hmp-school` package uses `mafiahub.serverScripts` to load `dist/server.js`, `mafiahub.clientScripts` for the client entrypoint, and `mafiahub.files` for runtime UI assets.
- Its CI builds the server bundle and assembles a ZIP containing the resource folder. The game server does not run npm or a local build.
- For this project, establish a clean package manifest and CI pipeline early. Validate the exact runtime file list, metadata, dependency versions and ZIP structure before calling any release installable.
- Use only the required Foundations dependencies. A bundled UI using `Web` does not by itself require `hmp-ui`.

## Implementation cautions

- Keep temporary `/school access` grants distinct from elected Headmaster and appointed staff roles.
- Every caller of `/school access` may elect a Headmaster during the agreed testing phase. Election writes must be atomic and audited.
- Headmaster offline status must not change the persisted appointment or promote the Deputy automatically.
- Spectating is out of scope for Version 1.
- Verify command callback shape, event payloads, account/character identity and House integration against the exact pinned 0.13.0 types and live host before implementing.