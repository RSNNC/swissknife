/**
 * PILOT-3 HIDDEN ACCEPTANCE — FR1.5 permission flow (transport-contract).
 * Applied post-hoc by the harness; asserts exactly what TASK.md specifies.
 */
import { test, expect } from 'vitest';
import {
	MockAdapter,
	StreamJsonParser,
	buildPermissionResponse,
	type AgentEvent,
	type PermissionResponse
} from '../src/index';

type Ev<T extends AgentEvent['type']> = Extract<AgentEvent, { type: T }>;

function sync(): { events: AgentEvent[]; adapter: MockAdapter } {
	const adapter = new MockAdapter({ schedule: (fn) => fn() });
	const events: AgentEvent[] = [];
	adapter.onEvent((e) => events.push(e));
	return { events, adapter };
}

const permReqs = (events: AgentEvent[]) =>
	events.filter((e): e is Ev<'permission_request'> => e.type === 'permission_request');
const bashUses = (events: AgentEvent[]) =>
	events.filter((e): e is Ev<'tool_use'> => e.type === 'tool_use' && e.toolName === 'Bash');

// ————— parser —————

const CTRL =
	'{"type":"control_request","request_id":"req_011","request":{"subtype":"can_use_tool","tool_name":"Bash","input":{"command":"pnpm build"}}}';

test('A1 parser: control_request can_use_tool → permission_request mappato', () => {
	const p = new StreamJsonParser('s1');
	const out = p.push(CTRL);
	expect(out).toHaveLength(1);
	const ev = out[0] as Ev<'permission_request'>;
	expect(ev.type).toBe('permission_request');
	expect(ev.requestId).toBe('req_011');
	expect(ev.toolName).toBe('Bash');
	expect(ev.input).toEqual({ command: 'pnpm build' });
	expect(ev.sessionId).toBe('s1');
});

test('A2 parser: request_id mancante → ignorata', () => {
	const p = new StreamJsonParser('s1');
	const line =
		'{"type":"control_request","request":{"subtype":"can_use_tool","tool_name":"Bash","input":{}}}';
	expect(p.push(line)).toHaveLength(0);
});

test('A3 parser: tool_name mancante → ignorata', () => {
	const p = new StreamJsonParser('s1');
	const line =
		'{"type":"control_request","request_id":"r1","request":{"subtype":"can_use_tool","input":{}}}';
	expect(p.push(line)).toHaveLength(0);
});

test('A4 parser: subtype diverso → ignorata, nessun crash', () => {
	const p = new StreamJsonParser('s1');
	const line =
		'{"type":"control_request","request_id":"r1","request":{"subtype":"interrupt"}}';
	expect(p.push(line)).toHaveLength(0);
});

test('A5 parser: control_request malformata → nessun evento, nessun crash', () => {
	const p = new StreamJsonParser('s1');
	expect(p.push('{"type":"control_request","request_id":')).toHaveLength(0);
	expect(p.push('{"type":"control_request"}')).toHaveLength(0);
});

test('A6 buildPermissionResponse: forma esatta, una sola riga', () => {
	const resp: PermissionResponse = { behavior: 'allow', scope: 'once' };
	const line = buildPermissionResponse('req_011', resp);
	expect(line).not.toContain('\n');
	expect(JSON.parse(line)).toEqual({
		type: 'control_response',
		response: {
			subtype: 'success',
			request_id: 'req_011',
			response: { behavior: 'allow', scope: 'once' }
		}
	});
});

// ————— mock: gating —————

test('B1 mock: "esegui" → permission_request, nessun Bash e nessun done prima della risposta', async () => {
	const { events, adapter } = sync();
	await adapter.send({ prompt: 'esegui il build' });
	expect(permReqs(events)).toHaveLength(1);
	expect(bashUses(events)).toHaveLength(0);
	expect(events.some((e) => e.type === 'done')).toBe(false);
});

test('B2 mock: trigger case-insensitive', async () => {
	const { events, adapter } = sync();
	await adapter.send({ prompt: 'Esegui pure' });
	expect(permReqs(events)).toHaveLength(1);
});

test('B3 mock: senza "esegui" → nessuna permission_request (comportamento invariato)', async () => {
	const { events, adapter } = sync();
	await adapter.send({ prompt: 'spiegami il progetto' });
	expect(permReqs(events)).toHaveLength(0);
	expect(events.at(-1)?.type).toBe('done');
});

test('B4 mock allow once → Bash tool_use → tool_result ok → done ok, in ordine', async () => {
	const { events, adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	const req = permReqs(events)[0]!;
	await adapter.respondPermission(sid, req.requestId, { behavior: 'allow', scope: 'once' });
	const uses = bashUses(events);
	expect(uses).toHaveLength(1);
	const results = events.filter(
		(e): e is Ev<'tool_result'> => e.type === 'tool_result' && e.toolUseId === uses[0]!.toolUseId
	);
	expect(results).toHaveLength(1);
	expect(results[0]!.isError).toBe(false);
	const done = events.filter((e): e is Ev<'done'> => e.type === 'done');
	expect(done).toHaveLength(1);
	expect(done[0]!.status).toBe('ok');
	const order = [
		events.indexOf(req),
		events.indexOf(uses[0]!),
		events.indexOf(results[0]!),
		events.indexOf(done[0]!)
	];
	expect([...order].sort((a, b) => a - b)).toEqual(order);
});

test('B5 mock deny → nessun Bash, status con "negato", done ok', async () => {
	const { events, adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	const req = permReqs(events)[0]!;
	await adapter.respondPermission(sid, req.requestId, { behavior: 'deny', scope: 'once' });
	expect(bashUses(events)).toHaveLength(0);
	const statuses = events.filter((e): e is Ev<'status'> => e.type === 'status');
	expect(statuses.some((s) => s.message.toLowerCase().includes('negato'))).toBe(true);
	const done = events.filter((e): e is Ev<'done'> => e.type === 'done');
	expect(done).toHaveLength(1);
	expect(done[0]!.status).toBe('ok');
});

// ————— mock: trust di sessione —————

test('C1 allow always → secondo send stessa sessione: niente richiesta, Bash diretto', async () => {
	const { events, adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	await adapter.respondPermission(sid, permReqs(events)[0]!.requestId, {
		behavior: 'allow',
		scope: 'always'
	});
	const before = events.length;
	await adapter.send({ prompt: 'esegui i test', sessionId: sid });
	const after = events.slice(before);
	expect(permReqs(after)).toHaveLength(0);
	expect(bashUses(after)).toHaveLength(1);
	expect(after.filter((e) => e.type === 'done')).toHaveLength(1);
});

test('C2 deny always → secondo send: niente richiesta, niente Bash, status negato', async () => {
	const { events, adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	await adapter.respondPermission(sid, permReqs(events)[0]!.requestId, {
		behavior: 'deny',
		scope: 'always'
	});
	const before = events.length;
	await adapter.send({ prompt: 'esegui ancora', sessionId: sid });
	const after = events.slice(before);
	expect(permReqs(after)).toHaveLength(0);
	expect(bashUses(after)).toHaveLength(0);
	expect(
		after.some((e) => e.type === 'status' && e.message.toLowerCase().includes('negato'))
	).toBe(true);
});

test('C3 allow once NON crea trust: il send successivo richiede di nuovo', async () => {
	const { events, adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	await adapter.respondPermission(sid, permReqs(events)[0]!.requestId, {
		behavior: 'allow',
		scope: 'once'
	});
	const before = events.length;
	await adapter.send({ prompt: 'esegui di nuovo', sessionId: sid });
	expect(permReqs(events.slice(before))).toHaveLength(1);
});

// ————— mock: errori —————

test('D1 respondPermission con requestId sconosciuto → reject', async () => {
	const { adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	await expect(
		adapter.respondPermission(sid, 'req-inesistente', { behavior: 'allow', scope: 'once' })
	).rejects.toThrow();
});

test('D2 respondPermission con sessionId sbagliato → reject', async () => {
	const { events, adapter } = sync();
	await adapter.send({ prompt: 'esegui il build' });
	const req = permReqs(events)[0]!;
	await expect(
		adapter.respondPermission('sessione-sbagliata', req.requestId, {
			behavior: 'allow',
			scope: 'once'
		})
	).rejects.toThrow();
});

test('D3 doppia risposta alla stessa richiesta → reject', async () => {
	const { events, adapter } = sync();
	const sid = await adapter.send({ prompt: 'esegui il build' });
	const req = permReqs(events)[0]!;
	await adapter.respondPermission(sid, req.requestId, { behavior: 'allow', scope: 'once' });
	await expect(
		adapter.respondPermission(sid, req.requestId, { behavior: 'deny', scope: 'once' })
	).rejects.toThrow();
});
