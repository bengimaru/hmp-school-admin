# hmp-school-admin — installation

This resource is under active development. Do not install it on a live server until the release is marked tested.

## Requirements

- ArcaneMP scripting host compatible with Foundations 0.13.0.
- Foundations resources `hmp-mysql`, `hmp-core`, and `hmp-houses` from the same 0.13.0 pack.
- MySQL/MariaDB configured for Foundations.

## Install

1. Stop the server.
2. Extract the release ZIP.
3. Copy the included `hmp-school-admin` folder into the server's `resources` directory.
4. Copy `data/hmp-school-admin.example.json` to the server working directory as `data/hmp-school-admin.json`.
5. Set `ownerAccountIds` to the internal account ID(s) of the server owner in `hmp-core`. Leave the array empty only for UI/temporary-access testing; owner appointment controls will remain disabled.
6. Ensure the resource starts after Foundations. Its manifest declares the dependencies.
7. Start the server and check the resource log for the ready message.

No Node.js, npm, dependency installation, or build command is required on the game server.

## Commands

- `/school access` — temporary testing console access for the current connection.
- `/school menu` — opens the staff console for Headmaster and Deputy Headmaster.

Professors receive House access but do not receive the administration console.

## Important

- Staff appointments are account-scoped and persistent.
- House-room grants are applied to each active character through `hmp-houses`.
- Common-room entry requires HogwartsMP 1.11 or newer.
- Confirm the live ArcaneMP/HogwartsMP host version before relying on House access.
