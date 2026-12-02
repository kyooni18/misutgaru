/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The attached-file menu of the post form (formerly in MkPostFormAttaches.vue).
import type * as Misskey from 'misskey-js';
import type { MenuItem } from '@/types/menu.js';
import type { Content } from '@/components/MkLightbox.types.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { globalEvents } from '@/events.js';
import { isPreviewable, getType } from '@/utility/lightbox.js';

export interface AttachMenuHandlers {
	mock: boolean;
	detach(id: string): void;
	changeSensitive(file: Misskey.entities.DriveFile, isSensitive: boolean): void;
	changeName(file: Misskey.entities.DriveFile, name: string): void;
}

let menuShowing = false;

export function showAttachMenu(file: Misskey.entities.DriveFile, files: readonly Misskey.entities.DriveFile[], ev: MouseEvent | KeyboardEvent, handlers: AttachMenuHandlers): void {
	if (menuShowing) return;
	const { mock } = handlers;

	const detach = () => { if (!mock) handlers.detach(file.id); };
	const toggleSensitive = () => {
		if (mock) {
			handlers.changeSensitive(file, !file.isSensitive);
			return;
		}
		misskeyApi('drive/files/update', { fileId: file.id, isSensitive: !file.isSensitive })
			.then(() => handlers.changeSensitive(file, !file.isSensitive));
	};
	const rename = async () => {
		if (mock) return;
		const { canceled, result } = await os.inputText({ title: i18n.ts.enterFileName, default: file.name, minLength: 1 });
		if (canceled) return;
		await misskeyApi('drive/files/update', { fileId: file.id, name: result });
		handlers.changeName(file, result);
	};
	const describe = async () => {
		if (mock) return;
		const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkFileCaptionEditWindow.vue').then(x => x.default), {
			default: file.comment ?? '',
			file,
		}, {
			done: caption => {
				const comment = caption.length === 0 ? null : caption;
				misskeyApi('drive/files/update', { fileId: file.id, comment }).then(() => { file.comment = comment; });
			},
			closed: () => dispose(),
		});
	};
	const detachAndDelete = async () => {
		if (mock) return;
		detach();
		const { canceled } = await os.confirm({ type: 'warning', text: i18n.tsx.driveFileDeleteConfirm({ name: file.name }) });
		if (canceled) return;
		await os.apiWithDialog('drive/files/delete', { fileId: file.id });
		globalEvents.emit('driveFilesDeleted', [file]);
	};

	const menuItems: MenuItem[] = [{
		text: i18n.ts.renameFile,
		icon: 'ti ti-forms',
		action: () => { void rename(); },
	}, {
		text: file.isSensitive ? i18n.ts.unmarkAsSensitive : i18n.ts.markAsSensitive,
		icon: file.isSensitive ? 'ti ti-eye-exclamation' : 'ti ti-eye',
		action: toggleSensitive,
	}, {
		text: i18n.ts.describeFile,
		icon: 'ti ti-text-caption',
		action: () => { void describe(); },
	}];

	if (isPreviewable(file.type)) {
		menuItems.push({
			text: i18n.ts.preview,
			icon: 'ti ti-photo-search',
			action: async () => {
				const contents = files.filter(item => isPreviewable(item.type)).map<Content>(item => ({
					id: item.id,
					type: getType(item.type),
					url: item.url,
					thumbnailUrl: item.thumbnailUrl,
					width: item.properties.width,
					height: item.properties.height,
					filename: item.name,
					file: item,
				}));
				const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkLightbox.vue').then(x => x.default), {
					defaultIndex: contents.findIndex(content => content.id === file.id),
					contents,
					initiallyRevealedContentIds: [file.id],
				}, {
					closed: () => dispose(),
				});
			},
		});
	}

	menuItems.push({ type: 'divider' }, {
		text: i18n.ts.attachCancel,
		icon: 'ti ti-circle-x',
		action: detach,
	}, {
		text: i18n.ts.deleteFile,
		icon: 'ti ti-trash',
		danger: true,
		action: () => { void detachAndDelete(); },
	});

	if (prefer.s.devMode) {
		menuItems.push({ type: 'divider' }, {
			icon: 'ti ti-hash',
			text: i18n.ts.copyFileId,
			action: () => { copyToClipboard(file.id); },
		});
	}

	os.popupMenu(menuItems, (ev.currentTarget ?? ev.target) as HTMLElement).then(() => { menuShowing = false; });
	menuShowing = true;
}
