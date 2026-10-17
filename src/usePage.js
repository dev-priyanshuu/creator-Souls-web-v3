import { useEffect } from 'react';
import { startLegacy } from './legacy.js';

export default function usePage({ title, description, legacy }) {
  useEffect(() => {
    document.title = title;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    meta.content = description;
    return startLegacy(legacy);
  }, []);
}
