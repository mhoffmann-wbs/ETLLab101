/// <reference lib="webworker" />
// Runs Python snippets with Pyodide in a Web Worker, so the page stays responsive.
// Pyodide (~10 MB plus packages) is fetched from the CDN on the first run only.

import { INSTALL_REQUESTS_SHIM, REQUESTS_SHIM, withoutRequestsImports } from './requestsShim.ts';

const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.7/full/';

export interface RunRequest {
	id: number;
	code: string;
	/** Where `requests` finds the snapshots (absolute URL ending in /) and which day it serves ('' = latest). */
	snapshots: { base: string; day: string };
}

export type WorkerMessage =
	| { id: number; type: 'status'; status: 'loading' | 'packages' | 'running' }
	| { id: number; type: 'result'; stdout: string; images: string[] }
	| { id: number; type: 'error'; message: string; stdout: string };

interface Pyodide {
	runPythonAsync(code: string): Promise<unknown>;
	loadPackagesFromImports(code: string): Promise<void>;
	setStdout(options: { batched: (text: string) => void }): void;
	setStderr(options: { batched: (text: string) => void }): void;
	globals: { get(name: string): unknown };
}

// requests reads snapshots with a synchronous XMLHttpRequest (allowed in workers).
const READ = `
from js import XMLHttpRequest
def _read_snapshot(url):
    xhr = XMLHttpRequest.new()
    xhr.open('GET', url, False)
    xhr.send(None)
    return xhr.status, xhr.responseText
`;

let pyodide: Promise<Pyodide> | null = null;

// Make matplotlib render off-screen and hand back every open figure as a PNG.
const SETUP = `
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
plt.show = lambda *args, **kwargs: None

def _statlab_figures():
    import base64, io, warnings
    images = []
    for num in plt.get_fignums():
        buffer = io.BytesIO()
        # Agg in Pyodide emits deprecation warnings for fractional sizes – not the reader's problem.
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            plt.figure(num).savefig(buffer, format="png", dpi=110, bbox_inches="tight")
        images.append(base64.b64encode(buffer.getvalue()).decode())
    plt.close("all")
    return images
`;

async function load(): Promise<Pyodide> {
	const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`);
	const py: Pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
	await py.loadPackagesFromImports('import matplotlib');
	await py.runPythonAsync(SETUP);
	await py.runPythonAsync(READ + INSTALL_REQUESTS_SHIM);
	const install = py.globals.get('_install_requests') as (source: string, read: unknown) => void;
	install(REQUESTS_SHIM, py.globals.get('_read_snapshot'));
	return py;
}

const post = (message: WorkerMessage) => self.postMessage(message);

self.onmessage = async (event: MessageEvent<RunRequest>) => {
	const { id, code, snapshots } = event.data;
	let stdout = '';
	try {
		if (!pyodide) {
			post({ id, type: 'status', status: 'loading' });
			pyodide = load();
		}
		const py = await pyodide.catch((error) => {
			pyodide = null; // allow a retry after a network failure
			throw error;
		});
		post({ id, type: 'status', status: 'packages' });
		await py.loadPackagesFromImports(withoutRequestsImports(code));
		await py.runPythonAsync(
			`import requests as _rq\n_rq._state.update(base=${JSON.stringify(snapshots.base)}, day=${JSON.stringify(snapshots.day)})`
		);
		py.setStdout({ batched: (text) => (stdout += text + '\n') });
		py.setStderr({ batched: (text) => (stdout += text + '\n') });
		post({ id, type: 'status', status: 'running' });
		await py.runPythonAsync(code);
		const images = (await py.runPythonAsync('_statlab_figures()')) as { toJs(): string[] };
		post({ id, type: 'result', stdout, images: images.toJs() });
	} catch (error) {
		post({
			id,
			type: 'error',
			message: error instanceof Error ? error.message : String(error),
			stdout
		});
	}
};
