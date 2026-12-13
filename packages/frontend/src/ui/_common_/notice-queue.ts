/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { computed } from 'vue';
import { $i } from '@/i.js';
import { isPreviewMode } from '@/theme.js';
import { shouldSuggestRestoreBackup } from '@/preferences/utility.js';
import { shouldSuggestReload } from '@/utility/reload-suggest.js';

export type ShellNotice = 'reload' | 'themePreview' | 'restoreBackup' | 'announcements';

/**
 * The shell's notice row works like a departure board: one line at a time,
 * the most urgent first, and the next one appears when it is resolved. Hosts
 * render only `currentNotice`, so notices never stack and push the page down.
 *
 * Order: a stale app (reload) beats everything; theme preview must stay
 * escapable; backup restore is a one-time offer; server announcements last.
 */
export const currentNotice = computed<ShellNotice | null>(() => {
	if (shouldSuggestReload.value) return 'reload';
	if (isPreviewMode.value) return 'themePreview';
	if (shouldSuggestRestoreBackup.value) return 'restoreBackup';
	return $i != null ? 'announcements' : null;
});
