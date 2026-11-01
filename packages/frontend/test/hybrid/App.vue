<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->
<template>
<main>
	<button id="vue-counter" @click="value++">Vue {{ value }}</button>
	<MunIsland v-if="visible" :load="load" :inputs="inputs" @event="onEvent" @error="onError"/>
	<output id="events">{{ events.join(',') }}</output>
	<div v-if="cardVisible" class="mkup-shell" style="width: 300px; --MI_THEME-popup: white; --MI_THEME-divider: gray;">
		<MunIsland class="mkup-native" :load="loadCard" :inputs="cardInputs" @event="onCardEvent"/>
		<a class="mkup-avatarLink" href="/profile" @click.prevent="navigation = 'profile'"><span class="mkup-avatar">avatar</span></a>
		<div class="mkup-title"><a class="mkup-name" href="/profile" @click.prevent="navigation = 'profile'">{{ cardName }}</a><div class="mkup-username">@alice</div></div>
		<div class="mkup-descriptionContent">Biography</div>
		<div class="mkup-status"><a class="mkup-statusItem" href="/profile/notes" @click.prevent="navigation = 'notes'"><div class="mkup-statusItemLabel">Notes</div><div>{{ count }}</div></a></div>
		<button class="mkup-follow" style="width: 28px; overflow: hidden;" @click="following = !following">{{ following ? 'Following' : 'Follow' }}</button>
	</div>
	<output id="card-events">{{ menuEvents }}:{{ navigation }}</output>
</main>
</template>
<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import MunIsland from '../../src/components/MunIsland.vue';
import '../../src/components/MkUserPopup.vue?vue&type=style&index=1&lang.scss';
import type { IslandDefinition, IslandLoader } from '../../src/hybrid/contracts.js';
const value = ref(1);
const visible = ref(false);
const events = ref<string[]>([]);
const inputs = computed(() => Object.freeze({ value: value.value }));
const normal = () => import('./counter.mjs').then(module => module.counter);
const load = shallowRef<IslandLoader<{ value: number }>>(normal);
const onEvent = (name: string, payload: unknown) => events.value.push(`${name}:${payload ?? ''}`);
const onError = (error: unknown) => events.value.push(`error:${String(error)}`);
const cardVisible = ref(false);
const cardName = ref('Alice');
const count = ref(1);
const following = ref(false);
const followsYou = ref(true);
const menuEvents = ref(0);
const navigation = ref('');
const loadCard = () => import('../../src/hybrid/user-popup-card.js').then(module => module.popupCard);
const cardInputs = computed(() => Object.freeze({ loaded: true, bannerUrl: null, followsYou: followsYou.value, followsYouText: 'Follows you', hasDescription: true, noDescriptionText: 'No biography', menuText: 'More' }));
const onCardEvent = (name: string, payload: unknown) => {
	if (name === 'menu' && (payload as Event).currentTarget instanceof HTMLButtonElement) menuEvents.value++;
};
let release: ((definition: IslandDefinition<{ value: number }>) => void) | undefined;
Object.assign(window, {
	fixture: {
		show: () => { load.value = normal; visible.value = true; },
		hide: () => { visible.value = false; },
		delay: () => { load.value = () => new Promise(resolve => { release = resolve; }); visible.value = true; },
		release: async () => { release?.(await normal()); },
		fail: () => { load.value = () => Promise.reject(new Error('load failed')); visible.value = true; },
		showCard: () => { cardVisible.value = true; },
		hideCard: () => { cardVisible.value = false; },
		updateCard: () => { cardName.value = 'Updated'; count.value = 42; followsYou.value = false; },
	},
});
</script>
