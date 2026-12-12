import { randomUUID } from 'node:crypto';
import { createConnection, type Socket } from 'node:net';
import type { BridgeConnectionState, BridgeStatusSnapshot } from '../../core/types';
import {
	WIRE_VERSION,
	attachFrameReader,
	hasExactKeys,
	isDeadlineLive,
	isUuidV4,
	sendFrame,
	verifyEndpoint,
} from '../../shared/protocol';
import type { FocusedWindowPanel } from '../../shared/window-guard';

const MAX_CONSUMED_IDS = 256;

interface PendingOffer {
	requestId: string;
	intent: string;
	deadlineMs: number;
	ticket: string;
	focusEpoch: number;
}

export interface BridgePeerOptions {
	beforeCommit?: () => void;
	nowMs?: () => number;
	watchWindow?: (onFocusLost: () => void) => () => void;
	onCommandAccepted?: (intent: string) => void;
	verifyEndpointFn?: (endpoint: string) => Promise<void>;
}

export interface BridgePeerHandle {
	ready: Promise<void>;
	finished: Promise<void>;
	close: () => void;
}

/**
 * Opens a single authenticated two-phase (probe -> offer -> commit -> result) session
 * to a verified local desktop bridge endpoint.
 */
export function connectBridgePeer(
	endpoint: string,
	panel: FocusedWindowPanel,
	options: BridgePeerOptions = {},
): BridgePeerHandle {
	const {
		beforeCommit,
		nowMs = Date.now,
		watchWindow,
		onCommandAccepted,
		verifyEndpointFn = verifyEndpoint,
	} = options;

	let socket: Socket | null = null;
	let closed = false;
	let handshakeDone = false;
	let activeOffer: PendingOffer | null = null;
	let focusEpoch = 0;
	let readyResolve!: () => void;
	let readyReject!: (err: Error) => void;
	let finishedResolve!: () => void;

	const ready = new Promise<void>((res, rej) => {
		readyResolve = res;
		readyReject = rej;
	});
	const finished = new Promise<void>((res) => {
		finishedResolve = res;
	});

	const consumed = new Map<string, number>();
	const rememberRequest = (requestId: string, deadlineMs: number): boolean => {
		const now = nowMs();
		for (const [key, exp] of consumed) {
			if (exp <= now) consumed.delete(key);
		}
		if (consumed.has(requestId) || consumed.size >= MAX_CONSUMED_IDS) {
			return false;
		}
		consumed.set(requestId, deadlineMs);
		return true;
	};

	const onFocusLost = () => {
		focusEpoch += 1;
		activeOffer = null;
	};
	const stopWatching = watchWindow?.(onFocusLost);

	const close = (reason = 'Bridge unavailable.') => {
		if (closed) return;
		closed = true;
		activeOffer = null;
		consumed.clear();
		stopWatching?.();
		socket?.destroy();
		if (!handshakeDone) {
			readyReject(new Error(reason));
		}
		finishedResolve();
	};

	const onFrame = (frame: unknown) => {
		if (!socket) return;
		if (!handshakeDone) {
			if (
				!hasExactKeys(frame, ['type', 'version']) ||
				frame.type !== 'ready' ||
				frame.version !== WIRE_VERSION
			) {
				close('Protocol version mismatch.');
				return;
			}
			handshakeDone = true;
			readyResolve();
			return;
		}

		if (
			hasExactKeys(frame, ['type', 'requestId', 'intent', 'deadlineMs']) &&
			frame.type === 'probe'
		) {
			const { requestId, intent, deadlineMs } = frame;
			if (
				!isUuidV4(requestId) ||
				typeof intent !== 'string' ||
				!intent.trim() ||
				intent.length > 160 ||
				!isDeadlineLive(deadlineMs, nowMs()) ||
				!rememberRequest(requestId, deadlineMs)
			) {
				close('Malformed probe frame.');
				return;
			}
			const status = panel.availability(intent);
			activeOffer =
				status === 'eligible'
					? {
							requestId,
							intent,
							deadlineMs,
							ticket: randomUUID(),
							focusEpoch,
						}
					: null;
			sendFrame(socket, {
				type: 'offer',
				requestId,
				status,
				...(activeOffer ? { ticket: activeOffer.ticket } : {}),
			});
			return;
		}

		if (
			hasExactKeys(frame, ['type', 'requestId', 'ticket']) &&
			frame.type === 'commit'
		) {
			const { requestId, ticket } = frame;
			if (!isUuidV4(requestId) || !isUuidV4(ticket)) {
				close('Malformed commit frame.');
				return;
			}
			const matched =
				activeOffer &&
				activeOffer.requestId === requestId &&
				activeOffer.ticket === ticket
					? activeOffer
					: null;
			activeOffer = null;
			beforeCommit?.();
			const status =
				matched && matched.focusEpoch === focusEpoch
					? panel.execute(matched.intent, matched.deadlineMs, nowMs)
					: 'target_changed';
			if (status === 'accepted' && matched) {
				onCommandAccepted?.(matched.intent);
			}
			sendFrame(socket, {
				type: 'result',
				requestId,
				ticket,
				status,
			});
			return;
		}

		close('Unexpected bridge frame.');
	};

	verifyEndpointFn(endpoint)
		.then(() => {
			if (closed) return;
			const conn = createConnection(endpoint);
			socket = conn;
			conn.on('error', () => close('Could not connect to desktop bridge.'));
			conn.on('close', () => close('Desktop bridge connection closed.'));
			conn.on('connect', () => {
				if (!closed && socket === conn) {
					sendFrame(conn, { type: 'hello', version: WIRE_VERSION });
				}
			});
			attachFrameReader(conn, onFrame);
		})
		.catch((err: unknown) => {
			const msg = err instanceof Error ? err.message : 'Endpoint verification failed.';
			close(msg);
		});

	return { ready, finished, close: () => close('Disconnected.') };
}

export interface ReconnectingBridgeOptions {
	getEndpoint: () => string;
	isEnabled: () => boolean;
	getReconnectMs: () => number;
	panel: FocusedWindowPanel;
	watchWindow?: (onFocusLost: () => void) => () => void;
	onStatusChange?: (status: BridgeStatusSnapshot) => void;
	verifyEndpointFn?: (endpoint: string) => Promise<void>;
	setTimer?: (fn: () => void, ms: number) => number;
	clearTimer?: (id: number) => void;
}

/**
 * Manages automatic reconnection, clean teardown, and live status notifications
 * without ever launching external processes.
 */
export class ReconnectingBridgeManager {
	private stopped = false;
	private activePeer: BridgePeerHandle | null = null;
	private retryTimer: number | null = null;
	private status: BridgeStatusSnapshot;

	constructor(private readonly opts: ReconnectingBridgeOptions) {
		this.status = {
			state: opts.isEnabled() ? 'waiting' : 'disabled',
			endpoint: opts.getEndpoint(),
		};
	}

	getStatus(): BridgeStatusSnapshot {
		return { ...this.status };
	}

	start(): void {
		this.stopped = false;
		this.reconnectNow();
	}

	reconnectNow(): void {
		this.clearRetry();
		const prev = this.activePeer;
		this.activePeer = null;
		prev?.close();

		const endpoint = this.opts.getEndpoint();
		if (this.stopped || !this.opts.isEnabled()) {
			this.updateStatus('disabled', endpoint);
			return;
		}

		this.updateStatus('connecting', endpoint);
		const peer = connectBridgePeer(endpoint, this.opts.panel, {
			watchWindow: this.opts.watchWindow,
			verifyEndpointFn: this.opts.verifyEndpointFn,
			onCommandAccepted: (intent) => {
				this.status = {
					...this.status,
					lastCommandAt: Date.now(),
					lastCommandIntent: intent,
				};
				this.opts.onStatusChange?.(this.getStatus());
			},
		});
		this.activePeer = peer;

		peer.ready
			.then(() => {
				if (this.stopped || this.activePeer !== peer) return;
				this.updateStatus('connected', endpoint);
			})
			.catch((err: unknown) => {
				if (this.stopped || this.activePeer !== peer) return;
				const msg = err instanceof Error ? err.message : undefined;
				const isMissing = msg?.includes('ENOENT') || msg?.includes('Could not connect');
				this.updateStatus(isMissing ? 'waiting' : 'error', endpoint, isMissing ? undefined : msg);
			});

		void peer.finished.then(() => {
			if (this.stopped || this.activePeer !== peer) return;
			this.activePeer = null;
			if (this.status.state === 'connected') {
				this.updateStatus('waiting', endpoint);
			}
			this.scheduleRetry();
		});
	}

	stop(): void {
		this.stopped = true;
		this.clearRetry();
		const prev = this.activePeer;
		this.activePeer = null;
		prev?.close();
		this.updateStatus('disabled', this.opts.getEndpoint());
	}

	private scheduleRetry(): void {
		this.clearRetry();
		if (this.stopped || !this.opts.isEnabled()) return;
		const schedule =
			this.opts.setTimer ?? ((fn: () => void, ms: number) => window.setTimeout(fn, ms));
		this.retryTimer = schedule(() => {
			this.retryTimer = null;
			this.reconnectNow();
		}, this.opts.getReconnectMs());
	}

	private clearRetry(): void {
		if (this.retryTimer !== null) {
			const cancel = this.opts.clearTimer ?? ((id: number) => window.clearTimeout(id));
			cancel(this.retryTimer);
			this.retryTimer = null;
		}
	}

	private updateStatus(
		state: BridgeConnectionState,
		endpoint: string,
		lastError?: string,
	): void {
		this.status = {
			...this.status,
			state,
			endpoint,
			lastError,
		};
		this.opts.onStatusChange?.(this.getStatus());
	}
}
