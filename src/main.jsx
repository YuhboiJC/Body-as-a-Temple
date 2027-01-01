import { createRoot } from 'react-dom/client';
import { StoreProvider } from './lib/store.jsx';
import { registerSW } from './lib/push.js';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StoreProvider>
    <App />
  </StoreProvider>,
);

registerSW();
