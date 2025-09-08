/* eslint-disable import/first */
/* eslint-disable @typescript-eslint/no-var-requires */
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
// QR code optional: fallback to dynamic import to avoid install failure
let QRCode: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  QRCode = require('qrcode.react').QRCodeCanvas;
} catch {}
import LinkIcon from '@mui/icons-material/Link';
import TagIcon from '@mui/icons-material/Tag';
import TimerIcon from '@mui/icons-material/Timer';
import { Alert, Box, Button, Card, CardContent, Divider, Grid, IconButton, InputAdornment, Paper, Snackbar, TextField, Typography } from '@mui/material';
import React, { useEffect, useState } from 'react';
import { log } from '../logger.ts';

interface InputRow { url: string; validity?: string; shortcode?: string; result?: { shortLink: string; expiry: string } | { error: string }; }

const MAX_ROWS = 5;

function isValidUrl(value: string) {
	try { new URL(value); return true; } catch { return false; }
}

export default function ShortenerPage() {
	const [rows, setRows] = useState<InputRow[]>([{ url: '' }]);
	const [submitting, setSubmitting] = useState(false);
	const [snack, setSnack] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [sessionLinks, setSessionLinks] = useState<{ shortLink: string; expiry: string }[]>([]);

	useEffect(() => {
		const saved = localStorage.getItem('sessionLinks');
		if (saved) setSessionLinks(JSON.parse(saved));
	}, []);

	// Persist and restore rows so navigation between pages or refresh doesn't lose state
	useEffect(() => {
		try {
			const savedRows = localStorage.getItem('shortenRows');
			if (savedRows) {
				const parsed = JSON.parse(savedRows);
				if (Array.isArray(parsed) && parsed.length) setRows(parsed);
			}
		} catch {}
	}, []);

	useEffect(() => {
		try {
			localStorage.setItem('shortenRows', JSON.stringify(rows));
		} catch {}
	}, [rows]);

	useEffect(() => {
		localStorage.setItem('sessionLinks', JSON.stringify(sessionLinks));
	}, [sessionLinks]);

	const addRow = () => {
		if (rows.length >= MAX_ROWS) return;
		setRows([...rows, { url: '' }]);
	};

	const updateRow = (idx: number, patch: Partial<InputRow>) => {
		const next = rows.slice();
		next[idx] = { ...next[idx], ...patch };
		setRows(next);
	};

	const submit = async () => {
		setSubmitting(true);
		setError(null);
		try {
			const next = [...rows];
			const newLinks: { shortLink: string; expiry: string }[] = [];
			for (let i = 0; i < rows.length; i++) {
				const r = rows[i];
				if (!r.url || !isValidUrl(r.url)) { next[i].result = { error: 'Invalid URL' }; continue; }
				const validity = r.validity ? parseInt(r.validity, 10) : undefined;
				if (r.validity && (isNaN(validity!) || validity! < 1)) { next[i].result = { error: 'Validity must be integer minutes' }; continue; }
				const resp = await fetch('http://localhost:4002/shorturls', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) },
					body: JSON.stringify({ url: r.url, validity, shortcode: r.shortcode || undefined }),
				});
				const data = await resp.json();
				if (!resp.ok) { next[i].result = { error: data.error || 'Error' }; }
				else { next[i].result = { shortLink: data.shortLink, expiry: data.expiry }; newLinks.push({ shortLink: data.shortLink, expiry: data.expiry }); }
			}
			setRows(next);
			if (newLinks.length) setSessionLinks(prev => [...newLinks, ...prev]);
			log.info('shorten_results', { count: next.length });
		} catch (e: any) {
			setError(e?.message || 'Unexpected error');
			log.error('submit_failed', { error: String(e) });
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Box component="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
			<Typography variant="h5" gutterBottom>Shorten URLs</Typography>
			{error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
			<Grid container spacing={2}>
				{rows.map((r, idx) => (
					<Grid item xs={12} key={idx}>
						<Card variant="outlined">
							<CardContent>
								<Grid container spacing={2}>
									<Grid item xs={12} md={6}>
										<TextField label="Original URL" fullWidth value={r.url} onChange={e => updateRow(idx, { url: e.target.value })} placeholder="https://example.com/..." InputProps={{ startAdornment: <InputAdornment position="start"><LinkIcon /></InputAdornment> }} helperText={!r.url ? 'Required' : (!isValidUrl(r.url) ? 'Enter a valid URL' : ' ')} error={!!r.url && !isValidUrl(r.url)} />
									</Grid>
									<Grid item xs={6} md={3}>
										<TextField label="Validity (minutes)" fullWidth value={r.validity || ''} onChange={e => updateRow(idx, { validity: e.target.value })} placeholder="30" InputProps={{ startAdornment: <InputAdornment position="start"><TimerIcon /></InputAdornment> }} />
									</Grid>
									<Grid item xs={6} md={3}>
										<TextField label="Preferred shortcode" fullWidth value={r.shortcode || ''} onChange={e => updateRow(idx, { shortcode: e.target.value })} placeholder="abc123" InputProps={{ startAdornment: <InputAdornment position="start"><TagIcon /></InputAdornment> }} helperText="Optional; a-z, A-Z, 0-9, -, _" />
									</Grid>
								</Grid>
								{r.result && 'shortLink' in r.result && (
									<Box sx={{ mt: 1 }}>
										<Typography variant="body2">Short link: <a href={(r.result as any).shortLink} target="_blank" rel="noreferrer">{(r.result as any).shortLink}</a>
											<IconButton size="small" sx={{ ml: 1 }} onClick={() => { navigator.clipboard.writeText((r.result as any).shortLink); setSnack('Short link copied'); }} aria-label="Copy short link"><ContentCopyIcon fontSize="inherit" /></IconButton>
										</Typography>
										<Typography variant="body2">Expiry: {(r.result as any).expiry}</Typography>
                                {QRCode && (
                                  <Box sx={{ mt: 1 }}>
                                    <QRCode value={(r.result as any).shortLink} size={96} includeMargin />
                                  </Box>
                                )}
									</Box>
								)}
								{r.result && 'error' in r.result && (
									<Alert severity="warning" sx={{ mt: 1 }}>{(r.result as any).error}</Alert>
								)}
							</CardContent>
						</Card>
					</Grid>
				))}
			</Grid>
			<Box sx={{ mt: 2, display: 'flex', gap: 2, alignItems: 'center' }}>
				<Button variant="outlined" disabled={rows.length >= MAX_ROWS} onClick={addRow}>
					Add URL ({rows.length}/{MAX_ROWS})
				</Button>
				<Button type="submit" variant="contained" disabled={submitting}>Shorten</Button>
			</Box>

			{sessionLinks.length > 0 && (
				<Paper variant="outlined" sx={{ mt: 4 }}>
					<Box sx={{ p: 2 }}>
						<Typography variant="h6">Created this session</Typography>
					</Box>
					<Divider />
					<Box sx={{ p: 2 }}>
						{sessionLinks.map((l, i) => (
							<Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.5 }}>
								<a href={l.shortLink} target="_blank" rel="noreferrer">{l.shortLink}</a>
								<Typography variant="caption" sx={{ flexGrow: 1 }}>Expires: {l.expiry}</Typography>
								<IconButton size="small" onClick={() => { navigator.clipboard.writeText(l.shortLink); setSnack('Copied'); }} aria-label="Copy short link"><ContentCopyIcon fontSize="inherit" /></IconButton>
							</Box>
						))}
					</Box>
				</Paper>
			)}

			<Snackbar open={!!snack} autoHideDuration={2000} onClose={() => setSnack(null)} message={snack || ''} />
		</Box>
	);
}
