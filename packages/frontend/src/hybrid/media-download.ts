/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { mediaDownloadView } from '../components/MkMediaDownload.mun';
import { defineMunIsland } from './mun-island.js';

export interface MediaDownloadInputs extends Record<string, unknown> {
	readonly titleId: string;
	readonly descriptionId: string;
	readonly busy: boolean;
	readonly selectedCount: number;
	readonly allSelected: boolean;
	readonly status: string;
	readonly files: readonly Readonly<{
		id: string;
		name: string;
		url: string;
		detail: string;
		icon: string;
		thumbnail: string | null;
		selected: boolean;
		state: 'idle' | 'pending' | 'sent' | 'failed';
	}>[];
	readonly labels: Readonly<{
		title: string;
		description: string;
		selectAll: string;
		clearSelection: string;
		download: string;
		close: string;
		pending: string;
		sent: string;
		failed: string;
		openOriginal: string;
		empty: string;
	}>;
}

export const mediaDownload = defineMunIsland<MediaDownloadInputs>((inputs, context) => mediaDownloadView(inputs, context.emit));
if (import.meta.hot) import.meta.hot.accept('../components/MkMediaDownload.mun', module => {
	if (module) mediaDownload.replaceRender((inputs, context) => module.mediaDownloadView(inputs, context.emit));
});
