// アプリの入り口。ここは基本的に触らなくてよい。
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { UsersProvider } from './store/UsersContext.jsx';
import App from './App.jsx';
import './style.css';

createRoot(document.getElementById('app')).render(
  <StrictMode>
    <BrowserRouter>
      <UsersProvider>
        <App />
      </UsersProvider>
    </BrowserRouter>
  </StrictMode>,
);
