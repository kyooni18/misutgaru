/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { readonly, ref } from 'vue';
import type { Ref } from 'vue';

/**
 * Shell tier (UI direction D6). The one place that decides which navigation
 * frame the shell uses. Page layout must use container queries instead, and
 * device kind is only an input hint, never a layout input.
 *
 * - compact: bottom bar / drawer. Narrow windows and short landscape phones.
 * - rail: icon rail with short labels.
 * - sidebar: full labelled sidebar.
 */
export type ShellTier = 'compact' | 'rail' | 'sidebar';

// Short landscape (a phone on its side) gets compact navigation: a rail there
// leaves too little height for its own items.
const COMPACT_QUERY = '(max-width: 500px), (max-height: 499px)';
const SIDEBAR_QUERY = '(min-width: 1280px)';
// The widgets column needs room beside the sidebar or rail and a page frame.
const WIDGETS_SIDE_QUERY = '(min-width: 1100px) and (min-height: 500px)';

const compactMql = window.matchMedia(COMPACT_QUERY);
const sidebarMql = window.matchMedia(SIDEBAR_QUERY);
const widgetsSideMql = window.matchMedia(WIDGETS_SIDE_QUERY);

function currentTier(): ShellTier {
	if (compactMql.matches) return 'compact';
	if (sidebarMql.matches) return 'sidebar';
	return 'rail';
}

const tier = ref<ShellTier>(currentTier());
const widgetsSide = ref(widgetsSideMql.matches);

function update() {
	tier.value = currentTier();
	widgetsSide.value = widgetsSideMql.matches;
}

compactMql.addEventListener('change', update);
sidebarMql.addEventListener('change', update);
widgetsSideMql.addEventListener('change', update);

export const shellTier: Readonly<Ref<ShellTier>> = readonly(tier);

/** Whether the widgets column fits beside the page in the universal shell. */
export const widgetsSideFits: Readonly<Ref<boolean>> = readonly(widgetsSide);
