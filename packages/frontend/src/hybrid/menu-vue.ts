/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { computed, effectScope, h, isRef, render, shallowRef, unref, watchEffect } from 'vue';
import { createSnapshotChannel } from './contracts.js';
import type { AppContext, VNode } from 'vue';
import type { InnerMenuItem, MenuItem, MenuParent, MenuRadio } from '@/types/menu.js';
import type { MenuEntry, MenuFeed } from './menu-types.js';
import MkAvatar from '@/components/global/MkAvatar.vue';
import MkUserName from '@/components/global/MkUserName.vue';
import c from '@/components/MkMenu.module.scss';
import * as os from '@/os.js';

const childrenCache = new WeakMap<MenuParent, MenuItem[]>();
let nextKey = 0;

// This bridge is the only code that reads MenuItem's legacy Vue refs. Arbitrary
// component rows, avatars and rich user names are explicit Vue leaf containers;
// Vue never renders the menu graph or writes to Mün-owned row DOM.
export function createMenuFeed(getItems: () => MenuItem[], context: AppContext, links: {
	navigate(to: string, event: PointerEvent): void;
	contextmenu(to: string, event: PointerEvent): void;
}): MenuFeed {
	const scope = effectScope(true);
	const channel = createSnapshotChannel<readonly MenuEntry[]>([]);
	const keys = new WeakMap<object, number>();
	const promises = new WeakMap<object, ReturnType<typeof shallowRef<InnerMenuItem>>>();
	const leaves = new Map<string, { ref: (element: HTMLElement | null) => void; node: ReturnType<typeof shallowRef<() => VNode>> }>();
	const leafDisposers = new Set<() => void>();
	let disposed = false;
	const leaf = (key: string, node: () => VNode) => {
		const existing = leaves.get(key);
		if (existing) { existing.node.value = node; return existing.ref; }
		const currentNode = shallowRef(node);
		let stop: (() => void) | undefined;
		let host: HTMLElement | undefined;
		const ref = (element: HTMLElement | null) => {
			if (host === element) return;
			stop?.();
			if (host) render(null, host);
			host = element ?? undefined;
			if (host && !disposed) {
				stop = scope.run(() => watchEffect(() => {
					const vnode = currentNode.value();
					vnode.appContext = context;
					render(vnode, element!);
				}));
			}
		};
		leafDisposers.add(() => ref(null));
		leaves.set(key, { ref, node: currentNode });
		return ref;
	};
	const radioItems = (item: MenuRadio): MenuItem[] => item.options.map(option => ({
		type: 'radioOption', text: option.label,
		active: computed(() => unref(item.ref) === option.value),
		action: () => { if (isRef(item.ref)) item.ref.value = option.value; else (item as unknown as { ref: typeof option.value }).ref = option.value; },
	}));
	const children = async (item: MenuParent | MenuRadio) => {
		if (item.type === 'radio') return radioItems(item);
		if (childrenCache.has(item)) return childrenCache.get(item)!;
		const items = await (typeof item.children === 'function' ? item.children() : item.children);
		childrenCache.set(item, items);
		return items;
	};
	scope.run(() => watchEffect(() => {
		const entries: MenuEntry[] = [];
		for (const original of getItems()) {
			if (original == null) continue;
			let item: InnerMenuItem;
			if ('then' in original) {
				let pending = promises.get(original);
				if (!pending) {
					pending = shallowRef<InnerMenuItem>({ type: 'pending' });
					promises.set(original, pending);
					const target = pending;
					void original.then(value => { if (!disposed) target.value = value; }, error => { console.error('Menu item failed to resolve', error); });
				}
				item = pending.value!;
			} else item = original;
			if (!keys.has(original)) keys.set(original, nextKey++);
			const key = keys.get(original)!;
			const entry: MenuEntry = {
				key, type: item.type ?? 'button',
				...('text' in item ? { text: String(unref(item.text)), caption: unref(item.caption) } : {}),
				...('icon' in item ? { icon: item.icon } : {}),
				...('active' in item ? { active: unref(item.active) } : {}),
				...('disabled' in item ? { disabled: unref(item.disabled) } : {}),
				...('indicate' in item ? { indicate: item.indicate } : {}),
				...('danger' in item ? { danger: item.danger } : {}),
				...('action' in item ? { action: item.action } : {}),
			};
			const value = { ...entry };
			if (item.type === 'switch') {
				const source = item;
				value.checked = unref(source.ref);
				value.toggle = () => {
					if (unref(source.disabled)) return;
					if (isRef(source.ref)) source.ref.value = !source.ref.value;
					else (source as unknown as { ref: boolean }).ref = !source.ref;
				};
			}
			if (item.type === 'parent' || item.type === 'radio') {
				const source = item;
				value.children = async () => {
					const items = await children(source);
					return createMenuFeed(() => items, context, links);
				};
				value.drawerChildren = async (anchor, onOpen) => {
					const items = await children(source);
					if (onOpen()) await os.popupMenu(items, anchor);
				};
			}
			if (item.type === 'link') {
				const to = item.to;
				value.href = to;
				value.navigate = event => links.navigate(to, event);
				value.contextmenu = event => links.contextmenu(to, event);
			}
			if (item.type === 'a') { value.href = item.href; value.target = item.target; value.download = item.download; }
			const avatar = item.type === 'user' ? item.user : 'avatar' in item ? item.avatar : undefined;
			if (avatar) value.avatar = leaf(`${key}:avatar`, () => h(MkAvatar, { user: avatar, class: c.avatar }));
			if (item.type === 'user') {
				const user = item.user;
				value.userName = leaf(`${key}:user`, () => h(MkUserName, { user }));
			}
			if (item.type === 'component') {
				const source = item;
				value.component = leaf(`${key}:component`, () => h(source.component, Object.fromEntries(Object.entries(source.props ?? {}).map(([name, prop]) => [name, unref(prop)]))));
			}
			entries.push(Object.freeze(value));
		}
		channel.publish(Object.freeze(entries));
	}));
	return { ...channel, dispose: () => {
		if (disposed) return;
		disposed = true;
		scope.stop();
		for (const dispose of leafDisposers) dispose();
	} };
}
