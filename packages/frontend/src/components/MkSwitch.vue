<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="[$style.root, { [$style.disabled]: disabled }]">
	<MunIsland as="span" :class="$style.toggle" :load="load" :inputs="inputs" @event="toggle" @error="report"/>
	<span v-if="!noBody" :class="$style.body">
		<!-- TODO: 無名slotの方は廃止 -->
		<span :class="$style.label">
			<label :for="id">
				<slot name="label"></slot><slot></slot>
			</label>
			<MunIsland v-if="helpText" v-tooltip:dialog="helpText" as="span" :load="loadHelp" :inputs="help" @error="report"/>
		</span>
		<p :id="captionId" :class="$style.caption"><slot name="caption"></slot></p>
	</span>
</div>
</template>

<script lang="ts" setup>
import { computed, unref } from 'vue';
import type { Ref } from 'vue';
import MunIsland from '@/components/MunIsland.vue';
import type { SwitchInputs } from '@/hybrid/switch.js';
import { i18n } from '@/i18n.js';
import { genId } from '@/utility/id.js';
import { haptic } from '@/utility/haptic.js';

const props = defineProps<{
	modelValue: boolean | Ref<boolean>;
	disabled?: boolean;
	helpText?: string;
	noBody?: boolean;
	ariaLabel?: string;
}>();

const emit = defineEmits<{
	(ev: 'update:modelValue', v: boolean): void;
	(ev: 'change', v: boolean): void;
}>();

const id = genId();
const help = Object.freeze({ label: i18n.ts.help });
const loadHelp = () => import('@/hybrid/switch.js').then(m => m.switchHelp);
const captionId = id + '-caption';
const inputs = computed<SwitchInputs>(() => Object.freeze({
	id,
	checked: unref(props.modelValue),
	disabled: !!props.disabled,
	description: props.noBody ? undefined : captionId,
	label: props.ariaLabel,
	state: unref(props.modelValue) ? i18n.ts.itsOn : i18n.ts.itsOff,
}));
const load = () => import('@/hybrid/switch.js').then(m => m.settingSwitch);
const report = (error: unknown) => console.error('Switch island failed', error);

const toggle = () => {
	if (props.disabled) return;
	const next = !inputs.value.checked;
	emit('update:modelValue', next);
	emit('change', next);

	haptic();
};
</script>

<style lang="scss" module>
.root {
	position: relative;
	display: flex;
	transition: opacity var(--MI-durFast) var(--MI-easeOut);
	user-select: none;

	&.disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}
}

.toggle {
	flex: none;
	width: 44px;
	min-height: 44px;
}

.body {
	margin-inline-start: 8px;
	padding-block-start: 11px;
	min-width: 0;
	overflow-wrap: anywhere;

	display: block;
	transition: inherit;
	color: var(--MI_THEME-fg);

	@media (any-pointer: coarse) {
		padding-block-start: 11px;
	}
}

.label {
	display: block;
	line-height: 1.45;
	transition: inherit;

	label { cursor: pointer; }
}

.caption {
	margin: 8px 0 0 0;
	color: var(--MI_THEME-fg);
	font-size: var(--meta);

	&:empty {
		display: none;
	}
}
</style>
