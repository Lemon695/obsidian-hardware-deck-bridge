import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chmod, mkdtemp, realpath, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import esbuild from 'esbuild';

// Bundle testable 5-layer TS modules (zero Obsidian runtime dependency) into a temp ESM file.
async function loadCoreModules() {
	const dir = await mkdtemp(join(tmpdir(), 'hdb-test-build-'));
	const outFile = join(dir, 'core.mjs');
	await esbuild.build({
		stdin: {
			contents: `
				export * from './src/core/settings.ts';
				export * from './src/core/module-manager.ts';
				export * from './src/shared/allowlist-codec.ts';
				export * from './src/shared/protocol.ts';
				export * from './src/shared/window-guard.ts';
				export * from './src/modules/bridge/bridge-client.ts';
				export { bridgeI18n } from './src/i18n/modules/bridge.ts';
				export { allowlistI18n } from './src/i18n/modules/allowlist.ts';
			`,
			resolveDir: process.cwd(),
			loader: 'ts',
		},
		bundle: true,
		format: 'esm',
		platform: 'node',
		outfile: outFile,
	});
	const mod = await import(`file://${outFile}`);
	return { mod, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

function createFakeWindow({ focused = true } = {}) {
	let isFocused = focused;
	const doc = {
		visibilityState: 'visible',
		hasFocus: () => isFocused,
	};
	const win = { closed: false, document: doc };
	doc.defaultView = win;
	const container = { ownerDocument: doc, isConnected: true };
	return {
		win,
		container,
		setFocused(next) {
			isFocused = next;
		},
	};
}

test('settings normalization, intent lookup, and JSON import/export are safe and idempotent', async () => {
	const { mod, cleanup } = await loadCoreModules();
	try {
		const normalized = mod.normalizeSettings({
			enabled: true,
			endpointMode: 'custom',
			customEndpoint: '  /tmp/custom.sock  ',
			reconnectIntervalMs: 500, // below min 1000 -> fallback to default 4000
			allowlist: [
				{ alias: 'demo.open-panel', commandId: 'demo-plugin:open-panel', label: 'Open Panel' },
				{ alias: 'demo.open-panel', commandId: 'duplicate:ignored' },
				{ alias: 'bad alias with spaces', commandId: 'bad:cmd' },
				{ alias: '', commandId: 'demo-plugin:format-note' },
			],
		});

		assert.equal(normalized.endpointMode, 'custom');
		assert.equal(normalized.customEndpoint, '/tmp/custom.sock');
		assert.equal(normalized.reconnectIntervalMs, 4000);
		assert.equal(normalized.allowlist.length, 2);
		assert.equal(normalized.allowlist[0].alias, 'demo.open-panel');
		assert.equal(normalized.allowlist[1].alias, 'demo-plugin:format-note');

		const lookup = mod.buildIntentLookup(normalized.allowlist);
		assert.equal(lookup.get('demo.open-panel'), 'demo-plugin:open-panel');
		assert.equal(lookup.get('demo-plugin:format-note'), 'demo-plugin:format-note');

		const exported = mod.exportAllowlistJson(normalized.allowlist);
		const reimported = mod.parseImportedAllowlist(exported);
		assert.deepEqual(reimported, normalized.allowlist);
	} finally {
		await cleanup();
	}
});

test('connectBridgePeer executes allowlisted command over private 0700/0600 Unix socket and aborts on focus loss', async () => {
	const { mod, cleanup } = await loadCoreModules();
	const sockDir = await realpath(await mkdtemp(join(tmpdir(), 'hdb-sock-')));
	await chmod(sockDir, 0o700);
	const sockPath = join(sockDir, 'bridge.sock');

	const executed = [];
	const { win, container, setFocused } = createFakeWindow({ focused: true });
	const app = {
		workspace: { containerEl: container },
		commands: {
			findCommand: (id) =>
				id === 'demo-plugin:open-panel'
					? { id, name: 'Open panel' }
					: undefined,
			executeCommandById: (id) => {
				executed.push(id);
				return true;
			},
		},
	};
	const lookup = new Map([['demo.open-panel', 'demo-plugin:open-panel']]);
	const panel = mod.bindFocusedWindow(app, win, (intent) => lookup.get(intent));

	let serverSocket = null;
	const receivedFrames = [];
	const server = createServer((s) => {
		serverSocket = s;
		mod.attachFrameReader(s, (frame) => {
			receivedFrames.push(frame);
			if (frame.type === 'hello') {
				mod.sendFrame(s, { type: 'ready', version: 1 });
			}
		});
	});
	await new Promise((resolve) => server.listen(sockPath, resolve));
	await chmod(sockPath, 0o600);

	let triggerBlur = null;
	const peer = mod.connectBridgePeer(sockPath, panel, {
		watchWindow: (onLost) => {
			triggerBlur = onLost;
			return () => {
				triggerBlur = null;
			};
		},
	});

	try {
		await peer.ready;
		assert.equal(receivedFrames[0].type, 'hello');

		const req1 = randomUUID();
		mod.sendFrame(serverSocket, {
			type: 'probe',
			requestId: req1,
			intent: 'demo.open-panel',
			deadlineMs: Date.now() + 2000,
		});
		await new Promise((r) => setTimeout(r, 30));
		const offer1 = receivedFrames.find((f) => f.type === 'offer' && f.requestId === req1);
		assert.equal(offer1.status, 'eligible');
		assert.ok(mod.isUuidV4(offer1.ticket));

		mod.sendFrame(serverSocket, {
			type: 'commit',
			requestId: req1,
			ticket: offer1.ticket,
		});
		await new Promise((r) => setTimeout(r, 30));
		const result1 = receivedFrames.find((f) => f.type === 'result' && f.requestId === req1);
		assert.equal(result1.status, 'accepted');
		assert.deepEqual(executed, ['demo-plugin:open-panel']);

		const req2 = randomUUID();
		mod.sendFrame(serverSocket, {
			type: 'probe',
			requestId: req2,
			intent: 'secret.unlisted',
			deadlineMs: Date.now() + 2000,
		});
		await new Promise((r) => setTimeout(r, 30));
		const offer2 = receivedFrames.find((f) => f.type === 'offer' && f.requestId === req2);
		assert.equal(offer2.status, 'command_unavailable');

		const req3 = randomUUID();
		mod.sendFrame(serverSocket, {
			type: 'probe',
			requestId: req3,
			intent: 'demo.open-panel',
			deadlineMs: Date.now() + 2000,
		});
		await new Promise((r) => setTimeout(r, 30));
		const offer3 = receivedFrames.find((f) => f.type === 'offer' && f.requestId === req3);
		assert.equal(offer3.status, 'eligible');

		triggerBlur?.();
		mod.sendFrame(serverSocket, {
			type: 'commit',
			requestId: req3,
			ticket: offer3.ticket,
		});
		await new Promise((r) => setTimeout(r, 30));
		const result3 = receivedFrames.find((f) => f.type === 'result' && f.requestId === req3);
		assert.equal(result3.status, 'target_changed');
		assert.equal(executed.length, 1);

		setFocused(false);
		const req4 = randomUUID();
		mod.sendFrame(serverSocket, {
			type: 'probe',
			requestId: req4,
			intent: 'demo.open-panel',
			deadlineMs: Date.now() + 2000,
		});
		await new Promise((r) => setTimeout(r, 30));
		const offer4 = receivedFrames.find((f) => f.type === 'offer' && f.requestId === req4);
		assert.equal(offer4.status, 'not_focused');
	} finally {
		peer.close();
		await new Promise((resolve) => server.close(resolve));
		await rm(sockDir, { recursive: true, force: true });
		await cleanup();
	}
});

test('verifyEndpoint rejects non-private socket directories and insecure socket permissions', async () => {
	const { mod, cleanup } = await loadCoreModules();
	const sockDir = await realpath(await mkdtemp(join(tmpdir(), 'hdb-perm-')));
	const sockPath = join(sockDir, 'bridge.sock');
	const server = createServer();
	await new Promise((resolve) => server.listen(sockPath, resolve));
	try {
		await chmod(sockDir, 0o755);
		await chmod(sockPath, 0o600);
		await assert.rejects(() => mod.verifyEndpoint(sockPath, 'darwin'), /0700/);

		await chmod(sockDir, 0o700);
		await chmod(sockPath, 0o644);
		await assert.rejects(() => mod.verifyEndpoint(sockPath, 'darwin'), /0600/);

		await chmod(sockPath, 0o600);
		await assert.doesNotReject(() => mod.verifyEndpoint(sockPath, 'darwin'));

		await assert.doesNotReject(() => mod.verifyEndpoint('\\\\.\\pipe\\mirabox-obsidian-bridge', 'win32'));
		await assert.rejects(() => mod.verifyEndpoint('C:\\temp\\bad.sock', 'win32'), /\\\\\.\\pipe/);
	} finally {
		await new Promise((resolve) => server.close(resolve));
		await rm(sockDir, { recursive: true, force: true });
		await cleanup();
	}
});

test('ModuleManager orchestrates ordered load / reverse unload and i18n dictionaries have complete zh/en parity', async () => {
	const { mod, cleanup } = await loadCoreModules();
	try {
		const events = [];
		const manager = new mod.ModuleManager({ settings: { moduleEnabled: {} } });
		manager.register({
			id: 'alpha',
			name: () => 'Alpha',
			description: () => '',
			onload: () => events.push('load:alpha'),
			onunload: () => events.push('unload:alpha'),
		});
		manager.register({
			id: 'beta',
			name: () => 'Beta',
			description: () => '',
			onload: () => events.push('load:beta'),
			onunload: () => events.push('unload:beta'),
		});
		assert.throws(() =>
			manager.register({
				id: 'alpha',
				name: () => 'Dup',
				description: () => '',
				onload: () => {},
				onunload: () => {},
			}),
		);
		await manager.loadAll();
		assert.equal(manager.isLoaded('alpha'), true);
		assert.equal(manager.isLoaded('beta'), true);
		manager.unloadAll();
		assert.deepEqual(events, ['load:alpha', 'load:beta', 'unload:beta', 'unload:alpha']);

		// Every i18n module dictionary must have identical zh & en keys with non-empty values
		for (const dict of [mod.bridgeI18n, mod.allowlistI18n]) {
			const zhKeys = Object.keys(dict.zh).sort();
			const enKeys = Object.keys(dict.en).sort();
			assert.deepEqual(zhKeys, enKeys);
			for (const k of zhKeys) {
				assert.ok(typeof dict.zh[k] === 'string' && dict.zh[k].trim().length > 0, `empty zh.${k}`);
				assert.ok(typeof dict.en[k] === 'string' && dict.en[k].trim().length > 0, `empty en.${k}`);
			}
		}
	} finally {
		await cleanup();
	}
});

test('multi-vault peers share one local socket with zero conflict and strict focused-window routing', async () => {
	const { mod, cleanup } = await loadCoreModules();
	const sockDir = await realpath(await mkdtemp(join(tmpdir(), 'hdb-multi-')));
	await chmod(sockDir, 0o700);
	const sockPath = join(sockDir, 'bridge.sock');

	function createVaultPeer(commandId, initiallyFocused) {
		const executed = [];
		const { win, container, setFocused } = createFakeWindow({ focused: initiallyFocused });
		const app = {
			workspace: { containerEl: container },
			commands: {
				findCommand: (id) => (id === commandId ? { id, name: commandId } : undefined),
				executeCommandById: (id) => {
					executed.push(id);
					return true;
				},
			},
		};
		const lookup = new Map([['shared.action', commandId]]);
		const panel = mod.bindFocusedWindow(app, win, (intent) => lookup.get(intent));
		const peer = mod.connectBridgePeer(sockPath, panel, {
			watchWindow: () => () => {},
		});
		return { peer, executed, setFocused };
	}

	const clients = new Set();
	const offersByReq = new Map();
	const resultsByReq = new Map();
	const server = createServer((socket) => {
		clients.add(socket);
		socket.on('close', () => clients.delete(socket));
		mod.attachFrameReader(socket, (frame) => {
			if (frame.type === 'hello') {
				mod.sendFrame(socket, { type: 'ready', version: 1 });
			} else if (frame.type === 'offer') {
				const list = offersByReq.get(frame.requestId) ?? [];
				list.push({ socket, frame });
				offersByReq.set(frame.requestId, list);
			} else if (frame.type === 'result') {
				resultsByReq.set(frame.requestId, frame);
			}
		});
	});
	await new Promise((resolve) => server.listen(sockPath, resolve));
	await chmod(sockPath, 0o600);

	const vaultA = createVaultPeer('demo-plugin:vault-a-action', true);
	const vaultB = createVaultPeer('demo-plugin:vault-b-action', false);

	async function dispatchViaHub(intent) {
		const requestId = randomUUID();
		offersByReq.set(requestId, []);
		for (const client of clients) {
			mod.sendFrame(client, {
				type: 'probe',
				requestId,
				intent,
				deadlineMs: Date.now() + 2000,
			});
		}
		await new Promise((r) => setTimeout(r, 40));
		const offers = offersByReq.get(requestId) ?? [];
		const eligible = offers.filter((o) => o.frame.status === 'eligible');
		if (eligible.length !== 1) {
			return { outcome: eligible.length > 1 ? 'target_ambiguous' : 'no_eligible', offers };
		}
		const winner = eligible[0];
		mod.sendFrame(winner.socket, {
			type: 'commit',
			requestId,
			ticket: winner.frame.ticket,
		});
		await new Promise((r) => setTimeout(r, 40));
		return { outcome: resultsByReq.get(requestId)?.status ?? 'missing_result', offers };
	}

	try {
		await Promise.all([vaultA.peer.ready, vaultB.peer.ready]);
		assert.equal(clients.size, 2);

		// 1. Vault A focused, Vault B background -> executes ONLY in Vault A
		const r1 = await dispatchViaHub('shared.action');
		assert.equal(r1.outcome, 'accepted');
		assert.equal(r1.offers.length, 2);
		assert.deepEqual(vaultA.executed, ['demo-plugin:vault-a-action']);
		assert.deepEqual(vaultB.executed, []);

		// 2. Focus switches to Vault B -> executes ONLY in Vault B
		vaultA.setFocused(false);
		vaultB.setFocused(true);
		const r2 = await dispatchViaHub('shared.action');
		assert.equal(r2.outcome, 'accepted');
		assert.deepEqual(vaultA.executed, ['demo-plugin:vault-a-action']);
		assert.deepEqual(vaultB.executed, ['demo-plugin:vault-b-action']);

		// 3. Ambiguous dual-focus race -> hub refuses commit, zero extra executions
		vaultA.setFocused(true);
		vaultB.setFocused(true);
		const r3 = await dispatchViaHub('shared.action');
		assert.equal(r3.outcome, 'target_ambiguous');
		assert.equal(vaultA.executed.length, 1);
		assert.equal(vaultB.executed.length, 1);
	} finally {
		vaultA.peer.close();
		vaultB.peer.close();
		await new Promise((resolve) => server.close(resolve));
		await rm(sockDir, { recursive: true, force: true });
		await cleanup();
	}
});
