import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OverlayApp } from './OverlayApp';
import { SettingsApp } from './SettingsApp';
import './styles/index.css';

const params = new URLSearchParams(window.location.search);
const route = params.get('window') === 'settings' ? 'settings' : 'overlay';

const container = document.getElementById('root');
if (!container) throw new Error('Root container missing');

createRoot(container).render(
  <StrictMode>{route === 'settings' ? <SettingsApp /> : <OverlayApp />}</StrictMode>
);
