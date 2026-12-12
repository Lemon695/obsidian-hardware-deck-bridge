import { App, Command, FuzzySuggestModal } from 'obsidian';
import type { AppWithCommands } from '../../core/types';
import { t } from '../../i18n/locale';
import { allowlistI18n } from '../../i18n/modules/allowlist';

/**
 * Searchable O(1) picker over all registered core and community commands in the current vault.
 */
export class CommandPickerModal extends FuzzySuggestModal<Command> {
	private readonly commands: Command[];
	private readonly onPick: (command: Command) => void;

	constructor(
		app: App,
		existingCommandIds: ReadonlySet<string>,
		onPick: (command: Command) => void,
	) {
		super(app);
		this.onPick = onPick;
		this.setPlaceholder(t(allowlistI18n).pickerPlaceholder);
		const registry = (app as AppWithCommands).commands;
		const all = typeof registry?.listCommands === 'function' ? registry.listCommands() : [];
		this.commands = all
			.filter((cmd) => Boolean(cmd?.id) && !existingCommandIds.has(cmd.id))
			.sort((a, b) => a.name.localeCompare(b.name));
	}

	getItems(): Command[] {
		return this.commands;
	}

	getItemText(item: Command): string {
		return `${item.name} (${item.id})`;
	}

	onChooseItem(item: Command): void {
		this.onPick(item);
	}
}
