/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/vue';
import MkDraggable from '@/components/MkDraggable.vue';
import type { DefaultStoredWidget } from '@/components/MkWidgets.vue';
import Widgets from '@/ui/_common_/widgets.vue';
import { prefer } from '@/preferences.js';

vi.mock('@/preferences.js', async () => {
	const { reactive, computed } = await import('vue');
	const state = reactive({ animation: false, widgets: [] as DefaultStoredWidget[] });
	return {
		prefer: {
			s: state,
			r: { widgets: computed(() => state.widgets) },
			commit: vi.fn((key: 'widgets', value: DefaultStoredWidget[]) => { state[key] = value; }),
		},
	};
});

// The preference owner must preserve placement regardless of which widget
// emits an update. Widget rendering/configuration itself is covered separately.
vi.mock('@/components/MkWidgets.vue', async () => {
	const { defineComponent, h } = await import('vue');
	return {
		default: defineComponent({
			emits: ['updateWidget'],
			setup(_props, { emit }) {
				return () => h('button', { onClick: () => emit('updateWidget', { id: 'left', data: { transparent: true } }) }, 'Configure');
			},
		}),
	};
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe('widget management', () => {
	test('a quickly canceled drag cannot reactivate drop overlays or leave a timer after unmount', async () => {
		vi.useFakeTimers();
		const view = render(MkDraggable, { props: { modelValue: [{ id: 'a' }], direction: 'vertical' } });
		const item = view.container.querySelector<HTMLElement>('[draggable]')!;
		const dataTransfer = new DataTransfer();
		await fireEvent.dragStart(item, { dataTransfer });
		await fireEvent.dragEnd(item, { dataTransfer });
		await vi.advanceTimersByTimeAsync(20);
		expect(view.container.firstElementChild?.className).not.toMatch(/dragging/);

		await fireEvent.dragStart(item, { dataTransfer });
		view.unmount();
		const replacement = render(MkDraggable, { props: { modelValue: [{ id: 'b' }], direction: 'vertical' } });
		await vi.advanceTimersByTimeAsync(20);
		expect(replacement.container.firstElementChild?.className).not.toMatch(/dragging/);
	});

	test('reordering finishes the drag even if the source never receives dragend', async () => {
		vi.useFakeTimers();
		const view = render(MkDraggable, { props: { modelValue: [{ id: 'a' }, { id: 'b' }], direction: 'vertical', group: 'widgets' } });
		const [source, target] = view.container.querySelectorAll<HTMLElement>('[draggable]');
		const dataTransfer = new DataTransfer();
		await fireEvent.dragStart(source, { dataTransfer });
		await vi.advanceTimersByTimeAsync(20);
		expect(view.container.firstElementChild?.className).toMatch(/dragging/);
		await fireEvent.drop(target.lastElementChild!, { dataTransfer });
		expect(view.emitted()['update:modelValue']).toEqual([[[{ id: 'b' }, { id: 'a' }]]]);
		expect(view.container.firstElementChild?.className).not.toMatch(/dragging/);
	});

	test('an empty list rejects foreign drag groups without removing the source widget', async () => {
		const source = render(MkDraggable, { props: { modelValue: [{ id: 'a' }], direction: 'vertical', group: 'widgets' } });
		const target = render(MkDraggable, { props: { modelValue: [], direction: 'vertical', group: 'other' } });
		const item = source.container.querySelector<HTMLElement>('[draggable]')!;
		const dataTransfer = new DataTransfer();
		await fireEvent.dragStart(item, { dataTransfer });
		await fireEvent.drop(target.container.firstElementChild!.firstElementChild!, { dataTransfer });
		expect(source.emitted()['update:modelValue']).toBeUndefined();
		expect(target.emitted()['update:modelValue']).toBeUndefined();
		await fireEvent.dragEnd(item, { dataTransfer });
	});

	test('editing from the combined sidebar preserves left/right placement and other widget data', async () => {
		const widgets = [
			{ id: 'left', name: 'calendar', place: 'left', data: {} },
			{ id: 'right', name: 'clock', place: 'right', data: { transparent: false } },
		];
		prefer.commit('widgets', widgets);
		const view = render(Widgets);
		await fireEvent.click(view.getByRole('button', { name: 'Configure' }));
		expect(prefer.s.widgets).toEqual([{ ...widgets[0], data: { transparent: true } }, widgets[1]]);
	});
});
