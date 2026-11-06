<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="[$style.root, { _panel: !widgetProps.transparent }]" data-testid="mkw-calendar">
	<div :class="[$style.calendar, { [$style.isHoliday]: isHoliday }]">
		<p :class="$style.monthAndYear">
			<span :class="$style.year">{{ i18n.tsx.yearX({ year }) }}</span>
			<span :class="$style.month">{{ i18n.tsx.monthX({ month }) }}</span>
		</p>
		<p v-if="month === 1 && day === 1" :class="$style.day">🎉{{ i18n.tsx.dayX({ day }) }}<span style="display: inline-block; transform: scaleX(-1);">🎉</span></p>
		<p v-else :class="$style.day">{{ i18n.tsx.dayX({ day }) }}</p>
		<p :class="$style.weekDay">{{ weekDay }}</p>
	</div>
	<div :class="$style.info">
		<div :class="$style.infoSection">
			<p :class="$style.infoText">{{ i18n.ts.today }}<b :class="$style.percentage">{{ dayP.toFixed(1) }}%</b></p>
			<div :class="$style.meter">
				<div :class="$style.meterVal" :style="{ width: `${dayP}%` }"></div>
			</div>
		</div>
		<div :class="$style.infoSection">
			<p :class="$style.infoText">{{ i18n.ts.thisMonth }}<b :class="$style.percentage">{{ monthP.toFixed(1) }}%</b></p>
			<div :class="$style.meter">
				<div :class="$style.meterVal" :style="{ width: `${monthP}%` }"></div>
			</div>
		</div>
		<div :class="$style.infoSection">
			<p :class="$style.infoText">{{ i18n.ts.thisYear }}<b :class="$style.percentage">{{ yearP.toFixed(1) }}%</b></p>
			<div :class="$style.meter">
				<div :class="$style.meterVal" :style="{ width: `${yearP}%` }"></div>
			</div>
		</div>
	</div>
	<div :class="$style.monthCalendar">
		<div :class="$style.navigation">
			<button class="_button" :class="$style.monthButton" type="button" :aria-label="previousMonthLabel" :title="previousMonthLabel" data-testid="calendar-previous" @click="moveMonth(-1)">
				<i class="ti ti-chevron-left" aria-hidden="true"></i>
			</button>
			<span :class="$style.monthLabel" aria-live="polite" data-testid="calendar-month">{{ monthLabel }}</span>
			<button class="_button" :class="$style.monthButton" type="button" :aria-label="nextMonthLabel" :title="nextMonthLabel" data-testid="calendar-next" @click="moveMonth(1)">
				<i class="ti ti-chevron-right" aria-hidden="true"></i>
			</button>
		</div>
		<table :class="$style.monthTable" :aria-label="monthLabel">
			<thead>
				<tr>
					<th v-for="(weekday, index) in weekdays" :key="index" scope="col" :class="{ [$style.weekend]: index === 0 || index === 6 }">
						<abbr :title="weekday.long">{{ weekday.short }}</abbr>
					</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="(week, index) in monthWeeks" :key="index">
					<td v-for="(date, weekday) in week" :key="weekday" :class="{ [$style.weekend]: weekday === 0 || weekday === 6 }">
						<time v-if="date !== null" :datetime="dateString(date)" :class="{ [$style.today]: isCurrentMonth && date === day }" :aria-current="isCurrentMonth && date === day ? 'date' : undefined">{{ date }}</time>
					</td>
				</tr>
			</tbody>
		</table>
		<button class="_button" :class="$style.todayButton" type="button" :disabled="browsedMonth === null" @click="browsedMonth = null">{{ i18n.ts.today }}</button>
	</div>
</div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useLowresTime, TIME_UPDATE_INTERVAL } from '@@/js/use-lowres-time.js';
import { useWidgetPropsManager } from './widget.js';
import type { WidgetComponentEmits, WidgetComponentExpose, WidgetComponentProps } from './widget.js';
import type { FormWithDefault, GetFormResultType } from '@/utility/form.js';
import { dateTimeFormat } from '@/utility/intl-const.js';
import { i18n } from '@/i18n.js';

const name = 'calendar';

const widgetPropsDef = {
	transparent: {
		type: 'boolean',
		label: i18n.ts._widgetOptions.transparent,
		default: false,
	},
} satisfies FormWithDefault;

type WidgetProps = GetFormResultType<typeof widgetPropsDef>;

const props = defineProps<WidgetComponentProps<WidgetProps>>();
const emit = defineEmits<WidgetComponentEmits<WidgetProps>>();

const { widgetProps, configure } = useWidgetPropsManager(name,
	widgetPropsDef,
	props,
	emit,
);

const fNow = useLowresTime();
const year = ref(0);
const month = ref(0);
const day = ref(0);
const weekDay = ref('');
const yearP = ref(0);
const monthP = ref(0);
const dayP = ref(0);
const isHoliday = ref(false);

// A null selection follows the current month; browsing pins an absolute month
// so that an open historical calendar does not shift when today's month changes.
const browsedMonth = ref<Date | null>(null);
const viewedMonth = computed(() => browsedMonth.value ?? new Date(year.value, month.value - 1, 1));
const isCurrentMonth = computed(() => viewedMonth.value.getFullYear() === year.value && viewedMonth.value.getMonth() === month.value - 1);
const calendarLocale = dateTimeFormat.resolvedOptions().locale;
const monthFormatter = new Intl.DateTimeFormat(calendarLocale, { calendar: 'gregory', year: 'numeric', month: 'long' });
const monthLabel = computed(() => monthFormatter.format(viewedMonth.value));
const previousMonthLabel = computed(() => monthFormatter.format(adjacentMonth(-1)));
const nextMonthLabel = computed(() => monthFormatter.format(adjacentMonth(1)));
const shortWeekdayFormatter = new Intl.DateTimeFormat(calendarLocale, { weekday: 'short' });
const longWeekdayFormatter = new Intl.DateTimeFormat(calendarLocale, { weekday: 'long' });
const weekdays = Array.from({ length: 7 }, (_, index) => {
	// January 7, 2024 was a Sunday. Use local dates rather than UTC strings.
	const date = new Date(2024, 0, 7 + index);
	return { short: shortWeekdayFormatter.format(date), long: longWeekdayFormatter.format(date) };
});
const monthWeeks = computed(() => {
	const firstWeekday = viewedMonth.value.getDay();
	const daysInMonth = new Date(viewedMonth.value.getFullYear(), viewedMonth.value.getMonth() + 1, 0).getDate();
	return Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) }, (_week, week) =>
		Array.from({ length: 7 }, (_, weekday) => {
			const date = week * 7 + weekday - firstWeekday + 1;
			return date >= 1 && date <= daysInMonth ? date : null;
		}),
	);
});

function adjacentMonth(offset: number): Date {
	return new Date(viewedMonth.value.getFullYear(), viewedMonth.value.getMonth() + offset, 1);
}

function moveMonth(offset: number) {
	const date = adjacentMonth(offset);
	browsedMonth.value = date.getFullYear() === year.value && date.getMonth() === month.value - 1 ? null : date;
}

function dateString(date: number): string {
	return `${viewedMonth.value.getFullYear().toString().padStart(4, '0')}-${(viewedMonth.value.getMonth() + 1).toString().padStart(2, '0')}-${date.toString().padStart(2, '0')}`;
}

function update(time: number) {
	const now = new Date(time);
	const nd = now.getDate();
	const nm = now.getMonth();
	const ny = now.getFullYear();

	year.value = ny;
	month.value = nm + 1;
	day.value = nd;
	weekDay.value = [
		i18n.ts._weekday.sunday,
		i18n.ts._weekday.monday,
		i18n.ts._weekday.tuesday,
		i18n.ts._weekday.wednesday,
		i18n.ts._weekday.thursday,
		i18n.ts._weekday.friday,
		i18n.ts._weekday.saturday,
	][now.getDay()];

	const dayNumer = now.getTime() - new Date(ny, nm, nd).getTime();
	const dayDenom = new Date(ny, nm, nd + 1).getTime() - new Date(ny, nm, nd).getTime();
	const monthNumer = now.getTime() - new Date(ny, nm, 1).getTime();
	const monthDenom = new Date(ny, nm + 1, 1).getTime() - new Date(ny, nm, 1).getTime();
	const yearNumer = now.getTime() - new Date(ny, 0, 1).getTime();
	const yearDenom = new Date(ny + 1, 0, 1).getTime() - new Date(ny, 0, 1).getTime();

	dayP.value = dayNumer / dayDenom * 100;
	monthP.value = monthNumer / monthDenom * 100;
	yearP.value = yearNumer / yearDenom * 100;

	isHoliday.value = now.getDay() === 0 || now.getDay() === 6;
}

watch(fNow, (to, _from, onCleanup) => {
	update(to);

	// Refresh precisely at local midnight, including DST changes and delayed tabs.
	const nextDay = new Date(to);
	nextDay.setHours(24, 0, 0, 0);
	const delay = nextDay.getTime() - to;
	if (delay <= TIME_UPDATE_INTERVAL) {
		const timer = window.setTimeout(() => update(Date.now()), delay);
		onCleanup(() => window.clearTimeout(timer));
	}
}, { immediate: true });

defineExpose<WidgetComponentExpose>({
	name,
	configure,
	id: props.widget ? props.widget.id : null,
});
</script>

<style lang="scss" module>
.root {
	padding: 16px 0;

	&::after {
		content: "";
		display: block;
		clear: both;
	}
}

.calendar {
	float: left;
	width: 60%;
	text-align: center;

	&.isHoliday {
		> .day {
			color: #ef95a0;
		}
	}
}

.monthAndYear,
.weekDay {
	margin: 0;
	line-height: 18px;
	font-size: 0.9em;
}

.year,
.month {
	margin: 0 4px;
}

.day {
	margin: 10px 0;
	line-height: 32px;
	font-size: 1.75em;
}

.info {
	display: block;
	float: left;
	width: 40%;
	padding: 0 16px 0 0;
	box-sizing: border-box;
}

.infoSection {
	margin-bottom: 8px;

	&:last-child {
		margin-bottom: 4px;
	}

	&:nth-child(1) {
		> .meter > .meterVal {
			background: #f7796c;
		}
	}

	&:nth-child(2) {
		> .meter > .meterVal {
			background: #a1de41;
		}
	}

	&:nth-child(3) {
		> .meter > .meterVal {
			background: #41ddde;
		}
	}
}

.infoText {
	display: flex;
	margin: 0 0 2px 0;
	font-size: 0.75em;
	line-height: 18px;
	opacity: 0.8;
}

.percentage {
	margin-left: auto;
}

.meter {
	width: 100%;
	overflow: hidden;
	background: light-dark(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.3));
	border-radius: 8px;
}

.meterVal {
	height: 4px;
	transition: width .3s cubic-bezier(0.23, 1, 0.32, 1);
}

.monthCalendar {
	clear: both;
	padding: 12px 16px 0;
}

.navigation {
	display: flex;
	align-items: center;
	gap: 4px;
}

.monthLabel {
	flex: 1;
	min-width: 0;
	text-align: center;
	font-weight: bold;
}

.monthButton {
	display: grid;
	place-items: center;
	flex-shrink: 0;
	width: 32px;
	height: 32px;
	border-radius: 6px;

	&:hover {
		background: var(--MI_THEME-buttonHoverBg);
	}
}

.monthTable {
	width: 100%;
	table-layout: fixed;
	border-spacing: 0 4px;
	text-align: center;
	font-size: 0.85em;

	th {
		padding: 4px 0;
		font-weight: normal;
		font-size: 0.85em;

		abbr {
			text-decoration: none;
		}
	}

	td {
		padding: 0;
	}

	time {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
	}
}

.weekend {
	color: var(--MI_THEME-love);
}

.today {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	font-weight: bold;
}

.todayButton {
	display: block;
	margin: 4px auto 0;
	padding: 4px 12px;
	border-radius: 6px;
	font-size: 0.85em;
	color: var(--MI_THEME-accent);

	&:hover:not(:disabled) {
		background: var(--MI_THEME-buttonHoverBg);
	}

	&:disabled {
		opacity: 0.5;
	}
}
</style>
