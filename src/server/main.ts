import { readFileSync } from "node:fs";

type SchoolRole = "headmaster" | "deputy" | "professor";
type SchoolConfig = { ownerAccountIds: number[]; testingAccessEnabled: boolean };
type CoreApi = {
  sessions: { get(player: unknown): { playerId: number; account: { id: number }; character: { id: number } | null } | null; all(): Array<{ playerId:number; player: any; account: { id: number }; character: { id: number } | null }> };
};
type HousesApi = { commonRooms: { clear(target: any): Promise<number>; grant(target: any, house: HouseId): Promise<boolean> } };
type MySqlApi = { ready(): Promise<boolean>; migrate(name: string, migrations: Array<{version:number;name:string;up:string|string[]}>): Promise<unknown>; query(sql:string, values?:unknown[]): Promise<any[]>; transaction<T>(work:(tx:{query(sql:string,values?:unknown[]):Promise<any>})=>Promise<T>):Promise<T> };
type HouseId = "gryffindor" | "hufflepuff" | "ravenclaw" | "slytherin";
type Player = { id:number; nickname:string; sendChat(message:string):void; emit(event:string,payload:unknown):void };
const RESOURCE = "hmp-school-admin";
const HOUSES: HouseId[] = ["gryffindor","hufflepuff","ravenclaw","slytherin"];
const Core = Imports.get("hmp-core") as CoreApi;
const Houses = Imports.get("hmp-houses") as HousesApi;
const MySQL = Imports.get("hmp-mysql") as MySqlApi;
const accessSessions = new Set<number>();
let config: SchoolConfig = { ownerAccountIds: [], testingAccessEnabled: true };
let ready = false;

function loadConfig(): void {
  try {
    const parsed = JSON.parse(readFileSync("data/hmp-school-admin.json", "utf8")) as Partial<SchoolConfig>;
    config = {
      ownerAccountIds: Array.isArray(parsed.ownerAccountIds) ? parsed.ownerAccountIds.filter((n): n is number => Number.isSafeInteger(n) && n > 0) : [],
      testingAccessEnabled: parsed.testingAccessEnabled !== false
    };
  } catch {
    console.warn("[hmp-school-admin] data/hmp-school-admin.json not found; using safe testing defaults. Owner actions remain disabled until ownerAccountIds is configured.");
  }
}
function emitClient(player: Player, event: string, payload: unknown): void {
  // Match the Foundations hmp-ui convention for server-to-client event envelopes.
  player.emit(event, JSON.stringify(payload));
}
function sessionOf(player: Player) { return Core.sessions.get(player); }
function accountIdOf(player: Player): number | null { return sessionOf(player)?.account.id ?? null; }
function isOwner(player: Player): boolean { const id = accountIdOf(player); return id !== null && config.ownerAccountIds.includes(id); }
function temporaryAccess(player: Player): boolean { return accessSessions.has(player.id); }
async function roleOf(accountId: number): Promise<SchoolRole | null> {
  const rows = await MySQL.query("SELECT role FROM hmp_school_staff WHERE account_id = ? LIMIT 1", [accountId]);
  const role = rows[0]?.role;
  return role === "headmaster" || role === "deputy" || role === "professor" ? role : null;
}
async function writeAudit(actorId:number|null,targetId:number,action:string,details:unknown):Promise<void> {
  await MySQL.query("INSERT INTO hmp_school_audit (actor_account_id,target_account_id,action,details) VALUES (?,?,?,?)",
    [actorId,targetId,action,JSON.stringify(details ?? {})]);
}
async function syncHouseAccess(player: Player): Promise<void> {
  const session = sessionOf(player);
  if (!session?.character) return;
  const role = await roleOf(session.account.id);
  await Houses.commonRooms.clear(player);
  if (role === "headmaster" || role === "deputy" || role === "professor") {
    for (const house of HOUSES) await Houses.commonRooms.grant(player, house);
  }
}
async function syncAccountOnline(accountId:number):Promise<void> {
  for (const session of Core.sessions.all()) {
    if (session.account.id === accountId && session.character) {
      await syncHouseAccess(session.player as Player);
    }
  }
}
async function sendState(player:Player):Promise<void> {
  const accountId = accountIdOf(player);
  if (accountId === null) return;
  const role = await roleOf(accountId);
  const online = Core.sessions.all().map(s => ({
    playerId:s.playerId,
    accountId:s.account.id,
    characterId:s.character?.id ?? null,
    name:s.player.nickname ?? "Unknown",
    role: roleLabelCache.get(s.account.id) ?? null
  }));
  const owner = isOwner(player);
  emitClient(player, "hmp-school-admin:state", {
    ready:true, name:player.nickname, role, owner, canManageStaff: owner || role === "headmaster" || role === "deputy" || temporaryAccess(player), temporaryAccess:temporaryAccess(player),
    online, houses:HOUSES, notice: owner ? "Owner controls enabled." : "Testing console access."
  });
}
const roleLabelCache = new Map<number, SchoolRole>();
async function refreshRoleCache():Promise<void> {
  const rows = await MySQL.query("SELECT account_id, role FROM hmp_school_staff");
  roleLabelCache.clear();
  for (const row of rows) roleLabelCache.set(Number(row.account_id), row.role as SchoolRole);
}
async function appoint(actor:Player,targetAccountId:number,role:SchoolRole|null):Promise<void> {
  if (!Number.isSafeInteger(targetAccountId) || targetAccountId < 1) throw new Error("Invalid target account.");
  const actorId = accountIdOf(actor);
  if (actorId === null) throw new Error("Your school account is not ready.");
  const owner = isOwner(actor);
  const actorRole = await roleOf(actorId);
  const targetRole = await roleOf(targetAccountId);
  if (!owner) {
    // Temporary /school access users may appoint or remove any school role.
    // Appointed staff follow the narrower Headmaster/Deputy/Professor hierarchy.
    if (temporaryAccess(actor)) {
      // Full appointment authority for the current testing access route.
    } else if (actorRole === "headmaster") {
      if (role === "headmaster" || targetRole === "headmaster") throw new Error("Headmasters may appoint or remove Deputy Headmasters and Professors only.");
      if (role !== "deputy" && role !== "professor" && !(role === null && (targetRole === "deputy" || targetRole === "professor"))) throw new Error("Headmasters may appoint or remove Deputy Headmasters and Professors only.");
    } else if (actorRole === "deputy") {
      // Deputy may appoint an additional Headmaster for emergency coverage,
      // or appoint/remove Professors. Existing Headmasters are never removed by a Deputy.
      if (role !== "headmaster" && role !== "professor" && !(role === null && targetRole === "professor")) throw new Error("Deputy Headmasters may appoint Headmasters or Professors, and may only remove Professors.");
    } else {
      throw new Error("You do not have permission to manage school staff.");
    }
  }
  if (role === "headmaster") {
    // Headmaster appointments are additive and unlimited. This supports
    // concurrent leadership and emergency leave without displacing others.
    await MySQL.query("INSERT INTO hmp_school_staff (account_id, role, appointed_by) VALUES (?, 'headmaster', ?) ON DUPLICATE KEY UPDATE role='headmaster', appointed_by=VALUES(appointed_by)", [targetAccountId,actorId]);
  } else if (role) {
    await MySQL.query("INSERT INTO hmp_school_staff (account_id, role, appointed_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE role=VALUES(role), appointed_by=VALUES(appointed_by)", [targetAccountId,role,actorId]);
  } else {
    await MySQL.query("DELETE FROM hmp_school_staff WHERE account_id = ?", [targetAccountId]);
  }
  await writeAudit(actorId,targetAccountId,role ? "staff.appointed" : "staff.removed",{role});
  await refreshRoleCache();
  await syncAccountOnline(targetAccountId);
}
function decodeRequest(payload: unknown): Record<string, unknown> | null {
  let value = payload;
  // CEF window.callEvent forwards JSON text through Web.on/Events.emitServer.
  // Accept both JSON text and an already-decoded object, but never trust malformed input.
  if (typeof value === "string") {
    if (value.length > 8192) return null;
    try { value = JSON.parse(value) as unknown; } catch { return null; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

async function handleRequest(player:Player,payload:unknown):Promise<void> {
  const data = decodeRequest(payload);
  if (!ready || !data) return;
  const accountId = accountIdOf(player);
  const role = accountId === null ? null : await roleOf(accountId);
  if (!temporaryAccess(player) && role !== "headmaster" && role !== "deputy") return;
  try {
    if (data.action === "state") { await sendState(player); return; }
    if (data.action === "appoint") {
      const target = Number(data.accountId);
      const role = data.role === "headmaster" || data.role === "deputy" || data.role === "professor" ? data.role : null;
      await appoint(player,target,role);
      await sendState(player);
      emitClient(player, "hmp-school-admin:notice", {kind:"success",message:role ? "Staff appointment saved." : "Staff appointment removed."});
      return;
    }
    if (data.action === "close") { return; }
  } catch (error) {
    emitClient(player, "hmp-school-admin:notice", {kind:"error",message:error instanceof Error ? error.message : String(error)});
  }
}
async function initialize():Promise<void> {
  loadConfig();
  if (!(await MySQL.ready())) throw new Error("hmp-mysql is not ready; school administration will not start.");
  await MySQL.migrate(RESOURCE,[
    {version:1,name:"create school staff table",up:`CREATE TABLE IF NOT EXISTS hmp_school_staff (
      account_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
      role ENUM('headmaster','deputy','professor') NOT NULL,
      headmaster_slot TINYINT GENERATED ALWAYS AS (CASE WHEN role = 'headmaster' THEN 1 ELSE NULL END) STORED,
      appointed_by BIGINT UNSIGNED NULL,
      appointed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_hmp_school_single_headmaster (headmaster_slot)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`},
    {version:2,name:"create school audit table",up:`CREATE TABLE IF NOT EXISTS hmp_school_audit (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      actor_account_id BIGINT UNSIGNED NULL,
      target_account_id BIGINT UNSIGNED NOT NULL,
      action VARCHAR(64) NOT NULL,
      details JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_hmp_school_audit_target (target_account_id,created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`},
    {version:3,name:"allow multiple headmasters",up:`ALTER TABLE hmp_school_staff DROP INDEX uq_hmp_school_single_headmaster, DROP COLUMN headmaster_slot`}
  ]);
  await refreshRoleCache();
  ready = true;
  for (const session of Core.sessions.all()) if (session.character) await syncHouseAccess(session.player as Player);
  console.log("[hmp-school-admin] Administration service ready.");
}
Events.on("resourceStart",(name?:string) => { if (!name || name === RESOURCE) initialize().catch(e => console.error("[hmp-school-admin] Startup failed:",e)); });
Events.on("resourceStop",(name?:string) => { if (!name || name === RESOURCE) { ready = false; accessSessions.clear(); } });
Events.on("chatCommand",(player:Player,message:unknown,rawCommand:unknown,rawArgs:unknown) => {
  // Foundations versions may expose the raw message and parsed command differently.
  // Inspect both values so "/school access" works whether command is "school"
  // or contains the complete command text.
  const normalize = (value:unknown) => String(value ?? "").trim().toLowerCase().replace(/^\/+/, "").split(/\s+/).filter(Boolean);
  const messageWords = normalize(message);
  const commandWords = normalize(rawCommand);
  const args = Array.isArray(rawArgs) ? rawArgs.map(String).map(v=>v.trim().toLowerCase()).filter(Boolean) : [];
  const all = [messageWords,commandWords];
  const isSchool = all.some(words=>words[0] === "school") || (commandWords[0] === "access" && messageWords[0] === "school");
  if (!isSchool) return;
  const sub = (args[0] ?? (messageWords[0] === "school" ? messageWords[1] : undefined) ?? (commandWords[0] === "school" ? commandWords[1] : undefined) ?? (commandWords[0] === "access" ? commandWords[0] : undefined) ?? "").toLowerCase();
  if (sub === "access") {
    if (!config.testingAccessEnabled) { player.sendChat("School testing access is disabled."); return; }
    accessSessions.add(player.id);
    emitClient(player, "hmp-school-admin:open", {mode:"testing"});
    console.log(`[hmp-school-admin] Temporary console access opened for player ${player.id}.`);
    return;
  }
  if (sub === "menu") {
    const accountId = accountIdOf(player);
    if (accountId === null) { player.sendChat("Your school account is not ready."); return; }
    roleOf(accountId).then(role => {
      if (role === "headmaster" || role === "deputy") emitClient(player, "hmp-school-admin:open", {mode:"staff"});
      else player.sendChat("You are not authorised to open the school administration console.");
    }).catch(e => { console.error("[hmp-school-admin] Menu check failed:",e); player.sendChat("Unable to check school permissions. Please check server console."); });
  }
});
Events.onClient("hmp-school-admin:request",(player:Player,payload:unknown) => handleRequest(player,payload));
Events.on("hmp:character:loaded",(payload:unknown) => {
  const value = payload as {session?:{player?:Player}};
  if (value?.session?.player) syncHouseAccess(value.session.player).catch(e => console.error("[hmp-school-admin] House access sync failed:",e));
});
Events.on("hmp:character:unloading",(payload:unknown) => {
  const value = payload as {session?:{player?:Player}};
  if (value?.session?.player) Houses.commonRooms.clear(value.session.player).catch(e => console.error("[hmp-school-admin] House access cleanup failed:",e));
});
Events.on("playerDisconnect",(player:Player) => { accessSessions.delete(player.id); });
