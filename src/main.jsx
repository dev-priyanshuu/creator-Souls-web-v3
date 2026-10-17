import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/style.css';
import App from './App.jsx';
import { ContentProvider } from './cms/ContentContext.jsx';

// No StrictMode: the page scripts (carousels, reveal animations) attach to the
// real DOM once per mount and are not written to survive a double-invoked effect.
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <ContentProvider>
      <App />
    </ContentProvider>
  </BrowserRouter>
);
