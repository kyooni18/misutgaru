<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- Thin Vue host: the banner itself is the native Mün view in ThemePreviewing.mun. -->
<template>
<MunIsland :load="load" :inputs="inputs" :services="services" style="display: block;" @error="report"/>
</template>

<script lang="ts" setup>
import type { ThemePreviewingInputs, ThemePreviewingServices } from '@/hybrid/theme-previewing.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { themeManager } from '@/theme.js';
import { useRouter } from '@/router.js';

const SETTINGS_PATH = '/settings/theme';
const router = useRouter();
const load = () => import('@/hybrid/theme-previewing.js').then(m => m.themePreviewing);
const report = (error: unknown) => console.error('Theme preview banner failed', error);

const inputs: ThemePreviewingInputs = Object.freeze({
	settingsPath: SETTINGS_PATH,
	text: Object.freeze({ title: i18n.ts.previewingTheme, restore: i18n.ts.previewingThemeRestore, settings: i18n.ts.settings }),
});
const services: ThemePreviewingServices = {
	restore() { themeManager.clearPreview(); },
	openSettings() { router.pushByPath(SETTINGS_PATH, null); },
};
</script>
