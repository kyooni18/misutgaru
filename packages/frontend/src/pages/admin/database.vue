<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader role="workspace" :actions="headerActions" :tabs="headerTabs">
	<MkSuspense v-slot="{ result }" :p="databasePromiseFactory">
		<MunIsland :load="load" :inputs="result" @error="report"/>
	</MkSuspense>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { DatabaseStatsInputs } from '@/hybrid/database-stats.js';
import MunIsland from '@/components/MunIsland.vue';
import { misskeyApi } from '@/utility/misskey-api.js';
import bytes from '@/filters/bytes.js';
import number from '@/filters/number.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';

const load = () => import('@/hybrid/database-stats.js').then(m => m.databaseStats);
const report = (error: unknown) => console.error('DatabaseStats island failed', error);

async function databasePromiseFactory(): Promise<DatabaseStatsInputs> {
	const stats = await misskeyApi('admin/get-table-stats');
	const tables = Object.entries(stats).sort((a, b) => b[1].size - a[1].size);
	const largest = tables[0]?.[1].size ?? 0;
	const rows = tables.map(([name, table]) => Object.freeze({
		name,
		size: bytes(table.size),
		count: number(table.count),
		relativeSize: largest > 0 ? table.size / largest : 0,
	}));
	return Object.freeze({ rows: Object.freeze(rows) });
}

const headerActions = computed(() => []);

const headerTabs = computed(() => []);

definePage(() => ({
	title: i18n.ts.database,
	icon: 'ti ti-database',
}));
</script>
