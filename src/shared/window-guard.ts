import type {
	AppWithCommands,
	AvailabilityStatus,
	CommitResultStatus,
} from '../core/types';
import { isDeadlineLive } from './protocol';

export interface FocusedWindowPanel {
	isFocused: () => boolean;
	availability: (intent: string) => AvailabilityStatus;
	execute: (intent: string, deadlineMs: number, nowMs: () => number) => CommitResultStatus;
}

export interface WindowLike {
	closed?: boolean;
	document?: {
		defaultView?: unknown;
		visibilityState?: string;
		hasFocus?: () => boolean;
	};
}

export interface WorkspaceContainerLike {
	ownerDocument?: unknown;
	isConnected?: boolean;
}

export interface AppLike {
	workspace?: {
		containerEl?: WorkspaceContainerLike;
	};
	commands?: AppWithCommands['commands'];
}

/**
 * Binds command availability and execution strictly to the single desktop window
 * that loaded this plugin. Never searches for or routes to another vault window.
 */
export function bindFocusedWindow(
	app: AppLike,
	win: WindowLike,
	resolveCommandId: (intent: string) => string | undefined,
): FocusedWindowPanel {
	const doc = win?.document;
	const container = app?.workspace?.containerEl;

	function isFocused(): boolean {
		return (
			Boolean(doc) &&
			Boolean(container) &&
			win.closed === false &&
			win.document === doc &&
			doc?.defaultView === win &&
			container === app.workspace?.containerEl &&
			container?.ownerDocument === doc &&
			container?.isConnected === true &&
			doc.visibilityState === 'visible' &&
			typeof doc.hasFocus === 'function' &&
			doc.hasFocus() === true
		);
	}

	function availability(intent: string): AvailabilityStatus {
		if (!isFocused()) return 'not_focused';
		const commandId = resolveCommandId(intent);
		if (!commandId) return 'command_unavailable';
		const registry = app.commands;
		if (
			typeof registry?.findCommand !== 'function' ||
			typeof registry.executeCommandById !== 'function' ||
			registry.findCommand(commandId)?.id !== commandId
		) {
			return 'command_unavailable';
		}
		return 'eligible';
	}

	function execute(
		intent: string,
		deadlineMs: number,
		nowMs: () => number,
	): CommitResultStatus {
		const status = availability(intent);
		if (status !== 'eligible') {
			return status === 'not_focused' ? 'target_changed' : status;
		}
		const commandId = resolveCommandId(intent);
		const registry = app.commands;
		if (
			!commandId ||
			typeof registry?.executeCommandById !== 'function' ||
			!isDeadlineLive(deadlineMs, nowMs()) ||
			!isFocused()
		) {
			return 'target_changed';
		}
		try {
			return registry.executeCommandById(commandId) === true
				? 'accepted'
				: 'command_unavailable';
		} catch {
			return 'unconfirmed';
		}
	}

	return { isFocused, availability, execute };
}
