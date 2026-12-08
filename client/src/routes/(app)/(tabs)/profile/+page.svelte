<script lang="ts">
import { confirmSheet } from '$lib/confirm.svelte';
	import { notice } from '$lib/notice.svelte';
	import { untrack } from 'svelte';
	import Segmented from '$lib/Segmented.svelte';
	import Select from '$lib/Select.svelte';
	import { token } from '$lib/session';
	import { goto, invalidateAll } from '$app/navigation';
	import { describe, request } from '$lib/api';
	import { setSound, soundOn } from '$lib/audio';
	import Button from '$lib/Button.svelte';
	import { saveCentre, type Centre } from '$lib/centres';
	import Checkbox from '$lib/Checkbox.svelte';
	import Icon from '$lib/Icon.svelte';
	import { newId } from '$lib/id';
	import Section from '$lib/Section.svelte';
	import SessionIcon from '$lib/SessionIcon.svelte';
	import Sheet from '$lib/Sheet.svelte';
	import FormError from '$lib/FormError.svelte';
	import { forgetGrades } from '$lib/grades';
	import NavBar from '$lib/NavBar.svelte';
	import Page from '$lib/Page.svelte';
	import { hapticsOn, setHaptics, tickBox } from '$lib/haptics';
	import { clearDrafts, clearRunStorage, clearToken } from '$lib/session';
	import { openRun, unsentWrites } from '$lib/runState.svelte';
	import { plural } from '$lib/text';
	import { MediaQuery } from 'svelte/reactivity';

	let { data } = $props();

	const wide = new MediaQuery('min-width: 64rem');

	const scaleNames: Record<string, string> = { font: 'Font', v: 'V scale', french: 'French', yds: 'YDS' };
	let boulder = $state(untrack(() => data.account.boulder_grades));
	let route = $state(untrack(() => data.account.route_grades));
	let gradeError = $state('');

	async function setScale(kind: 'boulder' | 'route', system: string) {
		const before = { boulder, route };
		if (kind === 'boulder') boulder = system;
		else route = system;
		gradeError = '';
		try {
			await request('PUT', '/api/v1/accounts/me/grades', { boulder_grades: boulder, route_grades: route });
			forgetGrades();
		} catch (e) {
			({ boulder, route } = before);
			gradeError = describe(e, (f) => (f === 'boulder_grades' ? 'The boulder scale' : 'The route scale'));
		}
	}

	const zoneNames = Intl.supportedValuesOf('timeZone');
	let zone = $state(untrack(() => data.account.timezone));
	let savedZone = untrack(() => data.account.timezone);
	let zoneError = $state('');
	const zones = $derived(
		(zoneNames.includes(zone) ? zoneNames : [zone, ...zoneNames]).map((z) => ({ value: z, label: z.replaceAll('_', ' ') }))
	);

	$effect(() => {
		const next = zone;
		if (next === savedZone) return;
		zoneError = '';
		request('PUT', '/api/v1/accounts/me/timezone', { timezone: next }).then(
			() => {
				savedZone = next;
				forgetGrades();
				notice.text = 'Time zone saved';
			},
			(e) => {
				zone = savedZone;
				zoneError = describe(e, () => 'The time zone');
			}
		);
	});

	let exporting = $state(false);
	let exportError = $state('');

	async function exportData() {
		exporting = true;
		exportError = '';
		try {
			const res = await fetch('/api/v1/accounts/me/export', { headers: { Authorization: `Bearer ${token()}` } });
			if (!res.ok) throw new Error();
			const url = URL.createObjectURL(await res.blob());
			const a = document.createElement('a');
			a.href = url;
			a.download = `passion-export-${new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date())}.json`;
			a.click();
			URL.revokeObjectURL(url);
		} catch {
			exportError = 'Could not export. Try again.';
		} finally {
			exporting = false;
		}
	}

	// A centre is edited on a copy in a sheet; a new one gets its id here, so
	// a retried save makes one centre.
	let centre = $state<Centre | null>(null);
	let centreOpen = $state(false);
	let fresh = $state(false);
	let centreTitle = $state('');
	let doing = $state<'save' | 'delete' | null>(null);
	let centreError = $state('');

	function openCentre(c: Centre | null) {
		fresh = !c;
		centreTitle = c?.name ?? 'New centre';
		centre = c ? structuredClone($state.snapshot(c)) : { id: newId(), name: '', sessions: [] };
		centreError = '';
		centreOpen = true;
	}

	function pick(id: string, on: boolean) {
		if (!centre) return;
		centre.sessions = on ? [...centre.sessions, id] : centre.sessions.filter((s) => s !== id);
	}

	async function keepCentre() {
		if (!centre) return;
		doing = 'save';
		centreError = '';
		try {
			await saveCentre($state.snapshot(centre));
			centreOpen = false;
			notice.text = 'Centre saved';
			await invalidateAll();
		} catch (e) {
			centreError = describe(e, (f) => (f === 'name' ? 'The name' : 'A session'));
		} finally {
			doing = null;
		}
	}

	async function dropCentre() {
		if (!centre || !(await confirmSheet({ title: `Delete ${centre.name}?`, text: 'Your sessions stay.', ok: 'Delete', danger: true }))) return;
		doing = 'delete';
		try {
			await request('DELETE', `/api/v1/centres/${centre.id}`);
			centreOpen = false;
			await invalidateAll();
		} catch (e) {
			centreError = describe(e, (f) => f);
		} finally {
			doing = null;
		}
	}

	const count = (n: number) => (n === 0 ? 'No sessions yet' : plural(n, 'session'));

	type Theme = 'system' | 'light' | 'dark';
	const themes: { value: Theme; label: string }[] = [
		{ value: 'system', label: 'System' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	];

	let sound = $state(soundOn());
	let haptics = $state(hapticsOn());

	let theme = $state((localStorage.getItem('passion-theme') as Theme | null) ?? 'system');

	function setTheme(next: Theme) {
		theme = next;
		if (next === 'system') localStorage.removeItem('passion-theme');
		else localStorage.setItem('passion-theme', next);
		const dark = next === 'dark' || (next === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
		document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
	}

	async function signOut() {
		if (openRun.run && openRun.writes.length) await openRun.settle();
		const unsent = unsentWrites();
		if (unsent && !(await confirmSheet({ title: 'Log out?', text: `${unsent === 1 ? '1 change has' : `${unsent} changes have`} not reached the server and will be lost. This cannot be undone.`, ok: 'Log out', danger: true }))) return;
		try {
			await request('DELETE', '/api/v1/tokens/current');
		} catch {
			/* the token is dropped here either way */
		}
		clearToken();
		clearRunStorage();
		clearDrafts();
		await goto('/login');
	}
</script>

{#snippet toggle(name: string, on: boolean, set: (on: boolean) => void)}
	<label class="flex min-h-[58px] cursor-pointer items-center justify-between gap-3 py-2 text-[15px] font-bold shadow-[inset_0_1px_0_var(--line)]">
		{name}
		<input type="checkbox" class="peer sr-only" checked={on} onchange={(e) => set(e.currentTarget.checked)} use:tickBox />
		<span
			class="relative h-8 w-[52px] shrink-0 rounded-full bg-well transition-colors peer-checked:bg-tint peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink before:absolute before:top-1 before:left-1 before:size-6 before:rounded-full before:bg-surface before:shadow-card-sm before:transition-transform peer-checked:before:translate-x-5"
			aria-hidden="true"
		></span>
	</label>
{/snippet}

<svelte:head><title>Profile</title></svelte:head>

<!-- From lg Profile is a tab in the rail, so it needs no way back. -->
{#if !wide.current}
	<NavBar back={{ href: '/', label: 'Today' }} />
{/if}

<Page class="flex flex-col gap-3.5 pt-2 lg:pt-3">
	<header class="px-1">
		<h1 class="page-title break-words">{data.account.display_name || data.account.email}</h1>
		{#if data.account.display_name}
			<p class="mt-1 truncate text-[15px] font-semibold text-ink-2">{data.account.email}</p>
		{/if}
	</header>

	<div class="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:items-start">
		<div class="flex flex-col gap-3.5">
			<Section title="Grades">
				<div class="flex flex-col gap-3.5 rounded-3xl bg-surface p-[18px] shadow-card">
					{#each [{ kind: 'boulder', label: 'Boulders', on: boulder }, { kind: 'route', label: 'Routes', on: route }] as const as g (g.kind)}
						<div class="flex flex-col gap-2">
							<span class="text-xs font-semibold text-ink-2">{g.label}</span>
							<Segmented
								label="{g.label} scale"
								items={data.grades.scales
									.filter((s) => s.boulder === (g.kind === 'boulder'))
									.map((s) => ({
										label: `${scaleNames[s.system] ?? s.system} · ${s.grades[Math.floor(s.grades.length / 2)]}`,
										on: g.on === s.system,
										onclick: () => setScale(g.kind, s.system)
									}))}
							/>
						</div>
					{/each}
					<FormError message={gradeError} />
				</div>
			</Section>

			<Section title="Time zone">
				<div class="flex flex-col gap-2 rounded-3xl bg-surface p-[18px] shadow-card">
					<Select bind:value={zone} options={zones} label="Time zone" />
					<p class="text-xs font-semibold text-ink-2">Sets which day a session counts on. Past sessions and planned days stay where they are.</p>
					<FormError message={zoneError} />
				</div>
			</Section>

			<Section title="Climbing centres">
				<ul class="rounded-3xl bg-surface px-[18px] shadow-card">
					{#each data.centres as c (c.id)}
						<li class="list-row">
							<button type="button" class="flex min-h-[58px] w-full items-center gap-3 py-2 text-left" onclick={() => openCentre(c)}>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-[15px] font-bold">{c.name}</span>
									<span class="mt-0.5 block text-xs font-semibold text-ink-2">{count(c.sessions.length)}</span>
								</span>
								<span class="shrink-0 text-ink-3"><Icon name="chevron-right" size="1rem" /></span>
							</button>
						</li>
					{/each}
					<li class="list-row">
						<button type="button" class="flex min-h-[52px] w-full items-center gap-3 py-2 text-[15px] font-bold text-ink-2" onclick={() => openCentre(null)}>
							<span class="flex size-6 shrink-0 items-center justify-center text-ink-3"><Icon name="plus" size="1.125rem" /></span>
							Add a centre
						</button>
					</li>
				</ul>
				{#if !data.centres.length}
					<p class="px-1 text-xs font-semibold text-ink-2">Add the places you train, then mark the sessions each one suits.</p>
				{/if}
			</Section>
		</div>

		<div class="flex flex-col gap-3.5">
			<Section title="App">
				<div class="rounded-3xl bg-surface px-[18px] py-2 shadow-card">
					<div class="flex flex-col gap-2.5 py-3">
						<h3 class="text-[15px] font-bold">Theme</h3>
						<Segmented label="Theme" items={themes.map((t) => ({ label: t.label, on: theme === t.value, onclick: () => setTheme(t.value) }))} />
					</div>

					{@render toggle('Timer sounds', sound, (on) => setSound((sound = on)))}
					{@render toggle('Haptics', haptics, (on) => setHaptics((haptics = on)))}
				</div>
			</Section>

			<Section title="Your data">
				<div class="flex flex-col gap-2 rounded-3xl bg-surface p-[18px] shadow-card">
					<Button variant="secondary" disabled={exporting} onclick={exportData}>{exporting ? 'Exporting…' : 'Export my data'}</Button>
					<p class="text-xs font-semibold text-ink-2">Everything you have logged, as one file.</p>
					<FormError message={exportError} />
				</div>
			</Section>

			<Button variant="danger" onclick={signOut}>Log out</Button>
		</div>
	</div>
</Page>

<Sheet bind:open={centreOpen} title={centreTitle}>
	{#if centre}
		<form
			class="flex flex-col gap-3.5"
			onsubmit={(e) => {
				e.preventDefault();
				keepCentre();
			}}
		>
			<div class="rounded-3xl bg-surface p-[18px] shadow-card">
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2">
					Name
					<input class="input h-12 px-4" bind:value={centre.name} required maxlength="200" placeholder="The Arch" />
				</label>
			</div>
			<section class="flex flex-col gap-2">
				<h3 class="px-1 text-[15px] font-bold">Sessions you can do here</h3>
				<ul class="rounded-3xl bg-surface px-[18px] shadow-card">
					{#each data.templates as t (t.id)}
						<li class="list-row">
							<label class="flex min-h-[56px] cursor-pointer items-center gap-3 py-2">
								<SessionIcon icon={t.icon} name={t.name} size={32} />
								<span class="min-w-0 flex-1 truncate text-[15px] font-bold">{t.name}</span>
								<Checkbox checked={centre.sessions.includes(t.id)} label={t.name} onchange={(e) => pick(t.id, e.currentTarget.checked)} />
							</label>
						</li>
					{/each}
				</ul>
			</section>
			<FormError message={centreError} />
			<div class="grid grid-cols-2 items-center gap-2">
				<Button variant="secondary" onclick={() => (centreOpen = false)}>Cancel</Button>
				<Button type="submit" disabled={doing !== null}>{doing === 'save' ? 'Saving…' : 'Save'}</Button>
			</div>
			{#if !fresh}
				<button type="button" class="h-11 self-center text-[15px] font-bold text-bad disabled:opacity-50" disabled={doing !== null} onclick={dropCentre}>
					{doing === 'delete' ? 'Deleting…' : 'Delete centre'}
				</button>
			{/if}
		</form>
	{/if}
</Sheet>
