import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import { AppBar, Container, createTheme, CssBaseline, IconButton, Tab, Tabs, ThemeProvider, Toolbar, Typography } from '@mui/material';
import React from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import ShortenerPage from './pages/ShortenerPage.tsx';
import StatsPage from './pages/StatsPage.tsx';

function useRouteTab() {
	const loc = useLocation();
	if (loc.pathname.startsWith('/stats')) return 1;
	return 0;
}

export default function App() {
	const [mode, setMode] = React.useState<'light' | 'dark'>(() => 'light');
	const theme = React.useMemo(() => createTheme({ palette: { mode } }), [mode]);
	return (
		<ThemeProvider theme={theme}>
			<CssBaseline />
			<BrowserRouter>
				<AppChrome mode={mode} onToggleMode={() => setMode(m => (m === 'light' ? 'dark' : 'light'))} />
				<Container maxWidth="md" sx={{ mt: 4, mb: 6 }}>
					<Routes>
						<Route path="/" element={<ShortenerPage />} />
						<Route path="/stats" element={<StatsPage />} />
					</Routes>
				</Container>
			</BrowserRouter>
		</ThemeProvider>
	);
}

function AppChrome(props: { mode: 'light' | 'dark'; onToggleMode: () => void; }) {
	const tabIndex = useRouteTab();
	return (
		<AppBar position="sticky">
			<Toolbar sx={{ gap: 2 }}>
				<Typography variant="h6" sx={{ flexGrow: 1 }}>URL Shortener</Typography>
				<Tabs value={tabIndex} textColor="inherit" indicatorColor="secondary" sx={{ mr: 1 }}>
					<Tab label="Shorten" component={Link} to="/" />
					<Tab label="Stats" component={Link} to="/stats" />
				</Tabs>
				<IconButton color="inherit" aria-label="Toggle theme" onClick={props.onToggleMode}>
					{props.mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
				</IconButton>
			</Toolbar>
		</AppBar>
	);
}
