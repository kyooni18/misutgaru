<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland v-if="$i" :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { AnnouncementsInputs, AnnouncementsServices } from '@/hybrid/announcements.js';
import MunIsland from '@/components/MunIsland.vue';
import { $i } from '@/i.js';
import { useRouter } from '@/router.js';

const router = useRouter();

const load = () => import('@/hybrid/announcements.js').then(m => m.announcements);
const report = (error: unknown) => console.error('Announcements island failed', error);

const inputs = computed<AnnouncementsInputs>(() => Object.freeze({
	items: Object.freeze(($i?.unreadAnnouncements ?? [])
		.filter(x => x.display === 'banner')
		.map(x => Object.freeze({ id: x.id, icon: x.icon, title: x.title, text: x.text }))),
}));

const services: AnnouncementsServices = Object.freeze({
	navigate(path: string) {
		router.pushByPath(path, null);
	},
});
</script>
