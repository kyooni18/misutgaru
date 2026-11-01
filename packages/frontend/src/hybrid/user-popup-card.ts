/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { userPopupCard } from '../components/MkUserPopupCard.mun';
import { defineMunIsland } from './mun-island.js';

export interface UserPopupCardInputs extends Record<string, unknown> {
	readonly loaded: boolean;
	readonly bannerUrl: string | null;
	readonly followsYou: boolean;
	readonly followsYouText: string;
	readonly hasDescription: boolean;
	readonly noDescriptionText: string;
	readonly menuText: string;
}

export const popupCard = defineMunIsland<UserPopupCardInputs>((inputs, context) => userPopupCard(inputs, context.emit));
if (import.meta.hot) import.meta.hot.accept('../components/MkUserPopupCard.mun', module => {
	if (module) popupCard.replaceRender((inputs, context) => module.userPopupCard(inputs, context.emit));
});
