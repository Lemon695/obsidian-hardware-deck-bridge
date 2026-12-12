import type { I18nDict } from '../locale';

export interface AllowlistI18n {
	moduleName: string;
	moduleDesc: string;
	manageName: string;
	manageDesc: string;
	filterPlaceholder: string;
	addCommandBtn: string;
	importExportBtn: string;
	resetDefaultsBtn: string;
	resetDefaultsNotice: string;
	aliasInvalidHint: string;
	aliasDuplicateHint: string;
	maxEntriesNotice: string;
	emptyAllowlist: string;
	emptyFiltered: string;
	notRegisteredBadge: string;
	aliasPlaceholder: string;
	aliasAriaLabel: string;
	copyTooltip: string;
	testTooltip: string;
	removeTooltip: string;
	copiedNotice: string;
	copyFailedNotice: string;
	executedNotice: string;
	commandUnavailableNotice: string;
	pickerPlaceholder: string;
	modalTitle: string;
	modalDesc: string;
	copyJsonBtn: string;
	importReplaceBtn: string;
	jsonCopiedNotice: string;
	importedNotice: string;
	importFailedNotice: string;
}

export const allowlistI18n: I18nDict<AllowlistI18n> = {
	zh: {
		moduleName: '当前库命令白名单',
		moduleDesc: '仅以下显式勾选的命令可在当前库聚焦时由外部宏键盘触发。配置按库独立保存在 data.json 中。',
		manageName: '管理允许触发的命令',
		manageDesc: '当前库已暴露 {count} 条命令。',
		filterPlaceholder: '筛选白名单…',
		addCommandBtn: '添加命令',
		importExportBtn: '导入 / 导出',
		resetDefaultsBtn: '恢复默认',
		resetDefaultsNotice: '已将当前库白名单恢复为默认 2 条核心命令。',
		aliasInvalidHint: '别名仅支持字母、数字及 . _ : -（1–128 字符，不能含空格）',
		aliasDuplicateHint: '该别名已在当前库白名单中存在',
		maxEntriesNotice: '白名单已达上限（最多 {max} 条命令）。',
		emptyAllowlist: '当前库尚未添加任何白名单命令，请点击“添加命令”勾选。',
		emptyFiltered: '没有匹配当前关键词的白名单命令。',
		notRegisteredBadge: '当前未注册',
		aliasPlaceholder: '意图别名',
		aliasAriaLabel: '{commandId} 的意图别名',
		copyTooltip: '复制意图别名',
		testTooltip: '立即试运行该命令',
		removeTooltip: '从白名单移除',
		copiedNotice: '已复制意图别名“{alias}”。',
		copyFailedNotice: '无法写入剪贴板。',
		executedNotice: '已执行“{name}”。',
		commandUnavailableNotice: '命令“{commandId}”当前不可用。',
		pickerPlaceholder: '按名称或命令 ID 搜索当前库命令…',
		modalTitle: '导入或导出当前库白名单',
		modalDesc: '复制下方 JSON 可备份或迁移到其他库；也可粘贴 JSON 后点击导入替换。',
		copyJsonBtn: '复制 JSON',
		importReplaceBtn: '导入并替换',
		jsonCopiedNotice: '白名单 JSON 已复制到剪贴板。',
		importedNotice: '已导入 {count} 条白名单命令。',
		importFailedNotice: '导入失败：{error}',
	},
	en: {
		moduleName: 'Command allowlist (this vault only)',
		moduleDesc: 'Only commands listed below can be triggered by an external deck when this vault window is focused. Settings are saved per vault.',
		manageName: 'Manage allowlisted commands',
		manageDesc: '{count} command(s) exposed in this vault.',
		filterPlaceholder: 'Filter allowlist...',
		addCommandBtn: 'Add command',
		importExportBtn: 'Import / export',
		resetDefaultsBtn: 'Reset defaults',
		resetDefaultsNotice: 'Vault allowlist reset to the 2 default core commands.',
		aliasInvalidHint: 'Use letters, numbers, and . _ : - (1–128 chars, no spaces).',
		aliasDuplicateHint: 'This intent alias is already used in this vault.',
		maxEntriesNotice: 'Allowlist limit reached (maximum {max} commands).',
		emptyAllowlist: 'No commands allowlisted yet. Select add command to expose a command.',
		emptyFiltered: 'No allowlisted commands match the current filter.',
		notRegisteredBadge: 'Not currently registered',
		aliasPlaceholder: 'Intent alias',
		aliasAriaLabel: 'Intent alias for {commandId}',
		copyTooltip: 'Copy intent alias',
		testTooltip: 'Test command now',
		removeTooltip: 'Remove from allowlist',
		copiedNotice: 'Copied intent "{alias}".',
		copyFailedNotice: 'Could not copy to clipboard.',
		executedNotice: 'Executed "{name}".',
		commandUnavailableNotice: 'Command "{commandId}" is unavailable.',
		pickerPlaceholder: 'Search commands by name or ID...',
		modalTitle: 'Import or export vault allowlist',
		modalDesc: 'Copy this JSON to back up or share between vaults, or paste a JSON allowlist below and select import.',
		copyJsonBtn: 'Copy JSON',
		importReplaceBtn: 'Import and replace',
		jsonCopiedNotice: 'Allowlist JSON copied to clipboard.',
		importedNotice: 'Imported {count} allowlisted command(s).',
		importFailedNotice: 'Import failed: {error}',
	},
};
