/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { expect, test, vi } from 'vitest';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import { profiles } from '@/hybrid/profiles.js';
import { notificationConfig } from '@/hybrid/notification-config.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('profiles removes only the selected backup after a successful request', async () => {
	const host = document.createElement('div');
	const remove = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
	const dispose = profiles.mount(host, {
		inputs: createSnapshotChannel({ names: ['A', 'B'], remove: 'Delete' }),
		services: { remove }, signal: new AbortController().signal, emit: () => {},
	});
	try {
		const button = host.querySelectorAll('button')[1];
		button.click();
		await flush();
		expect(host.querySelectorAll('details')).toHaveLength(2);
		button.click();
		await flush();
		expect(remove).toHaveBeenLastCalledWith('B');
		expect(host.querySelectorAll('details')).toHaveLength(1);
		expect(host.querySelector('summary')?.textContent).toBe('A');
	} finally {
		dispose();
	}
});

test('list notifications require a choice and other audiences omit the list ID', async () => {
	const host = document.createElement('div');
	const save = vi.fn();
	const dispose = notificationConfig.mount(host, {
		inputs: createSnapshotChannel({
			initialType: 'never' as const, initialList: '',
			types: ['all', 'list', 'never'].map(value => ({ value, label: value })),
			lists: [{ value: 'friends', label: 'Friends' }],
			audience: 'Audience', userList: 'List', save: 'Save',
		}),
		services: { save }, signal: new AbortController().signal, emit: () => {},
	});
	try {
		const audience = host.querySelector('select')!;
		expect(audience.options[2].textContent).toBe('never');
		expect(audience.value).toBe('never');
		audience.value = 'list';
		audience.dispatchEvent(new Event('change'));
		await flush();
		expect(host.querySelector('button')!.disabled).toBe(true);
		const list = host.querySelectorAll('select')[1];
		expect(list.value).toBe('');
		list.value = 'friends';
		list.dispatchEvent(new Event('change'));
		await flush();
		host.querySelector('button')!.click();
		audience.value = 'all';
		audience.dispatchEvent(new Event('change'));
		await flush();
		host.querySelector('button')!.click();
		expect(save.mock.calls).toEqual([[{ type: 'list', userListId: 'friends' }], [{ type: 'all' }]]);
	} finally {
		dispose();
	}
});
