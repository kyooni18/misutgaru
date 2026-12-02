/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { postFormFooterView, postFormHeaderView } from '../components/MkPostForm.mun';
import { defineMunIsland } from './mun-island.js';

export type PostFormClasses = Readonly<Record<string, string>>;

export interface PostFormHeaderInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly t: Readonly<{ cancel: string; account: string; visibility: string; disableFederation: string; other: string }>;
	readonly fixed: boolean;
	readonly avatarUrl: string | null;
	readonly visibility: 'public' | 'home' | 'followers' | 'specified';
	readonly visibilityName: string;
	readonly channelName: string | null;
	readonly localOnly: boolean;
	readonly canPost: boolean;
	readonly posting: boolean;
	readonly posted: boolean;
	readonly submitText: string;
	readonly submitIcon: string;
}

export interface PostFormToolbarItem {
	readonly key: string;
	readonly text: string;
	readonly icon: string;
	readonly active?: boolean;
}

export interface PostFormFooterInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly left: readonly PostFormToolbarItem[];
	readonly right: readonly PostFormToolbarItem[];
}

export interface PostFormServices {
	/** A stable ref callback per key: registers the element and attaches its tooltip/click animation. */
	slot(key: string, tooltip: string | null, clickAnime?: boolean): (element: HTMLElement | null) => void;
}

type Emit = (name: string, payload?: unknown) => void;

export const postFormHeader = defineMunIsland<PostFormHeaderInputs, PostFormServices>((inputs, context) => postFormHeaderView(inputs, context.emit as Emit, context.services));
export const postFormFooter = defineMunIsland<PostFormFooterInputs, PostFormServices>((inputs, context) => postFormFooterView(inputs, context.emit as Emit, context.services));
if (import.meta.hot) import.meta.hot.accept('../components/MkPostForm.mun', module => {
	if (!module) return;
	postFormHeader.replaceRender((inputs, context) => module.postFormHeaderView(inputs, context.emit as Emit, context.services));
	postFormFooter.replaceRender((inputs, context) => module.postFormFooterView(inputs, context.emit as Emit, context.services));
});
