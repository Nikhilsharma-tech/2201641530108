export type LogLevels = 'debug' | 'info' | 'warn' | 'error';

async function send(level: LogLevels, msg: string, extra?: Record<string, unknown>) {
	try {
		await fetch('http://localhost:4002/logs', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ level, msg, extra })
		});
	} catch {
		// swallow logging errors to not break UX
	}
}

export const log = {
	debug: (msg: string, extra?: Record<string, unknown>) => { void send('debug', msg, extra); },
	info: (msg: string, extra?: Record<string, unknown>) => { void send('info', msg, extra); },
	warn: (msg: string, extra?: Record<string, unknown>) => { void send('warn', msg, extra); },
	error: (msg: string, extra?: Record<string, unknown>) => { void send('error', msg, extra); },
};
