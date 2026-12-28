import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { listenForInstall } from './services/install';
import './styles/index.css';

listenForInstall();
// Asks the browser not to clear the training history when space runs low
void navigator.storage?.persist?.().catch(() => false);

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
