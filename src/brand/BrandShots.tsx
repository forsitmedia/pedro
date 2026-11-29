import { useEffect } from 'react';
import { Avatar } from '../ui/art/Avatar';
import { Icon } from '../ui/art/Icon';
import { CardView } from '../ui/CardView';
import { TableBackdrop } from '../ui/Personalize';
import { setPrefs } from '../ui/prefs';
import './brand.css';
import { IconSheet } from './Icons';

const KING = { id: 'k', rank: 13, suit: 'H' as const };
const back = (id: string) => ({ id, rank: 5, suit: 'S' as const });

export function BrandShots() {
  useEffect(() => setPrefs({ table: 'space' }), []);
  if (location.search.includes('icons')) return <IconSheet />;
  return (
    <div className="og">
      <TableBackdrop />
      <div className="og-left">
        <h1 className="logo og-logo">
          PEDRO <Icon name="flag" size={84} className="flag" />
        </h1>
        <p className="og-tag">The Argentinian memory card game</p>
        <p className="og-pill">Play free · online or vs computer</p>
      </div>
      <div className="og-right">
        <div className="og-cards">
          <CardView card={back('a')} faceUp={false} className="og-c og-c1" />
          <CardView card={back('b')} faceUp={false} className="og-c og-c2" />
          <CardView card={KING} faceUp className="og-c og-king" />
          <span className="og-minus">−1</span>
        </div>
        <div className="og-winner">
          <Avatar code="frog.0.crown" size={170} mood="laugh" />
          <span className="og-bubble">PEDRO!</span>
        </div>
        <div className="og-loser">
          <Avatar code="fox.4.cap" size={150} mood="angry" />
          <span className="og-rage">NOOO!</span>
        </div>
      </div>
    </div>
  );
}
