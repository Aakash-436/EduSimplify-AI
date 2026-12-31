import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import DemoGate from './DemoGate.tsx';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Missing #root element for React application.');
}

createRoot(rootElement).render(
  <StrictMode>
    {import.meta.env.PROD ? <DemoGate><App /></DemoGate> : <App />}
  </StrictMode>,
);

