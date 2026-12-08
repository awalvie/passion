import { request } from './api';
import { fieldLabel, kindOf, summary, type Count, type Exercise } from './exercise';

// The shapes of server/api/session_template.go's responses.
export type SessionTemplate = {
	id: string;
	shipped: boolean;
	private: boolean;
	name: string;
	notes: string | null;
	source: string | null;
	color: string | null;
	icon: string | null;
	needs: string | null;
	tags: string[];
	sections: Section[];
	retired_at: string | null;
};

export type Section = { name: string; notes: string | null; items: Item[] };

export type Item = { step: Step; choice?: never } | { choice: Choice; step?: never };

// A step is a library exercise's id and the session's own copy of its fields.
export type Step = { exercise: string } & Omit<Exercise, 'id' | 'shipped' | 'private' | 'retired_at'>;

// rowCounts are the numbers the builder shows in a step's row on a laptop.
export const rowCounts: Count[] = ['sets', 'reps', 'set_rest_seconds'];

export type Choice = { name: string; notes: string | null; pick: number; options: Step[] };

// stepMeta is the one muted line under a step's name, as V1's preview wrote it.
export function stepMeta(s: Step): string {
	const kind = kindOf(s.kind).label;
	if (s.kind === 'open') return `${kind} · ${summary(s) || 'Open-ended'}`;
	return [kind, summary(s), repTime(s)].filter(Boolean).join(' · ');
}

function repTime(s: Step): string {
	if (s.ladder?.length) return `${s.ladder.join('/')}s`;
	return s.rep_seconds ? `${s.rep_seconds}s rep` : '';
}

export type NextLine = { name: string; detail?: string; step?: Step };

// stopLine names where the step page goes next, beside its NEXT label.
export function stopLine(stop: { step?: Step; choice?: { name: string } } | undefined): NextLine {
	if (!stop) return { name: 'End of session' };
	if (stop.choice) return { name: `Pick ${stop.choice.name}` };
	const s = stop.step!;
	return { name: s.name, detail: [summary(s), repTime(s)].filter(Boolean).join(' · '), step: s };
}

// pick is the fewest options to do, so 0 makes the whole choice optional. A
// choice with one option to do has nothing to say.
export function choiceMeta(c: Choice): string {
	const n = c.options.length;
	if (c.pick === 0) return `Optional · any of ${n}`;
	if (c.pick === 1 && n === 1) return '';
	if (c.pick === n) return `Do all ${n}`;
	return `Pick at least ${c.pick} of ${n}`;
}

// toStep copies a library exercise into a new step.
export function toStep(e: Exercise): Step {
	const { id, shipped, private: _, retired_at, ...fields } = e;
	return { exercise: id, ...fields, tags: [...e.tags], media: e.media.map((m) => ({ ...m })) };
}

// The server takes whole numbers, and the builder does not stop a typed 2.5.
export const whole = (n: number | null) => (n == null ? null : Math.round(n));

export function moveEntry<T>(list: T[], i: number, by: number) {
	[list[i], list[i + by]] = [list[i + by], list[i]];
}

// A TemplateDraft is a template as the editor holds it: text boxes hold
// strings, and the sections are the editor's own copy.
export type TemplateDraft = {
	name: string;
	notes: string;
	source: string;
	color: string;
	icon: string;
	needs: string;
	tags: string;
	sections: Section[];
};

export function toTemplateDraft(t?: SessionTemplate): TemplateDraft {
	return {
		name: t?.name ?? '',
		notes: t?.notes ?? '',
		source: t?.source ?? '',
		color: t?.color ?? '',
		icon: t?.icon ?? '',
		needs: t?.needs ?? '',
		tags: t?.tags.join(', ') ?? '',
		sections: structuredClone(t?.sections ?? [])
	};
}

// The server trims the text and treats an empty box as not set.
export function toTemplateBody(d: TemplateDraft) {
	return { ...d, color: d.color || null, icon: d.icon || null, tags: d.tags.split(',') };
}

const templateLabels: Record<string, string> = {
	color: 'Color',
	icon: 'Icon',
	needs: 'Needs',
	pick: 'Pick',
	options: 'Options',
	exercise: 'Exercise'
};

// templateFieldLabel names a path the server found a problem with, such as
// sections[1].items[2].step.sets, as "Section 2, item 3: Sets".
export function templateFieldLabel(path: string): string {
	const where: string[] = [];
	let rest = path;
	for (const [pattern, word] of [
		[/^sections\[(\d+)\]\.?/, 'Section'],
		[/^items\[(\d+)\]\.?(step\.|choice\.)?/, 'item'],
		[/^options\[(\d+)\]\.?/, 'option']
	] as const) {
		const m = pattern.exec(rest);
		if (!m) continue;
		where.push(`${word} ${Number(m[1]) + 1}`);
		rest = rest.slice(m[0].length);
	}
	const field = rest && (templateLabels[rest] ?? fieldLabel(rest));
	if (!where.length) return field;
	return field ? `${where.join(', ')}: ${field}` : where.join(', ');
}

// loadTemplates is the template list, which leaves out retired templates.
export async function loadTemplates(): Promise<SessionTemplate[]> {
	const list = (await request<{ session_templates: SessionTemplate[] }>('GET', '/api/v1/session-templates')).session_templates;
	rememberTemplates(list);
	return list;
}

// The phone keeps the templates it has read, so a session can start with no
// signal. A newer read replaces a template; one the list no longer holds stays.
export const templatesKey = 'passion-templates';

export function rememberedTemplates(): SessionTemplate[] {
	try {
		return JSON.parse(localStorage.getItem(templatesKey) ?? '[]');
	} catch {
		return [];
	}
}

export function rememberTemplates(list: SessionTemplate[]) {
	try {
		const kept = new Map(rememberedTemplates().map((t) => [t.id, t]));
		for (const t of list) kept.set(t.id, t);
		localStorage.setItem(templatesKey, JSON.stringify([...kept.values()]));
	} catch {
		// A full storage only costs the offline start.
	}
}

// templateOn is a template from the phone's copy, or from the server when
// there is none.
export async function templateOn(id: string): Promise<SessionTemplate> {
	const held = rememberedTemplates().find((t) => t.id === id);
	if (held) return held;
	const t = await request<SessionTemplate>('GET', `/api/v1/session-templates/${id}`);
	rememberTemplates([t]);
	return t;
}
