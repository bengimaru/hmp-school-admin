# Project scope — hmp-school-admin

## Purpose
A standalone Hogwarts School Administration Console for NiskalaRP, built as a single installable ArcaneMP resource and inspired by the administrative workflow of txAdmin.

## Agreed version 1 requirements

- Own UI bundled inside this resource; no separate UI resource.
- /school access is temporarily public during testing. Every player who executes it receives temporary console access and may elect a Headmaster.
- /school menu is for appointed school staff and must enforce rank permissions server-side.
- Headmaster: full school administration permissions.
- Deputy Headmaster: limited administration permissions, below Headmaster.
- Professor: House-room access only; no administration console.
- Headmaster remains appointed when offline. No automatic promotion or succession on disconnect.
- Headmaster, Deputy Headmaster and Professors can enter all House rooms. Students retain their assigned-House access. Ordinary players have no House-room access.
- Include an online teacher list, staff appointment management, House access integration, and audit logging.
- Spectating is explicitly excluded from version 1. FiveM spectating is only a future design reference; any later implementation must use ArcaneMP/Foundation APIs.

## Installation and release requirements

- Deliver one complete ZIP containing the hmp-school-admin resource.
- Include precompiled server output (for example, dist/server.js) and all runtime UI/client/config/data files.
- No Node.js/npm installation, dependency installation, or build command may be required on the game server.
- Build and verification may run in development/CI. Package validation must confirm all runtime files are present and no separate UI resource is required.
- Do not call the resource ready for production until CI passes and the developer completes an in-game smoke test.

## Architecture principles

- Treat the previous hmp-school repository as reference material only; do not copy its application architecture or database schema wholesale.
- Verify ArcaneMP Foundations APIs before implementing commands, player lookup, UI events, persistence, or House-room integration.
- Enforce permissions on the server, not only by hiding UI controls.
- Keep temporary test access clearly separated from permanent staff rank assignments.
- Protect elections and staff changes against concurrent or conflicting updates.
- Keep the implementation modular so temporary testing rules can later be replaced without redesigning the whole resource.

## Out of scope for version 1

- Spectating / camera monitoring.
- Attendance, class management, grades, and other academic features.
- Permanent owner restrictions and final Headmaster election policy; these will be discussed later.