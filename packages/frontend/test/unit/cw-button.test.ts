/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { expect, test, vi } from 'vitest';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import { cwButton } from '@/hybrid/cw-button.js';

test('content warning emits a toggle and reflects the parent state', async () => {
	const host = document.createElement('div');
	const emit = vi.fn();
	const inputs = createSnapshotChannel({ expanded: false, action: 'Show', summary: '2 files' });
	const dispose = cwButton.mount(host, {
		inputs, emit, services: undefined, signal: new AbortController().signal,
	});
	try {
		const button = host.querySelector('button')!;
		expect(button.textContent).toContain('2 files');
		button.click();
		expect(emit).toHaveBeenCalledWith('toggle');
		inputs.publish({ expanded: true, action: 'Hide', summary: '2 files' });
		await new Promise(resolve => setTimeout(resolve, 0));
		expect(button.textContent).toBe('Hide');
		expect(button.getAttribute('aria-expanded')).toBe('true');
	} finally {
		dispose();
	}
});
