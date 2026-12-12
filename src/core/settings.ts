import type {
	CommandAllowlistEntry,
	EndpointMode,
	HardwareDeckBridgeSettings,
} from './types';

export const ALIAS_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const COMMAND_ID_PATTERN = /^[^\s\r\n]{1,160}$/;
export const MAX_ALLOWLIST_ENTRIES = 128;

export const DEFAULT_ALLOWLIST: readonly CommandAllowlistEntry[] = [
	{
		alias: 'obsidian.quick-switcher',
		commandId: 'switcher:open',
		label: 'Quick switcher: Open quick switcher',
	},
	{
		alias: 'obsidian.command-palette',
		commandId: 'command-palette:open',
		label: 'Command palette: Open command palette',
	},
];

export const DEFAULT_SETTINGS: HardwareDeckBridgeSettings = {
	enabled: true,
	endpointMode: 'default',
	customEndpoint: '',
	showStatusBar: true,
	reconnectIntervalMs: 4000,
	allowlist: DEFAULT_ALLOWLIST.map((entry) => ({ ...entry })),
};

export function isValidAlias(value: string): boolean {
	return ALIAS_PATTERN.test(value);
}

export function isValidCommandId(value: string): boolean {
	return COMMAND_ID_PATTERN.test(value);
}

export function sanitizeAllowlist(raw: unknown): CommandAllowlistEntry[] {
	if (!Array.isArray(raw)) {
		return DEFAULT_ALLOWLIST.map((entry) => ({ ...entry }));
	}
	const seenAliases = new Set<string>();
	const result: CommandAllowlistEntry[] = [];
	for (const item of raw) {
		if (!item || typeof item !== 'object') continue;
		const rec = item as Record<string, unknown>;
		const commandId = typeof rec.commandId === 'string' ? rec.commandId.trim() : '';
		const rawAlias = typeof rec.alias === 'string' ? rec.alias.trim() : '';
		const alias = rawAlias || commandId;
		if (!isValidCommandId(commandId) || !isValidAlias(alias)) continue;
		if (seenAliases.has(alias)) continue;
		seenAliases.add(alias);
		const label =
			typeof rec.label === 'string' && rec.label.trim()
				? rec.label.trim().slice(0, 120)
				: undefined;
		result.push(label ? { alias, commandId, label } : { alias, commandId });
		if (result.length >= MAX_ALLOWLIST_ENTRIES) break;
	}
	return result;
}

export function normalizeSettings(raw: unknown): HardwareDeckBridgeSettings {
	const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const endpointMode: EndpointMode = rec.endpointMode === 'custom' ? 'custom' : 'default';
	const customEndpoint =
		typeof rec.customEndpoint === 'string' ? rec.customEndpoint.trim().slice(0, 260) : '';
	const rawInterval = Number(rec.reconnectIntervalMs);
	const reconnectIntervalMs =
		Number.isFinite(rawInterval) && rawInterval >= 1000 && rawInterval <= 30000
			? Math.round(rawInterval)
			: DEFAULT_SETTINGS.reconnectIntervalMs;

	const rawModuleEnabled =
		rec.moduleEnabled && typeof rec.moduleEnabled === 'object' && !Array.isArray(rec.moduleEnabled)
			? (rec.moduleEnabled as Record<string, unknown>)
			: undefined;
	const moduleEnabled: Record<string, boolean> | undefined = rawModuleEnabled
		? Object.fromEntries(
				Object.entries(rawModuleEnabled).filter(
					(pair): pair is [string, boolean] => typeof pair[1] === 'boolean',
				),
			)
		: undefined;

	return {
		enabled: typeof rec.enabled === 'boolean' ? rec.enabled : DEFAULT_SETTINGS.enabled,
		endpointMode,
		customEndpoint,
		showStatusBar:
			typeof rec.showStatusBar === 'boolean'
				? rec.showStatusBar
				: DEFAULT_SETTINGS.showStatusBar,
		reconnectIntervalMs,
		allowlist:
			rec.allowlist !== undefined
				? sanitizeAllowlist(rec.allowlist)
				: DEFAULT_ALLOWLIST.map((entry) => ({ ...entry })),
		...(moduleEnabled && Object.keys(moduleEnabled).length > 0 ? { moduleEnabled } : {}),
	};
}

export function buildIntentLookup(
	allowlist: readonly CommandAllowlistEntry[],
): ReadonlyMap<string, string> {
	const map = new Map<string, string>();
	for (const entry of allowlist) {
		if (isValidAlias(entry.alias) && isValidCommandId(entry.commandId)) {
			map.set(entry.alias, entry.commandId);
		}
	}
	return map;
}
