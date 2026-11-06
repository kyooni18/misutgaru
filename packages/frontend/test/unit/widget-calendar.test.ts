/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/vue';
import { nextTick } from 'vue';
import type { Ref } from 'vue';
import WidgetCalendar from '@/widgets/WidgetCalendar.vue';
import { useLowresTime } from '@@/js/use-lowres-time.js';

vi.mock('@/os.js', () => ({ popup: vi.fn() }));
vi.mock('@@/js/use-lowres-time.js', async () => {
	const { ref } = await import('vue');
	const time = ref(0);
	return { useLowresTime: () => time, TIME_UPDATE_INTERVAL: 10_000 };
});

const clock = useLowresTime() as Ref<number>;

function setTime(date: Date) {
	vi.setSystemTime(date);
	clock.value = date.getTime();
}

describe('calendar widget', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	test('lays out leap February and a six-week month with localized headings and today marked', async () => {
		setTime(new Date(2024, 1, 29, 12));
		const view = render(WidgetCalendar);
		const table = view.getByRole('table', { name: 'February 2024' });
		expect(view.getAllByRole('columnheader').map(header => header.textContent)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
		expect(table.querySelectorAll('time')).toHaveLength(29);
		expect(table.querySelectorAll('tbody tr')).toHaveLength(5);
		expect(Array.from(table.querySelectorAll('tbody tr:first-child td')).map(cell => cell.textContent)).toEqual(['', '', '', '', '1', '2', '3']);
		expect(table.querySelector('[aria-current="date"]')?.getAttribute('datetime')).toBe('2024-02-29');

		await fireEvent.click(view.getByTestId('calendar-next'));
		const march = view.getByRole('table', { name: 'March 2024' });
		expect(march.querySelectorAll('tbody tr')).toHaveLength(6);
		expect(march.querySelectorAll('time')).toHaveLength(31);
		expect(march.querySelector('[aria-current]')).toBeNull();
	});

	test('browses across year boundaries and returns to today without changing widget settings', async () => {
		setTime(new Date(2024, 11, 31, 12));
		const view = render(WidgetCalendar, { props: { widget: { id: 'calendar', data: { transparent: true } } } });
		expect(view.getByTestId('mkw-calendar').classList.contains('_panel')).toBe(false);
		expect((view.getByRole('button', { name: 'Today' }) as HTMLButtonElement).disabled).toBe(true);

		await fireEvent.click(view.getByRole('button', { name: 'January 2025' }));
		expect(view.getByRole('table', { name: 'January 2025' }).querySelectorAll('time')).toHaveLength(31);
		await fireEvent.click(view.getByTestId('calendar-previous'));
		await fireEvent.click(view.getByTestId('calendar-previous'));
		expect(view.getByRole('table', { name: 'November 2024' }).querySelectorAll('time')).toHaveLength(30);
		await fireEvent.click(view.getByRole('button', { name: 'Today' }));
		expect(view.getByRole('table', { name: 'December 2024' }).querySelector('[aria-current="date"]')?.textContent).toBe('31');
		expect(view.emitted().updateProps).toBeUndefined();
	});

	test('follows local midnight but keeps a browsed month pinned through subsequent clock updates', async () => {
		setTime(new Date(2024, 0, 31, 23, 59, 55));
		const view = render(WidgetCalendar);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(view.getByRole('table', { name: 'February 2024' }).querySelector('[aria-current="date"]')?.textContent).toBe('1');

		await fireEvent.click(view.getByTestId('calendar-previous'));
		setTime(new Date(2024, 2, 1));
		await nextTick();
		expect(view.getByRole('table', { name: 'January 2024' }).querySelector('[aria-current]')).toBeNull();
		await fireEvent.click(view.getByRole('button', { name: 'Today' }));
		expect(view.getByRole('table', { name: 'March 2024' })).toBeTruthy();
	});

	test('cancels a pending midnight refresh when the widget is removed', () => {
		setTime(new Date(2024, 11, 31, 23, 59, 55));
		const view = render(WidgetCalendar);
		expect(vi.getTimerCount()).toBe(1);
		view.unmount();
		expect(vi.getTimerCount()).toBe(0);
	});
});
