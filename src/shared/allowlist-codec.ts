import type { CommandAllowlistEntry } from '../core/types';
import { sanitizeAllowlist } from '../core/settings';

/**
 * Pure JSON codec for exporting and importing a vault's command allowlist.
 * Kept separate from Obsidian settings persistence (`loadData`/`saveData`).
 */
export function exportAllowlistJson(allowlist: readonly CommandAllowlistEntry[]): string {
	return `${JSON.stringify({ format: 'hardware-deck-bridge-allowlist', version: 1, allowlist }, null, 2)}\n`;
}

export function parseImportedAllowlist(jsonText: string): CommandAllowlistEntry[] {
	const parsed: unknown = JSON.parse(jsonText);
	if (Array.isArray(parsed)) {
		return sanitizeAllowlist(parsed);
	}
	if (
		parsed &&
		typeof parsed === 'object' &&
		Array.isArray((parsed as Record<string, unknown>).allowlist)
	) {
		return sanitizeAllowlist((parsed as Record<string, unknown>).allowlist);
	}
	throw new Error('Expected a JSON array or an object with an "allowlist" array.');
}
