<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkResult type="error" retry @retry="emit('retry')"/>
</template>

<script lang="ts" setup>
import MkResult from './MkResult.vue';

const emit = defineEmits<{ retry: [] }>();
</script>
