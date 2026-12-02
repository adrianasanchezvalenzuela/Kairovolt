import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import './styles/componentes.css';
import './styles/panel.css';
import './styles/portal.css';
import { App } from './App';
import { esRutaDemo } from './demo/modo';

async function arrancar() {
  // El backend demo solo se descarga al entrar a /demo.
  if (esRutaDemo()) (await import('./demo/instalar')).instalarServidorDemo();
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
}

void arrancar();
