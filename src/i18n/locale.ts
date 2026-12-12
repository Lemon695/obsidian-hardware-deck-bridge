import { getLanguage } from 'obsidian';

export type SupportedLocale = 'zh' | 'en';

/** Bilingual dictionary contract used across all plugin modules. */
export type I18nDict<T> = {
	readonly zh: T;
	readonly en: T;
};

/**
 * Detects whether the active Obsidian UI language is Chinese (`zh*`) or falls back to English.
 */
export function getLocale(): SupportedLocale {
	try {
		const lang = getLanguage();
		if (typeof lang === 'string' && lang.toLowerCase().startsWith('zh')) {
			return 'zh';
		}
	} catch {
		// Fallback cleanly when invoked outside Obsidian runtime.
	}
	return 'en';
}

/** Returns the localized translation object for the active Obsidian UI language. */
export function t<T>(dict: I18nDict<T>): T {
	return getLocale() === 'zh' ? dict.zh : dict.en;
}

/** Replaces `{key}` placeholders in a localized template string. */
export function formatMessage(
	template: string,
	params: Record<string, string | number>,
): string {
	let output = template;
	for (const [key, value] of Object.entries(params)) {
		output = output.replaceAll(`{${key}}`, String(value));
	}
	return output;
}
