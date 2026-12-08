import { error } from '@sveltejs/kit';
import { goto } from '$app/navigation';
import type { RunSummary } from './run';
import { clearToken, token } from './session';

// The one shape every failure comes back in. See server/api/errors.go.
export type APIError = {
	code: string;
	message: string;
	fields?: Record<string, string>;
};

export class RequestFailed extends Error {
	constructor(
		readonly status: number,
		readonly error: APIError
	) {
		super(error.message);
	}
}

// notFound is a loader's catch: a 404 from the server shows the page's own Not
// found, and every other failure goes on as it was.
export function notFound(e: unknown): never {
	if (e instanceof RequestFailed && e.status === 404) error(404, 'Not found');
	throw e;
}

// A GET answer is kept for two minutes, so going back to a page shows it at
// once. Any other request can change what a GET returns, so it empties the
// cache, and a GET that was under way meanwhile keeps its answer to itself.
const kept = new Map<string, { at: number; text: string }>();
const keepFor = 2 * 60_000;
let writes = 0;

export async function request<T>(
	method: string,
	path: string,
	body?: unknown,
	signal?: AbortSignal
): Promise<T> {
	const headers: Record<string, string> = {};
	if (body !== undefined) headers['Content-Type'] = 'application/json';

	const bearer = token();
	if (bearer) headers['Authorization'] = `Bearer ${bearer}`;

	const key = `${bearer} ${path}`;
	const before = writes;
	if (method === 'GET') {
		const hit = kept.get(key);
		if (hit && Date.now() - hit.at < keepFor) return JSON.parse(hit.text);
	} else {
		forget();
	}

	const res = await fetch(path, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body),
		signal
	});

	if (!res.ok) {
		// A proxy or a crash can answer with something that is not our error
		// shape, so a failure to parse must not hide the status.
		let detail: APIError = { code: 'unknown', message: `Request failed (${res.status}).` };
		try {
			detail = (await res.json()).error ?? detail;
		} catch {
			/* keep the fallback */
		}
		// A token that expired or was signed out elsewhere. A wrong password at
		// sign-in answers with another code, so it stays on its own page. With no
		// token at all, the (app) layout already sends the visitor on.
		if (res.status === 401 && detail.code === 'unauthenticated' && bearer) {
			clearToken();
			await goto('/login');
		}
		throw new RequestFailed(res.status, detail);
	}

	if (method !== 'GET') forget();
	if (res.status === 204) return undefined as T;
	const text = await res.text();
	if (method === 'GET' && writes === before) kept.set(key, { at: Date.now(), text });
	return JSON.parse(text);
}

// forget drops every kept answer, so the next GET asks the server.
export function forget() {
	writes++;
	kept.clear();
}

// unreachable says a request never got an answer from Passion: no signal, or
// a proxy in front of it answering for a server it cannot reach.
export function unreachable(e: unknown): boolean {
	return !(e instanceof RequestFailed) || e.status >= 500;
}

// listRuns reads the runs for a page that only has to open without a signal:
// null says there was none. Send finished: false for the open ones alone.
export async function listRuns(opts: { finished?: false } = {}): Promise<RunSummary[] | null> {
	try {
		const q = opts.finished === false ? '?finished=false' : '';
		return (await request<{ runs: RunSummary[] }>('GET', `/api/v1/runs${q}`)).runs;
	} catch (e) {
		if (!unreachable(e)) throw e;
		return null;
	}
}

// describe turns a failed request into one line for a form, with one sentence
// per field that the server named.
export function describe(e: unknown, label: (field: string) => string): string {
	if (!(e instanceof RequestFailed)) return 'Could not reach the server. Try again.';
	const fields = e.error.fields;
	if (fields) {
		return Object.entries(fields)
			.map(([field, problem]) => `${label(field)} ${problem}.`)
			.join(' ');
	}
	return e.error.message;
}
