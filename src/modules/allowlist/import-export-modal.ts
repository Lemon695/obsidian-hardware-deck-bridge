import { App, Modal, Notice, Setting } from 'obsidian';
import type { CommandAllowlistEntry } from '../../core/types';
import { formatMessage, t } from '../../i18n/locale';
import { allowlistI18n } from '../../i18n/modules/allowlist';
import { exportAllowlistJson, parseImportedAllowlist } from '../../shared/allowlist-codec';

/**
 * Modal for copying or importing a vault's JSON command allowlist.
 */
export class AllowlistImportExportModal extends Modal {
	private jsonValue: string;

	constructor(
		app: App,
		currentAllowlist: readonly CommandAllowlistEntry[],
		private readonly onImport: (entries: CommandAllowlistEntry[]) => Promise<void>,
	) {
		super(app);
		this.jsonValue = exportAllowlistJson(currentAllowlist);
	}

	onOpen(): void {
		const strings = t(allowlistI18n);
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('hdb-modal');

		new Setting(contentEl)
			.setName(strings.modalTitle)
			.setDesc(strings.modalDesc)
			.setHeading();

		const textArea = contentEl.createEl('textarea', {
			cls: 'hdb-json-textarea',
			attr: { rows: '12', spellcheck: 'false' },
		});
		textArea.value = this.jsonValue;
		textArea.addEventListener('input', () => {
			this.jsonValue = textArea.value;
		});

		new Setting(contentEl)
			.addButton((btn) =>
				btn.setButtonText(strings.copyJsonBtn).onClick(async () => {
					try {
						await navigator.clipboard.writeText(textArea.value);
						new Notice(t(allowlistI18n).jsonCopiedNotice);
					} catch {
						new Notice(t(allowlistI18n).copyFailedNotice);
					}
				}),
			)
			.addButton((btn) =>
				btn
					.setButtonText(strings.importReplaceBtn)
					.setCta()
					.onClick(async () => {
						try {
							const parsed = parseImportedAllowlist(this.jsonValue);
							await this.onImport(parsed);
							new Notice(
								formatMessage(t(allowlistI18n).importedNotice, {
									count: parsed.length,
								}),
							);
							this.close();
						} catch (err: unknown) {
							const msg = err instanceof Error ? err.message : 'Invalid JSON.';
							new Notice(
								formatMessage(t(allowlistI18n).importFailedNotice, { error: msg }),
							);
						}
					}),
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
