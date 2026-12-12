import { App, PluginSettingTab, Setting } from 'obsidian';
import type { HardwareDeckBridgeHost } from './types';
import type { ModuleManager } from './module-manager';

/**
 * Unified modular settings tab delegating each section to its owning PluginModule.
 */
export class ModularSettingTab extends PluginSettingTab {
	private active = false;

	constructor(
		app: App,
		host: HardwareDeckBridgeHost,
		private readonly moduleManager: ModuleManager,
	) {
		super(app, host);
	}

	display(): void {
		this.active = true;
		const { containerEl } = this;
		containerEl.empty();
		containerEl.addClass('hdb-settings');

		for (const mod of this.moduleManager.getAll()) {
			if (!mod.renderSettings) continue;
			const heading = new Setting(containerEl).setName(mod.name()).setHeading();
			const desc = mod.description();
			if (desc) {
				heading.setDesc(desc);
			}
			mod.renderSettings(containerEl);
		}
	}

	hide(): void {
		this.active = false;
	}

	refresh(): void {
		if (this.active) {
			this.display();
		}
	}
}
