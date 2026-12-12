import { lstat, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, normalize } from 'node:path';
import type { Socket } from 'node:net';

export const WIRE_VERSION = 1;
export const DISPATCH_BUDGET_MS = 3000;
export const MAX_FRAME_BYTES = 1024;
export const MAX_BUFFER_BYTES = 8192;

const UUID_V4_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const WINDOWS_PIPE_RE = /^\\\\\.\\pipe\\[A-Za-z0-9._-]{1,120}$/;

/**
 * Returns the default local IPC endpoint path for the current desktop OS.
 * On macOS this matches MiraBox Bridge Hub (`~/Library/Application Support/MiraBoxBridge/Obsidian/r/bridge.sock`).
 */
export function defaultEndpointPath(
	platform: NodeJS.Platform = process.platform,
	homeDir: string = homedir(),
	xdgRuntimeDir: string | undefined = process.env.XDG_RUNTIME_DIR,
): string {
	if (platform === 'win32') {
		return '\\\\.\\pipe\\mirabox-obsidian-bridge';
	}
	if (platform === 'darwin') {
		return join(homeDir, 'Library', 'Application Support', 'MiraBoxBridge', 'Obsidian', 'r', 'bridge.sock');
	}
	const runtimeRoot = xdgRuntimeDir && isAbsolute(xdgRuntimeDir) ? xdgRuntimeDir : homeDir;
	return join(runtimeRoot, '.mirabox-bridge', 'obsidian', 'bridge.sock');
}

export function isUuidV4(value: unknown): value is string {
	return typeof value === 'string' && value.length === 36 && UUID_V4_RE.test(value);
}

export function isDeadlineLive(deadlineMs: unknown, nowMs: number): deadlineMs is number {
	return (
		typeof deadlineMs === 'number' &&
		Number.isSafeInteger(deadlineMs) &&
		deadlineMs > nowMs &&
		deadlineMs - nowMs <= DISPATCH_BUDGET_MS
	);
}

export function hasExactKeys(
	value: unknown,
	keys: readonly string[],
): value is Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const rec = value as Record<string, unknown>;
	const actual = Object.keys(rec);
	return actual.length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(rec, k));
}

export function isWindowsNamedPipe(endpoint: string): boolean {
	return WINDOWS_PIPE_RE.test(endpoint);
}

/**
 * Verifies that a local IPC endpoint belongs exclusively to the current user before connecting.
 */
export async function verifyEndpoint(
	endpoint: string,
	platform: NodeJS.Platform = process.platform,
): Promise<void> {
	if (typeof endpoint !== 'string' || !endpoint.trim()) {
		throw new Error('Bridge endpoint path is empty.');
	}
	if (platform === 'win32' || isWindowsNamedPipe(endpoint)) {
		if (!isWindowsNamedPipe(endpoint)) {
			throw new Error('Windows bridge endpoint must use \\\\.\\pipe\\<name>.');
		}
		return;
	}
	if (!isAbsolute(endpoint) || normalize(endpoint) !== endpoint || Buffer.byteLength(endpoint) > 104) {
		throw new Error('Invalid Unix socket endpoint path.');
	}
	const parent = dirname(endpoint);
	const uid = process.getuid?.();
	const parentStat = await lstat(parent);
	if (
		!parentStat.isDirectory() ||
		(uid !== undefined && parentStat.uid !== uid) ||
		(parentStat.mode & 0o777) !== 0o700 ||
		(await realpath(parent)) !== parent
	) {
		throw new Error('Bridge socket directory must be private (0700) and owned by current user.');
	}
	const sockStat = await lstat(endpoint);
	if (
		!sockStat.isSocket() ||
		(uid !== undefined && sockStat.uid !== uid) ||
		(sockStat.mode & 0o777) !== 0o600
	) {
		throw new Error('Bridge socket must be private (0600) and owned by current user.');
	}
}

/** Attaches a bounded NDJSON frame parser (max 1 KB per line, 8 KB buffer) to a socket. */
export function attachFrameReader(
	socket: Socket,
	onFrame: (frame: unknown) => void,
): void {
	let rest: Buffer<ArrayBufferLike> = Buffer.alloc(0);
	const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
	socket.on('data', (chunk: Buffer) => {
		if (rest.length + chunk.length > MAX_BUFFER_BYTES) {
			socket.destroy();
			return;
		}
		rest = Buffer.concat([rest, chunk]);
		for (let at = rest.indexOf(10); at !== -1; at = rest.indexOf(10)) {
			if (at < 1 || at > MAX_FRAME_BYTES) {
				socket.destroy();
				return;
			}
			const line = rest.subarray(0, at);
			rest = rest.subarray(at + 1);
			let parsed: unknown;
			try {
				parsed = JSON.parse(utf8.decode(line));
			} catch {
				socket.destroy();
				return;
			}
			onFrame(parsed);
		}
		if (rest.length > MAX_FRAME_BYTES) {
			socket.destroy();
		}
	});
}

export function sendFrame(socket: Socket, frame: Record<string, unknown>): boolean {
	if (socket.destroyed || socket.writableLength > MAX_BUFFER_BYTES) {
		return false;
	}
	const serialized = `${JSON.stringify(frame)}\n`;
	if (Buffer.byteLength(serialized, 'utf8') > MAX_FRAME_BYTES + 1) {
		return false;
	}
	socket.write(serialized);
	return true;
}
