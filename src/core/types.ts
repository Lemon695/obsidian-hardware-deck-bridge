import type { App, Command, Plugin } from 'obsidian';

/** Contract implemented by every feature module orchestrated by ModuleManager. */
export interface PluginModule {
	readonly id: string;
	readonly name: () => string;
	readonly description: () => string;
	onload(): Promise<void> | void;
	onunload(): void;
	renderSettings?(containerEl: HTMLElement): void;
}

/** A single command explicitly allowlisted for external deck invocation in this vault. */
export interface CommandAllowlistEntry {
	alias: string;
	commandId: string;
	label?: string;
}

export type EndpointMode = 'default' | 'custom';

export interface HardwareDeckBridgeSettings {
	enabled: boolean;
	endpointMode: EndpointMode;
	customEndpoint: string;
	showStatusBar: boolean;
	reconnectIntervalMs: number;
	allowlist: CommandAllowlistEntry[];
	moduleEnabled?: Record<string, boolean>;
}

export type BridgeConnectionState =
	| 'disabled'
	| 'connecting'
	| 'connected'
	| 'waiting'
	| 'error';

export interface BridgeStatusSnapshot {
	state: BridgeConnectionState;
	endpoint: string;
	lastError?: string;
	lastCommandAt?: number;
	lastCommandIntent?: string;
}

export type AvailabilityStatus = 'eligible' | 'not_focused' | 'command_unavailable';

export type CommitResultStatus =
	| 'accepted'
	| 'target_changed'
	| 'command_unavailable'
	| 'unconfirmed';

/** Typed view of Obsidian's desktop `app.commands` registry. */
export interface CommandRegistry {
	findCommand?: (id: string) => Command | undefined;
	executeCommandById?: (id: string) => boolean;
	listCommands?: () => Command[];
}

export interface AppWithCommands extends App {
	commands?: CommandRegistry;
}

/** Minimal plugin host contract injected into core and modules to avoid circular imports. */
export interface HardwareDeckBridgeHost extends Plugin {
	settings: HardwareDeckBridgeSettings;
	saveSettings(): Promise<void>;
	refreshSettingsTab(): void;
	openPluginSettings(): void;
}
