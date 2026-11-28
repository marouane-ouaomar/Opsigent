import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { initAppCheck } from '@/firebase/app-check';
import App from '@/app/App';

// App Check must be initialized before any Firebase AI Logic request is made.
initAppCheck();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
