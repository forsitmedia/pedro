import { createRoot } from 'react-dom/client';
import '../ui/styles.css';
import { BrandShots } from './BrandShots';

// Dev-only page (not part of the build): draws the share image and icons from the game's own art.
createRoot(document.getElementById('root')!).render(<BrandShots />);
