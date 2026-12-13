import React from 'react';
import ReactDOM from 'react-dom/client';
// HashRouter, not BrowserRouter: the packaged app loads index.html
// straight off disk via file://, with no server to fall back to
// index.html for a path like "/billing" the way nginx does for the web
// app. BrowserRouter navigating there made Chromium try to literally
// open a file named "billing" and fail, leaving a blank window.
// HashRouter keeps routes after a "#", which never touches the
// filesystem.
import { HashRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './lib/auth';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>,
);
