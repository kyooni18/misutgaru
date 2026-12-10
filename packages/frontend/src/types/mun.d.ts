/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

declare module '*.mun' {
 export function mediaDownloadView(inputs: import('../hybrid/media-download.js').MediaDownloadInputs, emit: (name: string, payload?: unknown) => void): import('@mun-ui/core').ViewGraphValue;
 export function menuView(menu: import('../hybrid/menu.js').NativeMenu): import('@mun-ui/core').ViewGraphValue;
 export function navbarScrollBlurView(edge: 'top' | 'bottom'): import('@mun-ui/core').ViewGraphValue;
 export function navbarBlurView(drawer?: boolean, animated?: boolean): import('@mun-ui/core').ViewGraphValue;
 export function sidebarHeadView(inputs: import('../hybrid/sidebar.js').SidebarHeadInputs, services: import('../hybrid/sidebar.js').SidebarHeadServices): import('@mun-ui/core').ViewGraphValue;
 export function sidebarSheetView(inputs: import('../hybrid/sidebar.js').SidebarSheetInputs, services: import('../hybrid/sidebar.js').SidebarSheetServices, local: Record<string, unknown>): import('@mun-ui/core').ViewGraphValue;
 export function sidebarNotificationEmptyView(inputs: import('../hybrid/sidebar.js').SidebarNotificationEmptyInputs, services: import('../hybrid/sidebar.js').SidebarNotificationEmptyServices): import('@mun-ui/core').ViewGraphValue;
 export function sidebarBlurView(inputs: import('../hybrid/sidebar.js').SidebarBlurInputs): import('@mun-ui/core').ViewGraphValue;
 export function themePreviewingView(inputs: import('../hybrid/theme-previewing.js').ThemePreviewingInputs, services: import('../hybrid/theme-previewing.js').ThemePreviewingServices): import('@mun-ui/core').ViewGraphValue;
 export function headerActionsView(inputs: import('../hybrid/header-actions.js').HeaderActionInputs, services: import('../hybrid/header-actions.js').HeaderActionServices): import('@mun-ui/core').ViewGraphValue;
	import type { ViewGraphValue } from '@mun-ui/core';
	const view: ViewGraphValue;
	export default view;
	export function popupBlurView(amount: number): ViewGraphValue;
	export function AnimatedNumber(props: import('@mun-ui/core').NamedArguments<{ value: number; format?: (value: number) => string }>): ViewGraphValue;
	export function userPopupCard(inputs: import('../hybrid/user-popup-card.js').UserPopupCardInputs, emit: (name: string, payload?: unknown) => void): ViewGraphValue;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	export function navbarView(ctx: Record<string, any>): any;
	export function postFormHeaderView(inputs: import('../hybrid/post-form.js').PostFormHeaderInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormServices): ViewGraphValue;
	export function postFormTargetsView(inputs: import('../hybrid/post-form.js').PostFormTargetsInputs, emit: (name: string, payload?: unknown) => void): ViewGraphValue;
	export function postFormEditorView(inputs: import('../hybrid/post-form.js').PostFormEditorInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormServices): ViewGraphValue;
	export function postFormView(inputs: import('../hybrid/post-form.js').PostFormInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormFullServices): ViewGraphValue;
	export function postFormFooterView(inputs: import('../hybrid/post-form.js').PostFormFooterInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormServices): ViewGraphValue;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	export function pageHeaderView(ctx: Record<string, any>): any;
}
