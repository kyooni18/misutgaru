<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts">
const notificationConfigTypes = [
	'all',
	'following',
	'follower',
	'mutualFollow',
	'followingOrFollower',
	'list',
	'never'
] as const;

export type NotificationConfig = {
	type: Exclude<typeof notificationConfigTypes[number], 'list'>;
} | {
	type: 'list';
	userListId: string;
};
</script>

<script lang="ts" setup>
import { computed } from 'vue';
import type * as Misskey from 'misskey-js';
import type { NotificationConfigInputs, NotificationConfigServices } from '@/hybrid/notification-config.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	value: NotificationConfig;
	userLists: Misskey.entities.UserList[];
	configurableTypes?: NotificationConfig['type'][]; // If not specified, all types are configurable
}>();

const emit = defineEmits<{
	(ev: 'update', result: NotificationConfig): void;
}>();

const notificationConfigTypesI18nMap: Record<typeof notificationConfigTypes[number], string> = {
	all: i18n.ts.all,
	following: i18n.ts.following,
	follower: i18n.ts.followers,
	mutualFollow: i18n.ts.mutualFollow,
	followingOrFollower: i18n.ts.followingOrFollower,
	list: i18n.ts.userList,
	never: i18n.ts.none,
};

const load = () => import('@/hybrid/notification-config.js').then(m => m.notificationConfig);
const report = (error: unknown) => console.error('Notification config island failed', error);

const inputs = computed<NotificationConfigInputs>(() => Object.freeze({
	initialType: props.value.type,
	initialList: props.value.type === 'list' ? props.value.userListId : '',
	types: Object.freeze((props.configurableTypes ?? notificationConfigTypes).map(value => Object.freeze({
		value, label: notificationConfigTypesI18nMap[value],
	}))),
	lists: Object.freeze(props.userLists.map(list => Object.freeze({ value: list.id, label: list.name }))),
	audience: i18n.ts.notificationRecieveConfig,
	userList: i18n.ts.userList,
	save: i18n.ts.save,
}));

const services: NotificationConfigServices = {
	save: value => emit('update', value),
};
</script>
