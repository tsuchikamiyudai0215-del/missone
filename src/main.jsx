// アプリの入り口。ここは基本的に触らなくてよい。
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { UsersProvider } from './store/UsersContext.jsx';
import App from './App.jsx';
import PhoneFrame, { inPhone, needsPhone, PhoneUrl } from './components/PhoneFrame.jsx';
import './style.css';

document.documentElement.classList.toggle('in-phone', inPhone);

createRoot(document.getElementById('app')).render(
  <StrictMode>
    {needsPhone ? (
      <PhoneFrame />
    ) : (
      <BrowserRouter>
        <PhoneUrl />
        <UsersProvider>
          <App />
        </UsersProvider>
      </BrowserRouter>
    )}
  </StrictMode>,
);
