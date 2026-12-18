import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SettingsProvider } from './context/SettingsContext';
import App from './App';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SettingsProvider>
        <AuthProvider>
          <CartProvider>
            <App />
            <Toaster
              position="top-center"
              toastOptions={{
                duration: 3500,
                style: { fontFamily: 'Montserrat, sans-serif', fontSize: '14px', color: '#1b1517', borderRadius: '14px', border: '1px solid rgba(239, 115, 152, 0.35)' },
                success: { iconTheme: { primary: '#ef7398', secondary: '#fff' } },
                error: { iconTheme: { primary: '#c62828', secondary: '#fff' } },
              }}
            />
          </CartProvider>
        </AuthProvider>
      </SettingsProvider>
    </BrowserRouter>
  </StrictMode>
);
