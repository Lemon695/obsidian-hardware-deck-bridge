import type { I18nDict } from '../locale';

export interface BridgeI18n {
	moduleName: string;
	moduleDesc: string;
	enableBridgeName: string;
	reconnectBtn: string;
	showStatusBarName: string;
	showStatusBarDesc: string;
	endpointModeName: string;
	endpointModeDesc: string;
	endpointDefaultOption: string;
	endpointCustomOption: string;
	customEndpointName: string;
	customEndpointDesc: string;
	endpointPrefix: string;
	lastTriggered: string;
	cmdReconnect: string;
	cmdShowStatus: string;
	noticeReconnecting: string;
	noticeStatus: string;
	statusLabelConnected: string;
	statusLabelConnecting: string;
	statusLabelWaiting: string;
	statusLabelError: string;
	statusLabelErrorDetail: string;
	statusLabelDisabled: string;
	barConnected: string;
	barConnecting: string;
	barWaiting: string;
	barError: string;
	barDisabled: string;
	barAriaLabel: string;
}

export const bridgeI18n: I18nDict<BridgeI18n> = {
	zh: {
		moduleName: '桌面桥连接',
		moduleDesc: '通过本机私有 IPC 端点连接硬件宏键盘，仅在当前窗口聚焦时执行命令。',
		enableBridgeName: '启用桌面桥连接',
		reconnectBtn: '重新连接',
		showStatusBarName: '显示底部状态栏指示',
		showStatusBarDesc: '在窗口底部状态栏显示当前桥接连接状态，点击可直达设置页。',
		endpointModeName: '本地端点模式',
		endpointModeDesc: '使用系统默认私有端点路径，或手动指定本地 Unix Socket / Windows 命名管道。',
		endpointDefaultOption: '默认（系统私有路径）',
		endpointCustomOption: '自定义本地端点',
		customEndpointName: '自定义端点路径',
		customEndpointDesc: '需为仅当前用户可读写的 0700/0600 本地 Socket（macOS/Linux）或 Windows 命名管道。',
		endpointPrefix: '端点：{endpoint}',
		lastTriggered: '最近触发：{intent}（{time}）',
		cmdReconnect: '重新连接桌面硬件桥',
		cmdShowStatus: '查看桌面硬件桥连接状态',
		noticeReconnecting: '正在重新连接桌面硬件桥…',
		noticeStatus: 'Hardware Deck Bridge：{state}（{endpoint}）',
		statusLabelConnected: '已连接到桌面桥',
		statusLabelConnecting: '正在连接…',
		statusLabelWaiting: '等待桌面桥上线',
		statusLabelError: '连接异常',
		statusLabelErrorDetail: '异常：{error}',
		statusLabelDisabled: '已停用',
		barConnected: '硬件桥：已连接',
		barConnecting: '硬件桥：连接中',
		barWaiting: '硬件桥：等待中',
		barError: '硬件桥：异常',
		barDisabled: '硬件桥：已关闭',
		barAriaLabel: 'Hardware Deck Bridge（{state}）— {endpoint}',
	},
	en: {
		moduleName: 'Connection',
		moduleDesc: 'Connect to a local hardware deck bridge over private IPC with strict focused-window routing.',
		enableBridgeName: 'Enable bridge',
		reconnectBtn: 'Reconnect',
		showStatusBarName: 'Show status bar indicator',
		showStatusBarDesc: 'Display the current bridge connection state in the bottom status bar.',
		endpointModeName: 'Endpoint mode',
		endpointModeDesc: 'Use the default private socket path or specify a custom local socket or named pipe.',
		endpointDefaultOption: 'Default (private local path)',
		endpointCustomOption: 'Custom local endpoint',
		customEndpointName: 'Custom endpoint path',
		customEndpointDesc: 'Private 0700/0600 local socket (macOS/Linux) or Windows named pipe.',
		endpointPrefix: 'Endpoint: {endpoint}',
		lastTriggered: 'Last triggered: {intent} ({time})',
		cmdReconnect: 'Reconnect desktop bridge',
		cmdShowStatus: 'Show bridge connection status',
		noticeReconnecting: 'Reconnecting to desktop bridge...',
		noticeStatus: 'Hardware Deck Bridge: {state} ({endpoint})',
		statusLabelConnected: 'Connected to desktop bridge',
		statusLabelConnecting: 'Connecting...',
		statusLabelWaiting: 'Waiting for desktop bridge',
		statusLabelError: 'Connection error',
		statusLabelErrorDetail: 'Error: {error}',
		statusLabelDisabled: 'Disabled',
		barConnected: 'Deck: connected',
		barConnecting: 'Deck: connecting',
		barWaiting: 'Deck: waiting',
		barError: 'Deck: error',
		barDisabled: 'Deck: off',
		barAriaLabel: 'Hardware Deck Bridge ({state}) — {endpoint}',
	},
};
