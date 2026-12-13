<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { FeaturedPhotosInputs } from '@/hybrid/featured-photos.js';
import MunIsland from '@/components/MunIsland.vue';
import { instance } from '@/instance.js';
import { prefer } from '@/preferences.js';

const load = () => import('@/hybrid/featured-photos.js').then(m => m.featuredPhotos);
const report = (error: unknown) => console.error('Featured photos island failed', error);

const inputs = computed<FeaturedPhotosInputs>(() => Object.freeze({ url: instance.backgroundImageUrl ?? null, animation: prefer.s.animation }));
</script>
