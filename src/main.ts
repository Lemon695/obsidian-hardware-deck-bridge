import { Plugin } from 'obsidian';
import type {
	HardwareDeckBridgeHost,
	HardwareDeckBridgeSettings,
} from './core/types';
import { DEFAULT_SETTINGS, normalizeSettings } from './core/settings';
import { ModuleManager } from './core/module-manager';
import { ModularSettingTab } from './core/settings-tab';
import { AllowlistModule } from './modules/allowlist';
import { BridgeModule } from './modules/bridge';

/**
 * Layer 0 entry point: lifecycle management and module registration only.
 * All domain logic lives in `core/`, `modules/`, `i18n/`, and `shared/`.
 */
export default class HardwareDeckBridgePlugin
	extends Plugin
	implements HardwareDeckBridgeHost
{
	settings: HardwareDeckBridgeSettings = { ...DEFAULT_SETTINGS };
	moduleManager!: ModuleManager;
	private settingTab: ModularSettingTab | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.moduleManager = new ModuleManager(this);
		const allowlistModule = new AllowlistModule(this);
		const bridgeModule = new BridgeModule(this, (intent) =>
			allowlistModule.resolveCommandId(intent),
		);

		this.moduleManager.register(bridgeModule);
		this.moduleManager.register(allowlistModule);
		await this.moduleManager.loadAll();

		this.settingTab = new ModularSettingTab(this.app, this, this.moduleManager);
		this.addSettingTab(this.settingTab);

		this.register(() => {
			this.moduleManager.unloadAll();
		});
	}

	async loadSettings(): Promise<void> {
		const raw: unknown = await this.loadData();
		this.settings = normalizeSettings(raw);
	}

	async saveSettings(): Promise<void> {
		this.settings = normalizeSettings(this.settings);
		await this.saveData(this.settings);
	}

	refreshSettingsTab(): void {
		this.settingTab?.refresh();
	}

	openPluginSettings(): void {
		const settingApi = (
			this.app as unknown as {
				setting?: { open?: () => void; openTabById?: (id: string) => void };
			}
		).setting;
		settingApi?.open?.();
		settingApi?.openTabById?.(this.manifest.id);
	}
}
