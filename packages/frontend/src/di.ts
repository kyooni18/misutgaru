/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { InjectionKey, Ref, ComputedRef, ShallowRef } from 'vue';
import type { PageSubTabs } from '@/types/page-sub-tabs.js';
import type { PageMetadata } from '@/page.js';
import type { Router } from '@/router.js';

export type MobileShell = {
	openDrawer: () => void;
	openWidgets: () => void;
	isMobile: Ref<boolean>;
};

export const DI = {
	mobileShell: Symbol() as InjectionKey<MobileShell>,
	routerCurrentDepth: Symbol() as InjectionKey<number>,
	router: Symbol() as InjectionKey<Router>,
	mock: Symbol() as InjectionKey<boolean>,
	pageMetadata: Symbol() as InjectionKey<Ref<PageMetadata | null>>,
	viewId: Symbol() as InjectionKey<string>,
	currentStickyTop: Symbol() as InjectionKey<Ref<number>>,
	/** Set by the slide-over sheet, whose page floats on a blur with no fills. */
	floatingSheet: Symbol() as InjectionKey<boolean>,
	pageSubTabs: Symbol() as InjectionKey<ShallowRef<PageSubTabs | null>>,
	currentStickyBottom: Symbol() as InjectionKey<Ref<number>>,
	mfmEmojiReactCallback: Symbol() as InjectionKey<(emoji: string) => void>,
	inModal: Symbol() as InjectionKey<boolean>,
	inAppSearchMarkerId: Symbol() as InjectionKey<Ref<string | null>>,
	inChannel: Symbol() as InjectionKey<ComputedRef<string | null> | null>, // 現在開いているチャンネルのID
	mkLightboxItemMediaEl: Symbol() as InjectionKey<Ref<HTMLVideoElement | HTMLAudioElement | null>>,
};
