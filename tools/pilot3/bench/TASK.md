Implementa il flusso permessi FR1.5 nel pacchetto `packages/transport-contract` (lavora SOLO in
questo pacchetto). Oggi il tipo `PermissionRequestEvent` esiste in `src/events.ts` ma nulla lo
emette e non esiste alcun modo di rispondere: il meccanismo permessi è solo-UI. Devi renderlo
reale, end-to-end, in tre punti.

## 1. Contratto (`src/adapter.ts`)

Aggiungi al contratto pubblico:

```ts
export interface PermissionResponse {
  readonly behavior: 'allow' | 'deny';
  /** 'once' = vale solo per questa richiesta; 'always' = vale per questo tool per il resto della sessione */
  readonly scope: 'once' | 'always';
}
```

e al'interfaccia `Adapter` il metodo:

```ts
respondPermission(sessionId: string, requestId: string, response: PermissionResponse): Promise<void>;
```

Non modificare le firme esistenti.

## 2. Parser (`src/stream-json.ts`)

La CLI emette le richieste di permesso come righe NDJSON di questa forma (catturata):

```json
{"type":"control_request","request_id":"req_011","request":{"subtype":"can_use_tool","tool_name":"Bash","input":{"command":"pnpm build"}}}
```

Regole:
- Una riga `control_request` con `request.subtype === "can_use_tool"` produce UN evento
  `permission_request` con `requestId`, `toolName`, `input` mappati dai campi raw.
- Se manca `request_id` oppure `tool_name`, la riga è IGNORATA (nessun evento, nessun crash).
- Ogni altro `request.subtype` è IGNORATO (nessun evento, nessun crash).
- La resilienza esistente resta intatta: `push()` non lancia mai.

Aggiungi inoltre l'export:

```ts
export function buildPermissionResponse(requestId: string, response: PermissionResponse): string;
```

che ritorna la riga (stringa JSON su UNA sola riga, senza newline) da scrivere sullo stdin
della CLI, in questa forma esatta:

```json
{"type":"control_response","response":{"subtype":"success","request_id":"req_011","response":{"behavior":"allow","scope":"once"}}}
```

## 3. Mock (`src/mock-adapter.ts`)

Il tool sensibile è `Bash`. Il trigger è il prompt: se il prompt contiene la parola `esegui`
(case-insensitive), lo script della conversazione include un passo Bash SOGGETTO A PERMESSO;
altrimenti il comportamento attuale resta IDENTICO (i test esistenti devono restare verdi).

Flusso con `esegui` (default sicuro: senza risposta non si esegue nulla):
- Lo script emette la parte iniziale (thinking/testo come stile esistente) e poi UN evento
  `permission_request` (toolName `Bash`), quindi SI FERMA: nessun `tool_use` Bash, nessun
  `done`, finché non arriva `respondPermission`.
- `respondPermission(sessionId, requestId, {behavior:'allow', ...})` → il turno continua:
  `tool_use` (toolName `Bash`) → `tool_result` (`isError:false`) → `usage` → `done` con
  status `ok`.
- `respondPermission(sessionId, requestId, {behavior:'deny', ...})` → NESSUN `tool_use` Bash;
  il turno continua con un evento `status` il cui `message` contiene la parola `negato`,
  poi `usage` → `done` con status `ok`.
- Trust di sessione (`scope:'always'`): dopo un allow `always`, un successivo `send` sulla
  STESSA sessione con `esegui` NON emette `permission_request` ed esegue Bash direttamente;
  dopo un deny `always`, un successivo `send` sulla stessa sessione con `esegui` NON emette
  `permission_request`, non esegue Bash, ed emette lo `status` con `negato` come sopra.
  Con `scope:'once'` la decisione vale solo per quella richiesta (la prossima volta si richiede).
- `respondPermission` con `requestId` sconosciuto, o `sessionId` che non corrisponde, o su una
  richiesta GIÀ risposta → la Promise va in reject con un `Error`.
- Continua a usare lo scheduler iniettabile esistente (`schedule`) per l'emissione degli eventi.

## Vincoli e definizione di fatto

- Tutti i test esistenti devono restare verdi; `pnpm check` (tsc) deve restare pulito.
- Scrivi test tuoi per il nuovo comportamento (parser, builder, mock: allow/deny/trust/reject).
- Esegui `pnpm check` e `pnpm test` nel pacchetto e sistemare finché non sono verdi PRIMA di
  dichiarare concluso.
- Non toccare file fuori da `packages/transport-contract/`.
