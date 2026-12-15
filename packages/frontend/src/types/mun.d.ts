/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

declare module '*.mun' {
 export function switchHelpView(label: string): import('@mun-ui/core').ViewGraphValue;
 export function switchView(input: import('../hybrid/switch.js').SwitchInputs, toggle: () => void): import('@mun-ui/core').ViewGraphValue;
 export function feedbackView(input: import('../hybrid/feedback.js').FeedbackInputs, retry: () => void): import('@mun-ui/core').ViewGraphValue;
 export function tabsView(inputs: import('../hybrid/tabs.js').TabsInputs, services: import('../hybrid/tabs.js').StripServices): import('@mun-ui/core').ViewGraphValue;
 export function mediaDownloadView(inputs: import('../hybrid/media-download.js').MediaDownloadInputs, emit: (name: string, payload?: unknown) => void): import('@mun-ui/core').ViewGraphValue;
 export function menuView(menu: import('../hybrid/menu.js').NativeMenu): import('@mun-ui/core').ViewGraphValue;
 export function navbarScrollBlurView(edge: 'top' | 'bottom'): import('@mun-ui/core').ViewGraphValue;
 export function navbarBlurView(drawer?: boolean, animated?: boolean): import('@mun-ui/core').ViewGraphValue;
 export function sidebarView(inputs: import('../hybrid/sidebar.js').SidebarInputs, services: import('../hybrid/sidebar.js').SidebarServices): import('@mun-ui/core').ViewGraphValue;
 export function sidebarPreviewView(inputs: import('../hybrid/sidebar.js').PreviewInputs, services: import('../hybrid/sidebar.js').PreviewServices): import('@mun-ui/core').ViewGraphValue;
 export function sidebarBlurView(inputs: import('../hybrid/sidebar.js').SidebarBlurInputs): import('@mun-ui/core').ViewGraphValue;
 export function announcementsView(inputs: import('../hybrid/announcements.js').AnnouncementsInputs, services: import('../hybrid/announcements.js').AnnouncementsServices): import('@mun-ui/core').ViewGraphValue;
 export function streamIndicatorView(inputs: import('../hybrid/stream-indicator.js').StreamIndicatorInputs, services: import('../hybrid/stream-indicator.js').StreamIndicatorServices): import('@mun-ui/core').ViewGraphValue;
 export function reloadSuggestionView(inputs: import('../hybrid/reload-suggestion.js').ReloadSuggestionInputs, services: import('../hybrid/reload-suggestion.js').ReloadSuggestionServices): import('@mun-ui/core').ViewGraphValue;
 export function titlebarView(inputs: import('../hybrid/titlebar.js').TitlebarInputs, services: import('../hybrid/titlebar.js').TitlebarServices): import('@mun-ui/core').ViewGraphValue;
 export function bottomNavView(inputs: import('../hybrid/bottom-nav.js').BottomNavInputs, services: import('../hybrid/bottom-nav.js').BottomNavServices): import('@mun-ui/core').ViewGraphValue;
 export function mobilePostButtonView(inputs: import('../hybrid/mobile-post-button.js').MobilePostButtonInputs, services: import('../hybrid/mobile-post-button.js').MobilePostButtonServices): import('@mun-ui/core').ViewGraphValue;
 export function preferenceRestoreView(inputs: import('../hybrid/preference-restore.js').PreferenceRestoreInputs, services: import('../hybrid/preference-restore.js').PreferenceRestoreServices): import('@mun-ui/core').ViewGraphValue;
 export function themePreviewingView(inputs: import('../hybrid/theme-previewing.js').ThemePreviewingInputs, services: import('../hybrid/theme-previewing.js').ThemePreviewingServices): import('@mun-ui/core').ViewGraphValue;
 export function remoteCautionView(inputs: import('../hybrid/remote-caution.js').RemoteCautionInputs): import('@mun-ui/core').ViewGraphValue;
 export function userOnlineIndicatorView(inputs: import('../hybrid/user-online-indicator.js').UserOnlineIndicatorInputs, services: import('../hybrid/user-online-indicator.js').UserOnlineIndicatorServices): import('@mun-ui/core').ViewGraphValue;
 export function googleView(inputs: import('../hybrid/google.js').GoogleInputs, services: import('../hybrid/google.js').GoogleServices): import('@mun-ui/core').ViewGraphValue;
 export function codeInlineView(inputs: import('../hybrid/code-inline.js').CodeInlineInputs): import('@mun-ui/core').ViewGraphValue;
 export function dividerView(inputs: import('../hybrid/divider.js').DividerInputs): import('@mun-ui/core').ViewGraphValue;
 export function sheetControlsView(inputs: import('../hybrid/sheet-controls.js').SheetControlsInputs, services: import('../hybrid/sheet-controls.js').SheetControlsServices): import('@mun-ui/core').ViewGraphValue;
 export function polkadotsView(inputs: import('../hybrid/polkadots.js').PolkadotsInputs): import('@mun-ui/core').ViewGraphValue;
 export function featuredPhotosView(inputs: import('../hybrid/featured-photos.js').FeaturedPhotosInputs): import('@mun-ui/core').ViewGraphValue;
 export function positionSelectorView(inputs: import('../hybrid/position-selector.js').PositionSelectorInputs, services: import('../hybrid/position-selector.js').PositionSelectorServices): import('@mun-ui/core').ViewGraphValue;
 export function floatingBarView(edge: 'top' | 'bottom'): import('@mun-ui/core').ViewGraphValue;
 export function emailSettingsView(inputs: import('../hybrid/email-settings.js').EmailSettingsInputs, services: import('../hybrid/email-settings.js').EmailSettingsServices): import('@mun-ui/core').ViewGraphValue;
 export function headerActionsView(inputs: import('../hybrid/header-actions.js').HeaderActionInputs, services: import('../hybrid/header-actions.js').HeaderActionServices): import('@mun-ui/core').ViewGraphValue;
	import type { ViewGraphValue } from '@mun-ui/core';
	const view: ViewGraphValue;
	export default view;
	export function popupBlurView(amount: number): ViewGraphValue;
	export function sheetBlurView(amount: number, vertical?: boolean): ViewGraphValue;
	export function headerBlurView(amount: number): ViewGraphValue;
	export function modalBackdropView(inputs: import('../hybrid/modal-backdrop.js').ModalBackdropInputs): ViewGraphValue;
	export function AnimatedNumber(props: import('@mun-ui/core').NamedArguments<{ value: number; format?: (value: number) => string }>): ViewGraphValue;
	export function userPopupCard(inputs: import('../hybrid/user-popup-card.js').UserPopupCardInputs, emit: (name: string, payload?: unknown) => void): ViewGraphValue;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	export function navbarView(ctx: Record<string, any>): any;
	export function postFormHeaderView(inputs: import('../hybrid/post-form.js').PostFormHeaderInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormServices): ViewGraphValue;
	export function postFormTargetsView(inputs: import('../hybrid/post-form.js').PostFormTargetsInputs, emit: (name: string, payload?: unknown) => void): ViewGraphValue;
	export function postFormEditorView(inputs: import('../hybrid/post-form.js').PostFormEditorInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormServices): ViewGraphValue;
	export function postFormView(inputs: import('../hybrid/post-form.js').PostFormInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormFullServices): ViewGraphValue;
	export function postFormFooterView(inputs: import('../hybrid/post-form.js').PostFormFooterInputs, emit: (name: string, payload?: unknown) => void, services: import('../hybrid/post-form.js').PostFormServices): ViewGraphValue;
	export function pageHeaderView(inputs: import('../hybrid/page-header.js').PageHeaderInputs, services: import('../hybrid/page-header.js').PageHeaderServices & import('../hybrid/tabs.js').StripServices): ViewGraphValue;
}
