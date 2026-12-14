/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ref } from 'vue';

export type MobileSection = 'timeline' | 'notifications' | 'widgets';

// The section lives in the history entry, so Back from Notifications returns to the timeline
// instead of leaving the page, and a reload keeps the section that was showing.
const KEY = 'misutgaruSection';

function sectionOf(state: unknown): MobileSection {
	const value = state != null && typeof state === 'object' ? (state as Record<string, unknown>)[KEY] : null;
	return value === 'notifications' || value === 'widgets' ? value : 'timeline';
}

function withSection(section: MobileSection) {
	const state = window.history.state != null && typeof window.history.state === 'object' ? { ...window.history.state } : {};
	if (section === 'timeline') delete state[KEY];
	else state[KEY] = section;
	return state;
}

// Which main view the phone shell shows on the timeline page.
export const mobileSection = ref<MobileSection>(sectionOf(window.history.state));

window.addEventListener('popstate', event => {
	mobileSection.value = sectionOf(event.state);
});

/**
 * Switches the phone section of the current timeline entry. Leaving the timeline adds one history
 * entry; moving between other sections replaces it; returning to the timeline pops it.
 */
export function showMobileSection(section: MobileSection) {
	if (section === mobileSection.value) return;
	const entry = sectionOf(window.history.state);
	mobileSection.value = section;
	if (section === 'timeline') {
		if (entry !== 'timeline') window.history.back();
	} else if (entry === 'timeline') {
		window.history.pushState(withSection(section), '');
	} else {
		window.history.replaceState(withSection(section), '');
	}
}

/** Marks the entry the router just pushed as showing `section`, without adding another. */
export function markMobileSection(section: MobileSection) {
	mobileSection.value = section;
	window.history.replaceState(withSection(section), '');
}
