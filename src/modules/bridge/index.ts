import { Notice, Setting } from 'obsidian';
import type {
	BridgeStatusSnapshot,
	HardwareDeckBridgeHost,
	PluginModule,
} from '../../core/types';
import { formatMessage, t } from '../../i18n/locale';
import { bridgeI18n } from '../../i18n/modules/bridge';
import { defaultEndpointPath } from '../../shared/protocol';
import { bindFocusedWindow } from '../../shared/window-guard';
import { ReconnectingBridgeManager } from './bridge-client';

/**
 * Manages the local IPC connection, status bar indicator, connection commands,
 * and Connection settings section.
 */
export class BridgeModule implements PluginModule {
	readonly id = 'bridge';
	readonly name = () => t(bridgeI18n).moduleName;
	readonly description = () => t(bridgeI18n).moduleDesc;

	private disposed = false;
	private bridgeManager: ReconnectingBridgeManager | null = null;
	private statusBarEl: HTMLElement | null = null;
	private settingsStatusPillEl: HTMLElement | null = null;
	private settingsEndpointEl: HTMLElement | null = null;
	private settingsLastTriggerEl: HTMLElement | null = null;
	private endpointDebounceTimer: number | null = null;

	constructor(
		private readonly host: HardwareDeckBridgeHost,
		private readonly resolveCommandId: (intent: string) => string | undefined,
	) {}

	onload(): void {
		this.disposed = false;
		const strings = t(bridgeI18n);

		this.statusBarEl = this.host.addStatusBarItem();
		this.statusBarEl.addClass('hdb-status-bar');
		this.host.registerDomEvent(this.statusBarEl, 'click', () => {
			this.host.openPluginSettings();
		});

		this.host.addCommand({
			id: 'reconnect-bridge',
			name: strings.cmdReconnect,
			callback: () => {
				this.reconnect();
				new Notice(t(bridgeI18n).noticeReconnecting);
			},
		});

		this.host.addCommand({
			id: 'show-bridge-status',
			name: strings.cmdShowStatus,
			callback: () => {
				const st = this.getStatus();
				new Notice(
					formatMessage(t(bridgeI18n).noticeStatus, {
						state: this.formatStatusLabel(st),
						endpoint: st.endpoint,
					}),
				);
			},
		});

		this.host.app.workspace.onLayoutReady(() => {
			this.startForCurrentWindow();
		});

		this.refreshStatusBar();
	}

	onunload(): void {
		this.disposed = true;
		if (this.endpointDebounceTimer !== null) {
			window.clearTimeout(this.endpointDebounceTimer);
			this.endpointDebounceTimer = null;
		}
		this.bridgeManager?.stop();
		this.bridgeManager = null;
		this.settingsStatusPillEl = null;
		this.settingsEndpointEl = null;
		this.settingsLastTriggerEl = null;
	}

	getEffectiveEndpoint(): string {
		if (
			this.host.settings.endpointMode === 'custom' &&
			this.host.settings.customEndpoint.trim()
		) {
			return this.host.settings.customEndpoint.trim();
		}
		return defaultEndpointPath();
	}

	getStatus(): BridgeStatusSnapshot {
		if (!this.bridgeManager) {
			return {
				state: this.host.settings.enabled ? 'waiting' : 'disabled',
				endpoint: this.getEffectiveEndpoint(),
			};
		}
		return this.bridgeManager.getStatus();
	}

	reconnect(): void {
		if (this.disposed) return;
		if (!this.bridgeManager) {
			this.startForCurrentWindow();
			return;
		}
		this.bridgeManager.reconnectNow();
	}

	refreshStatusBar(): void {
		if (!this.statusBarEl) return;
		if (!this.host.settings.showStatusBar) {
			this.statusBarEl.addClass('hdb-hidden');
			return;
		}
		this.statusBarEl.removeClass('hdb-hidden');
		const strings = t(bridgeI18n);
		const status = this.getStatus();
		const textMap: Record<BridgeStatusSnapshot['state'], string> = {
			connected: strings.barConnected,
			connecting: strings.barConnecting,
			waiting: strings.barWaiting,
			error: strings.barError,
			disabled: strings.barDisabled,
		};
		this.statusBarEl.setText(textMap[status.state]);
		this.statusBarEl.setAttr(
			'aria-label',
			formatMessage(strings.barAriaLabel, {
				state: this.formatStatusLabel(status),
				endpoint: status.endpoint,
			}),
		);
		this.statusBarEl.dataset.state = status.state;
	}

	renderSettings(containerEl: HTMLElement): void {
		const strings = t(bridgeI18n);
		const status = this.getStatus();
		const statusDesc = createFragment((frag) => {
			const pill = frag.createSpan({
				cls: `hdb-status-pill hdb-status-${status.state}`,
				text: this.formatStatusLabel(status),
			});
			pill.setAttr('aria-live', 'polite');
			this.settingsStatusPillEl = pill;
			const endpointEl = frag.createDiv({
				cls: 'hdb-endpoint-meta',
				text: formatMessage(strings.endpointPrefix, { endpoint: status.endpoint }),
			});
			this.settingsEndpointEl = endpointEl;
			const lastEl = frag.createDiv({ cls: 'hdb-endpoint-meta' });
			this.settingsLastTriggerEl = lastEl;
			this.syncSettingsStatusEl(status);
		});

		new Setting(containerEl)
			.setName(strings.enableBridgeName)
			.setDesc(statusDesc)
			.addToggle((toggle) =>
				toggle.setValue(this.host.settings.enabled).onChange(async (value) => {
					this.host.settings.enabled = value;
					await this.host.saveSettings();
					this.reconnect();
					this.host.refreshSettingsTab();
				}),
			)
			.addButton((btn) =>
				btn.setButtonText(strings.reconnectBtn).onClick(() => {
					this.reconnect();
					this.host.refreshSettingsTab();
				}),
			);

		new Setting(containerEl)
			.setName(strings.showStatusBarName)
			.setDesc(strings.showStatusBarDesc)
			.addToggle((toggle) =>
				toggle.setValue(this.host.settings.showStatusBar).onChange(async (value) => {
					this.host.settings.showStatusBar = value;
					await this.host.saveSettings();
					this.refreshStatusBar();
				}),
			);

		new Setting(containerEl)
			.setName(strings.endpointModeName)
			.setDesc(strings.endpointModeDesc)
			.addDropdown((dropdown) =>
				dropdown
					.addOption('default', strings.endpointDefaultOption)
					.addOption('custom', strings.endpointCustomOption)
					.setValue(this.host.settings.endpointMode)
					.onChange(async (value) => {
						this.host.settings.endpointMode = value === 'custom' ? 'custom' : 'default';
						await this.host.saveSettings();
						this.reconnect();
						this.host.refreshSettingsTab();
					}),
			);

		if (this.host.settings.endpointMode === 'custom') {
			new Setting(containerEl)
				.setName(strings.customEndpointName)
				.setDesc(strings.customEndpointDesc)
				.addText((text) =>
					text
						.setPlaceholder(defaultEndpointPath())
						.setValue(this.host.settings.customEndpoint)
						.onChange((value) => {
							this.host.settings.customEndpoint = value.trim();
							if (this.endpointDebounceTimer !== null) {
								window.clearTimeout(this.endpointDebounceTimer);
							}
							this.endpointDebounceTimer = window.setTimeout(() => {
								this.endpointDebounceTimer = null;
								if (this.disposed) return;
								void this.host.saveSettings().then(() => {
									if (!this.disposed) this.reconnect();
								});
							}, 400);
						}),
				);
		}
	}

	private formatStatusLabel(status: BridgeStatusSnapshot): string {
		const strings = t(bridgeI18n);
		switch (status.state) {
			case 'connected':
				return strings.statusLabelConnected;
			case 'connecting':
				return strings.statusLabelConnecting;
			case 'waiting':
				return strings.statusLabelWaiting;
			case 'error':
				return status.lastError
					? formatMessage(strings.statusLabelErrorDetail, { error: status.lastError })
					: strings.statusLabelError;
			case 'disabled':
			default:
				return strings.statusLabelDisabled;
		}
	}

	private startForCurrentWindow(): void {
		if (this.disposed || this.bridgeManager) return;
		const win = window;
		if (!win?.document || !win.addEventListener || !win.document.addEventListener) {
			return;
		}
		const panel = bindFocusedWindow(this.host.app, win, this.resolveCommandId);
		const watchWindow = (onFocusLost: () => void) => {
			win.addEventListener('blur', onFocusLost);
			win.addEventListener('pagehide', onFocusLost);
			win.document.addEventListener('visibilitychange', onFocusLost);
			return () => {
				win.removeEventListener('blur', onFocusLost);
				win.removeEventListener('pagehide', onFocusLost);
				win.document.removeEventListener('visibilitychange', onFocusLost);
			};
		};
		this.bridgeManager = new ReconnectingBridgeManager({
			getEndpoint: () => this.getEffectiveEndpoint(),
			isEnabled: () => this.host.settings.enabled,
			getReconnectMs: () => this.host.settings.reconnectIntervalMs,
			panel,
			watchWindow,
			onStatusChange: (nextStatus) => {
				this.refreshStatusBar();
				this.syncSettingsStatusEl(nextStatus);
			},
		});
		this.bridgeManager.start();
	}

	private syncSettingsStatusEl(status: BridgeStatusSnapshot): void {
		if (this.settingsStatusPillEl?.isConnected) {
			this.settingsStatusPillEl.className = `hdb-status-pill hdb-status-${status.state}`;
			this.settingsStatusPillEl.setText(this.formatStatusLabel(status));
		}
		if (this.settingsEndpointEl?.isConnected) {
			this.settingsEndpointEl.setText(
				formatMessage(t(bridgeI18n).endpointPrefix, { endpoint: status.endpoint }),
			);
		}
		if (this.settingsLastTriggerEl?.isConnected) {
			if (status.lastCommandIntent && status.lastCommandAt) {
				const time = new Date(status.lastCommandAt).toLocaleTimeString();
				this.settingsLastTriggerEl.removeClass('hdb-hidden');
				this.settingsLastTriggerEl.setText(
					formatMessage(t(bridgeI18n).lastTriggered, {
						intent: status.lastCommandIntent,
						time,
					}),
				);
			} else {
				this.settingsLastTriggerEl.addClass('hdb-hidden');
				this.settingsLastTriggerEl.setText('');
			}
		}
	}
}
