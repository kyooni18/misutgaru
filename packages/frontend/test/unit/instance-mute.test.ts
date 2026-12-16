/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { expect, test, vi } from 'vitest';
import { instanceMute } from '@/hybrid/instance-mute.js';
import { createSnapshotChannel } from '@/hybrid/contracts.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('instance mute saves trimmed domains without losing edits during a request', async () => {
	const host = document.createElement('div');
	const pending = Promise.withResolvers<boolean>();
	const save = vi.fn(() => pending.promise);
	const inputs = createSnapshotChannel(Object.freeze({
		initial: 'one.test', title: 'Mute', heading: 'Domains', description: 'One per line', description2: '', save: 'Save',
	}));
	const dispose = instanceMute.mount(host, {
		inputs, services: { save }, signal: new AbortController().signal, emit: () => {},
	});
	try {
		const editor = host.querySelector('textarea')!;
		const button = host.querySelector('button')!;
		expect(editor.value).toBe('one.test');
		expect(button.disabled).toBe(true);
		editor.value = ' one.test \n\n two.test ';
		editor.dispatchEvent(new Event('input'));
		await flush();
		button.click();
		await flush();
		expect(save).toHaveBeenCalledWith(['one.test', 'two.test']);
		expect(button.disabled).toBe(true);
		editor.value = ' three.test ';
		editor.dispatchEvent(new Event('input'));
		pending.resolve(true);
		await flush();
		expect(editor.value).toBe(' three.test ');
		expect(button.disabled).toBe(false);
		button.click();
		await flush();
		expect(editor.value).toBe('three.test');
		expect(button.disabled).toBe(true);
	} finally {
		dispose();
	}
});
