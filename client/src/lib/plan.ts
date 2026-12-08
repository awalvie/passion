import { request } from './api';
import { addDays } from './dates';

// The shape of server/api/scheduled_session.go's list response.
export type ScheduledDay = {
	id: string;
	cycle: string | null;
	repeat: string | null;
	template: string;
	local_date: string;
	template_name: string;
	template_icon: string | null;
	run: string | null;
	// paused: inside a time off that pauses.
	status: 'done' | 'started' | 'paused' | 'missed' | 'planned';
};

// What a row says of its session; a planned one says nothing.
export const statusWords: Record<ScheduledDay['status'], string> = {
	done: 'Done',
	started: 'Started',
	paused: 'Paused',
	missed: 'Missed',
	planned: ''
};

// A goal, with where the person starts, where they end and how they get there.
export type Goal = { text: string; done: boolean; before: string; after: string; how: string };

// The shape of server/api/cycle.go's cycleResponse.
export type Cycle = {
	id: string;
	name: string;
	starts: string;
	ends: string;
	block_days: number;
	block_from: string;
	days: { day: number; template: string }[];
	goals: Goal[];
	notes: string | null;
};

// The shape of server/api/time_off.go's timeOffResponse.
export type TimeOff = {
	id: string;
	kind: 'trip' | 'injury' | 'illness' | 'other';
	name: string;
	starts: string;
	// Null while the end is not known yet.
	ends: string | null;
	pauses: boolean;
};

// offOn answers the time off on date, one that pauses first, as the server
// pauses a day when any of them does.
export function offOn(timeOff: TimeOff[], date: string): TimeOff | undefined {
	const on = timeOff.filter((o) => date >= o.starts && (!o.ends || date <= o.ends));
	return on.find((o) => o.pauses) ?? on[0];
}

// lastEnd is the latest end server/db/cycle.go's maxCycleDays allows. A date
// field is empty while it is being typed in.
export function lastEnd(starts: string): string | undefined {
	return starts ? addDays(starts, 365) : undefined;
}

// saveCycle sends the whole cycle, as the server replaces every field, without
// the days a shortened block no longer reaches. It answers the cycle saved and
// how many days already held their session.
export async function saveCycle(c: Cycle): Promise<{ cycle: Cycle; leftOut: number }> {
	const { id, block_from, ...body } = c;
	body.days = body.days.filter((d) => d.day <= body.block_days);
	const saved = await request<Cycle & { left_out: unknown[] }>('PUT', `/api/v1/cycles/${id}`, body);
	const { left_out, ...cycle } = saved;
	return { cycle, leftOut: left_out.length };
}

// plannedDays lists what a new cycle plans, the way server/db/cycle.go's
// slots does: the block repeats from starts to ends, and a past day is left
// empty.
export function plannedDays(
	c: Pick<Cycle, 'starts' | 'ends' | 'block_days' | 'days'>,
	today: string
): { date: string; template: string }[] {
	const out: { date: string; template: string }[] = [];
	// A date field is empty while it is being typed in.
	if (!c.starts || !c.ends || !(c.block_days >= 1)) return out;
	for (const d of c.days) {
		if (d.day > c.block_days) continue;
		for (let date = addDays(c.starts, d.day - 1); date <= c.ends; date = addDays(date, c.block_days)) {
			if (date >= today) out.push({ date, template: d.template });
		}
	}
	return out.sort((a, b) => a.date.localeCompare(b.date) || a.template.localeCompare(b.template));
}

// The shape of server/api/auth.go's accountResponse.
export type Account = {
	id: string;
	email: string;
	display_name: string;
	timezone: string;
	boulder_grades: string;
	route_grades: string;
};

// localToday is today's date, written YYYY-MM-DD, in the account's time zone,
// which is the day the server counts a run on.
export function localToday(timezone: string, now = new Date()): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now);
}

export async function loadToday(): Promise<string> {
	const account = await request<Account>('GET', '/api/v1/accounts/me');
	try {
		localStorage.setItem('passion-zone', account.timezone);
	} catch {
		// Only the offline start needs it.
	}
	return localToday(account.timezone);
}
