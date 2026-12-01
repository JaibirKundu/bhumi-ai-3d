import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {initOfflineRuntime} from './utils/offlineManager.ts';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    void initOfflineRuntime();
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary scopeLabel="Bhumi-AI 3D">
    <App />
  </ErrorBoundary>,
);
