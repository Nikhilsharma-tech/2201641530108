import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Alert, Box, Button, Card, CardContent, Divider, FormControlLabel, Grid, IconButton, Paper, Snackbar, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import React, { useState } from 'react';
import { log } from '../logger.ts';

export default function StatsPage() {
	function formatDate(value?: string) {
		if (!value) return '—';
		try {
			const d = new Date(value);
			if (Number.isNaN(d.getTime())) return value;
			return d.toLocaleString(undefined, {
				year: 'numeric', month: 'short', day: '2-digit',
				hour: '2-digit', minute: '2-digit', second: '2-digit'
			});
		} catch {
			return value;
		}
	}
	const [code, setCode] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [data, setData] = useState<any | null>(null);
	const [loading, setLoading] = useState(false);
	const [page, setPage] = useState(0);
	const [rowsPerPage, setRowsPerPage] = useState(10);
	const [dense, setDense] = useState(false);
	const [snack, setSnack] = useState<string | null>(null);
	const [sessionLinks, setSessionLinks] = useState<{ shortLink: string; expiry: string }[]>([]);
	const [list, setList] = useState<any[]>([]);
	const [listLoading, setListLoading] = useState(false);

	React.useEffect(() => {
		try {
			const saved = localStorage.getItem('sessionLinks');
			if (saved) setSessionLinks(JSON.parse(saved));
			const savedCode = localStorage.getItem('statsCode');
			if (savedCode) setCode(savedCode);
			const savedData = localStorage.getItem('statsData');
			if (savedData) setData(JSON.parse(savedData));
			const savedDense = localStorage.getItem('statsDense');
			if (savedDense) setDense(savedDense === '1');
		} catch {}
	}, []);

	const fetchList = async () => {
		setListLoading(true);
		try {
			const resp = await fetch(`http://localhost:4002/shorturls?limit=100&_ts=${Date.now()}` as string, { cache: 'no-store' });
			const json = await resp.json();
			if (resp.ok) { setList(json.items || []); }
			log.info('list_refreshed', { count: (json.items || []).length });
		} catch (e: any) {
			log.error('list_refresh_failed', { error: String(e) });
		} finally {
			setListLoading(false);
		}
	};

	React.useEffect(() => { void fetchList(); }, []);

	React.useEffect(() => {
		try { localStorage.setItem('statsCode', code); } catch {}
	}, [code]);

	React.useEffect(() => {
		try { localStorage.setItem('statsData', JSON.stringify(data)); } catch {}
	}, [data]);

	const fetchStats = async () => {
		if (!code) return;
		setLoading(true);
		setError(null);
		try {
			const resp = await fetch(`http://localhost:4002/shorturls/${encodeURIComponent(code)}`);
			const json = await resp.json();
			if (!resp.ok) { setError(json.error || 'Error'); setData(null); }
			else { setData(json); setPage(0); }
			log.info('stats_fetched', { code });
		} catch (e: any) {
			setError(e?.message || 'Unexpected error');
			log.error('stats_failed', { code, error: String(e) });
		} finally {
			setLoading(false);
		}
	};

	const fullShortLink = data ? `${window.location.protocol}//localhost:4002/${data.shortcode}` : '';

	return (
		<Box>
			<Typography variant="h5" gutterBottom>Short URL Statistics</Typography>
			<Grid container spacing={2} alignItems="center">
				<Grid item xs={12} md={6}>
					<TextField label="Shortcode" fullWidth value={code} onChange={e => setCode(e.target.value)} />
				</Grid>
				<Grid item>
					<Button variant="contained" onClick={fetchStats} disabled={loading || !code}>Fetch</Button>
				</Grid>
			</Grid>

			{sessionLinks.length > 0 && (
				<Card variant="outlined" sx={{ mt: 2 }}>
					<CardContent>
						<Typography variant="subtitle1" gutterBottom>Created this session</Typography>
						{sessionLinks.map((l, i) => {
							const url = new URL(l.shortLink);
							const sc = url.pathname.replace(/^\//, '');
							return (
								<Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center', py: 0.5, flexWrap: 'wrap' }}>
									<a href={l.shortLink} target="_blank" rel="noreferrer">{l.shortLink}</a>
									<Typography variant="caption" sx={{ flexGrow: 1 }}>Expires: {l.expiry}</Typography>
									<Button size="small" variant="text" onClick={() => { setCode(sc); void fetchStats(); }}>View stats</Button>
								</Box>
							);
						})}
					</CardContent>
				</Card>
			)}

			<Card variant="outlined" sx={{ mt: 2 }}>
				<CardContent>
					<Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
						<Typography variant="subtitle1">All Short URLs</Typography>
						<Button size="small" onClick={() => { void fetchList(); }} disabled={listLoading}>{listLoading ? 'Refreshing…' : 'Refresh'}</Button>
					</Box>
					<Divider sx={{ my: 1 }} />
					{list.length === 0 && <Typography variant="body2" color="text.secondary">No data</Typography>}
					{list.map((item, i) => {
						const shortUrl = `${window.location.protocol}//localhost:4002/${item.shortcode}`;
						return (
							<Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center', py: 0.5, flexWrap: 'wrap' }}>
								<Typography variant="body2" sx={{ minWidth: 120 }}>Code: {item.shortcode}</Typography>
								<Typography variant="body2" sx={{ flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>URL: {item.originalUrl}</Typography>
								<Typography variant="caption">Clicks: {item.totalClicks}</Typography>
								<Button size="small" variant="text" onClick={() => { setCode(item.shortcode); void fetchStats(); }}>View stats</Button>
								<Button size="small" variant="text" component="a" href={shortUrl} target="_blank" rel="noreferrer">Open short link</Button>
								<Typography variant="caption" sx={{ width: '100%', color: 'text.secondary' }}>Short link: <a href={shortUrl} target="_blank" rel="noreferrer">{shortUrl}</a></Typography>
								<Typography variant="caption" sx={{ width: '100%', color: 'text.secondary' }}>Created: {formatDate(item.createdAt)} | Expires: {formatDate(item.expiresAt)}</Typography>
							</Box>
						);
					})}
				</CardContent>
			</Card>
			{error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
			{data && (
				<Card variant="outlined" sx={{ mt: 2 }}>
					<CardContent>
						<Typography variant="subtitle1">Shortcode: {data.shortcode}</Typography>
						<Typography variant="body2">Short link: <a href={fullShortLink} target="_blank" rel="noreferrer">{fullShortLink}</a>
							<IconButton size="small" sx={{ ml: 1 }} aria-label="Copy short link" onClick={() => { navigator.clipboard.writeText(fullShortLink); setSnack('Short link copied'); }}><ContentCopyIcon fontSize="inherit" /></IconButton>
						</Typography>
						<Typography variant="body2">Original URL: {data.originalUrl}</Typography>
						<Typography variant="body2">Created: {formatDate(data.createdAt)}</Typography>
						<Typography variant="body2">Expires: {formatDate(data.expiresAt)}</Typography>
						<Typography variant="body2" sx={{ mb: 1 }}>Total Clicks: {data.totalClicks}</Typography>

						<FormControlLabel control={<Switch checked={dense} onChange={(_, v) => { setDense(v); try { localStorage.setItem('statsDense', v ? '1' : '0'); } catch {} }} />} label="Dense table" />

						<TableContainer component={Paper} variant="outlined">
							<Table size={dense ? 'small' : 'medium'}>
								<TableHead>
									<TableRow>
										<TableCell>Timestamp</TableCell>
										<TableCell>Source</TableCell>
										<TableCell>Location</TableCell>
										<TableCell>IP</TableCell>
										<TableCell>User Agent</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{(data.clicks || []).length === 0 && (
										<TableRow>
											<TableCell colSpan={5} align="center" sx={{ color: 'text.secondary' }}>No clicks yet</TableCell>
										</TableRow>
									)}
									{(data.clicks || []).slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((c: any, idx: number) => (
										<TableRow key={idx} hover>
											<TableCell>{c.timestamp}</TableCell>
											<TableCell>{c.source || 'Direct'}</TableCell>
											<TableCell>{c.location || 'Unknown'}</TableCell>
											<TableCell>{c.ip || ''}</TableCell>
											<TableCell sx={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.userAgent || ''}</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</TableContainer>
						<TablePagination component="div" count={(data.clicks || []).length} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} onRowsPerPageChange={e => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }} rowsPerPageOptions={[5, 10, 25]} />
					</CardContent>
				</Card>
			)}
			<Snackbar open={!!snack} autoHideDuration={2000} onClose={() => setSnack(null)} message={snack || ''} />
		</Box>
	);
}
