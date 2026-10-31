/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { navbarBlurView, navbarScrollBlurView } from '../ui/_common_/navbar.blur.mun';
import { defineMunIsland } from './mun-island.js';
export const navbarBlur = defineMunIsland<{ edge?: 'top' | 'bottom'; drawer?: boolean; animated?: boolean }>(({ edge, drawer, animated }) => edge ? navbarScrollBlurView(edge) : navbarBlurView(drawer, animated));
if (import.meta.hot) import.meta.hot.accept('../ui/_common_/navbar.blur.mun', module => {
 if (module) navbarBlur.replaceRender(({ edge, drawer, animated }) => edge ? module.navbarScrollBlurView(edge) : module.navbarBlurView(drawer, animated));
});
