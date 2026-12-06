// Responsabilidade da pasta: contém o ponto de entrada e a estrutura inicial da aplicação React.
// Responsabilidade deste arquivo: cria o elemento React da página e monta o componente App no DOM.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
