import { Notice, Setting } from 'obsidian';
import type {
	AppWithCommands,
	CommandAllowlistEntry,
	HardwareDeckBridgeHost,
	PluginModule,
} from '../../core/types';
import {
	DEFAULT_ALLOWLIST,
	MAX_ALLOWLIST_ENTRIES,
	buildIntentLookup,
	isValidAlias,
} from '../../core/settings';
import { formatMessage, t } from '../../i18n/locale';
import { allowlistI18n } from '../../i18n/modules/allowlist';
import { CommandPickerModal } from './command-picker-modal';
import { AllowlistImportExportModal } from './import-export-modal';

/**
 * Manages the per-vault command allowlist, live intent-to-commandId lookup table,
 * and the Allowlist settings UI (search, fuzzy picker, alias editing, test-run, import/export).
 */
export class AllowlistModule implements PluginModule {
	readonly id = 'allowlist';
	readonly name = () => t(allowlistI18n).moduleName;
	readonly description = () => t(allowlistI18n).moduleDesc;

	private intentLookup: ReadonlyMap<string, string> = new Map();
	private filterText = '';

	constructor(private readonly host: HardwareDeckBridgeHost) {}

	onload(): void {
		this.rebuildLookup();
	}

	onunload(): void {
		this.intentLookup = new Map();
	}

	rebuildLookup(): void {
		this.intentLookup = buildIntentLookup(this.host.settings.allowlist);
	}

	resolveCommandId(intent: string): string | undefined {
		return this.intentLookup.get(intent);
	}

	executeCommandDirectly(commandId: string): boolean {
		const registry = (this.host.app as AppWithCommands).commands;
		if (typeof registry?.executeCommandById !== 'function') return false;
		try {
			return registry.executeCommandById(commandId) === true;
		} catch {
			return false;
		}
	}

	renderSettings(containerEl: HTMLElement): void {
		const strings = t(allowlistI18n);

		const toolbar = new Setting(containerEl)
			.setName(strings.manageName)
			.setDesc(
				formatMessage(strings.manageDesc, {
					count: this.host.settings.allowlist.length,
				}),
			);

		toolbar.addSearch((search) =>
			search
				.setPlaceholder(strings.filterPlaceholder)
				.setValue(this.filterText)
				.onChange((value) => {
					this.filterText = value.trim().toLowerCase();
					this.renderAllowlistRows(listEl);
				}),
		);

		toolbar.addButton((btn) =>
			btn
				.setButtonText(strings.addCommandBtn)
				.setCta()
				.onClick(() => {
					const existing = new Set(this.host.settings.allowlist.map((e) => e.commandId));
					new CommandPickerModal(this.host.app, existing, (cmd) => {
						void this.addEntry({
							alias: cmd.id,
							commandId: cmd.id,
							label: cmd.name,
						});
					}).open();
				}),
		);

		toolbar.addButton((btn) =>
			btn.setButtonText(strings.importExportBtn).onClick(() => {
				new AllowlistImportExportModal(
					this.host.app,
					this.host.settings.allowlist,
					async (entries) => {
						this.host.settings.allowlist = entries;
						await this.host.saveSettings();
						this.rebuildLookup();
						this.host.refreshSettingsTab();
					},
				).open();
			}),
		);

		toolbar.addButton((btn) =>
			btn.setButtonText(strings.resetDefaultsBtn).onClick(async () => {
				this.host.settings.allowlist = DEFAULT_ALLOWLIST.map((entry) => ({ ...entry }));
				await this.host.saveSettings();
				this.rebuildLookup();
				this.host.refreshSettingsTab();
				new Notice(t(allowlistI18n).resetDefaultsNotice);
			}),
		);

		const listEl = containerEl.createDiv({ cls: 'hdb-allowlist' });
		this.renderAllowlistRows(listEl);
	}

	private renderAllowlistRows(listEl: HTMLElement): void {
		const strings = t(allowlistI18n);
		listEl.empty();
		const registry = (this.host.app as AppWithCommands).commands;
		const filtered = this.host.settings.allowlist.filter((entry) => {
			if (!this.filterText) return true;
			return (
				entry.alias.toLowerCase().includes(this.filterText) ||
				entry.commandId.toLowerCase().includes(this.filterText) ||
				(entry.label?.toLowerCase().includes(this.filterText) ?? false)
			);
		});

		if (filtered.length === 0) {
			listEl.createDiv({
				cls: 'hdb-empty-state',
				text:
					this.host.settings.allowlist.length === 0
						? strings.emptyAllowlist
						: strings.emptyFiltered,
			});
			return;
		}

		for (const entry of filtered) {
			let currentAlias = entry.alias;
			const commandId = entry.commandId;
			const liveCmd =
				typeof registry?.findCommand === 'function'
					? registry.findCommand(commandId)
					: undefined;
			const displayName = liveCmd?.name ?? entry.label ?? commandId;
			const missing = registry && typeof registry.findCommand === 'function' && !liveCmd;

			const desc = createFragment((frag) => {
				frag.createSpan({ cls: 'hdb-code', text: commandId });
				if (missing) {
					frag.createSpan({
						cls: 'hdb-missing-badge',
						text: strings.notRegisteredBadge,
					});
				}
			});

			new Setting(listEl)
				.setName(displayName)
				.setDesc(desc)
				.addText((text) => {
					text
						.setPlaceholder(strings.aliasPlaceholder)
						.setValue(currentAlias)
						.onChange(async (value) => {
							const trimmed = value.trim();
							if (!isValidAlias(trimmed)) {
								text.inputEl.addClass('hdb-alias-invalid');
								text.inputEl.setAttr('aria-invalid', 'true');
								text.inputEl.setAttr('title', t(allowlistI18n).aliasInvalidHint);
								return;
							}
							const duplicate = this.host.settings.allowlist.some(
								(other) => other.alias !== currentAlias && other.alias === trimmed,
							);
							if (duplicate) {
								text.inputEl.addClass('hdb-alias-invalid');
								text.inputEl.setAttr('aria-invalid', 'true');
								text.inputEl.setAttr('title', t(allowlistI18n).aliasDuplicateHint);
								return;
							}
							const liveEntry = this.host.settings.allowlist.find(
								(item) => item.alias === currentAlias,
							);
							if (!liveEntry) return;
							text.inputEl.removeClass('hdb-alias-invalid');
							text.inputEl.removeAttribute('aria-invalid');
							text.inputEl.removeAttribute('title');
							liveEntry.alias = trimmed;
							currentAlias = trimmed;
							await this.host.saveSettings();
							this.rebuildLookup();
						});
					text.inputEl.addClass('hdb-alias-input');
					text.inputEl.setAttr(
						'aria-label',
						formatMessage(strings.aliasAriaLabel, { commandId }),
					);
				})
				.addExtraButton((btn) =>
					btn
						.setIcon('copy')
						.setTooltip(strings.copyTooltip)
						.onClick(async () => {
							try {
								await navigator.clipboard.writeText(currentAlias);
								new Notice(
									formatMessage(t(allowlistI18n).copiedNotice, { alias: currentAlias }),
								);
							} catch {
								new Notice(t(allowlistI18n).copyFailedNotice);
							}
						}),
				)
				.addExtraButton((btn) =>
					btn
						.setIcon('play')
						.setTooltip(strings.testTooltip)
						.onClick(() => {
							const ok = this.executeCommandDirectly(commandId);
							new Notice(
								ok
									? formatMessage(t(allowlistI18n).executedNotice, { name: displayName })
									: formatMessage(t(allowlistI18n).commandUnavailableNotice, {
											commandId,
										}),
							);
						}),
				)
				.addExtraButton((btn) =>
					btn
						.setIcon('trash')
						.setTooltip(strings.removeTooltip)
						.onClick(async () => {
							this.host.settings.allowlist = this.host.settings.allowlist.filter(
								(item) => item.alias !== currentAlias,
							);
							await this.host.saveSettings();
							this.rebuildLookup();
							this.host.refreshSettingsTab();
						}),
				);
		}
	}

	private async addEntry(entry: CommandAllowlistEntry): Promise<void> {
		if (this.host.settings.allowlist.length >= MAX_ALLOWLIST_ENTRIES) {
			new Notice(
				formatMessage(t(allowlistI18n).maxEntriesNotice, {
					max: MAX_ALLOWLIST_ENTRIES,
				}),
			);
			return;
		}
		let alias = entry.alias;
		const existingAliases = new Set(this.host.settings.allowlist.map((e) => e.alias));
		let suffix = 2;
		while (existingAliases.has(alias)) {
			alias = `${entry.alias}-${suffix}`;
			suffix += 1;
		}
		this.host.settings.allowlist.push({ ...entry, alias });
		await this.host.saveSettings();
		this.rebuildLookup();
		this.host.refreshSettingsTab();
	}
}
