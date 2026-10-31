/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { navbarBlurView } from '../ui/_common_/navbar.blur.mun';
import { defineMunIsland } from './mun-island.js';
export const navbarBlur = defineMunIsland<Record<string, never>>(() => navbarBlurView());
if (import.meta.hot) import.meta.hot.accept('../ui/_common_/navbar.blur.mun', module => {
 if (module) navbarBlur.replaceRender(() => module.navbarBlurView());
});
