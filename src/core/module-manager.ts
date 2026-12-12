import type { HardwareDeckBridgeHost, PluginModule } from './types';

/**
 * Orchestrates registration, ordered loading, and reverse-order teardown of plugin modules.
 */
export class ModuleManager {
	private readonly registry = new Map<string, PluginModule>();
	private readonly loaded = new Set<string>();

	constructor(private readonly host: HardwareDeckBridgeHost) {}

	register(module: PluginModule): void {
		if (this.registry.has(module.id)) {
			throw new Error(`Module '${module.id}' is already registered.`);
		}
		this.registry.set(module.id, module);
	}

	async loadAll(): Promise<void> {
		for (const [id, mod] of this.registry) {
			if (this.isEnabled(id)) {
				await this.loadOne(mod);
			}
		}
	}

	unloadAll(): void {
		const ids = [...this.loaded].reverse();
		for (const id of ids) {
			this.unloadOne(id);
		}
	}

	getAll(): PluginModule[] {
		return [...this.registry.values()];
	}

	isEnabled(id: string): boolean {
		return this.host.settings.moduleEnabled?.[id] !== false;
	}

	isLoaded(id: string): boolean {
		return this.loaded.has(id);
	}

	get<T extends PluginModule>(id: string): T | undefined {
		return this.registry.get(id) as T | undefined;
	}

	private async loadOne(mod: PluginModule): Promise<void> {
		if (this.loaded.has(mod.id)) return;
		await mod.onload();
		this.loaded.add(mod.id);
	}

	private unloadOne(id: string): void {
		if (!this.loaded.has(id)) return;
		const mod = this.registry.get(id);
		try {
			mod?.onunload();
		} finally {
			this.loaded.delete(id);
		}
	}
}
