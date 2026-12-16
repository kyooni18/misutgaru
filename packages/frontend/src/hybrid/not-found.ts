/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { notFoundView } from '../pages/not-found.mun';
import { defineMunIsland } from './mun-island.js';

export interface NotFoundInputs extends Record<string, unknown> {
	readonly title: string;
	readonly home: string;
	readonly text: string;
	readonly image?: string | null;
}

export const notFound = defineMunIsland<NotFoundInputs>((inputs, context) => notFoundView(inputs, () => context.emit('home')));

if (import.meta.hot) import.meta.hot.accept('../pages/not-found.mun', module => {
	if (!module) return;
	notFound.replaceRender((inputs, context) => module.notFoundView(inputs, () => context.emit('home')));
});
