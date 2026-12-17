# Implementation notes

## Current implementation direction

- One resource named `hmp-school-admin`; its web UI ships in `web/`.
- Server authority and persisted appointments are separate from temporary `/school access` test access.
- `hmp-core` sessions supply the stable internal account ID.
- `hmp-mysql` owns resource tables and migrations.
- `hmp-houses` common-room grants are character-scoped; on character load, the active character is reconciled against the account's staff role.
- Headmaster, Deputy Headmaster and Professor are distinct appointments. Professors do not receive the admin menu.
- Owner appointment controls are fail-closed until the server owner account ID is configured.
- Spectating, attendance and academic/class features remain excluded.

## Verification gates

1. Compile server and client against the exact installed `@hogwartsmp/types` contract.
2. Verify the migration and appointment writes against the supported MySQL/MariaDB versions.
3. Verify Web-view callbacks and client/server event payloads in-game.
4. Verify all four common-room grants on the actual HogwartsMP host.
5. Build a ZIP and inspect that it contains the resource manifest, precompiled scripts and UI, with no npm runtime requirement.
6. Complete an in-game smoke test before calling the release ready.
