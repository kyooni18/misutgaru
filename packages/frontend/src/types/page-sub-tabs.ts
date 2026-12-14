/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { Tab } from '@/components/global/MkPageHeader.tabs.vue';

/**
 * A second tab row a page body hands to its header. While `docked`, the header
 * draws it inside its own bar, so the header's blur and tint grow to cover it.
 */
export type PageSubTabs = {
	tabs: readonly Tab[];
	tab: string;
	docked: boolean;
	select(key: string): void;
};
