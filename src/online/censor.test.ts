import { describe, expect, it } from 'vitest';
import { censor } from './names';

describe('chat censor', () => {
  it('leaves everyday banter alone', () => {
    for (const ok of ['che boludo jugá rápido', 'sos un pelotudo', 'hijo de puta, qué suerte', 'la puta madre', 'hdp', 'qué forro', 'mierda!', 'cazzo che fortuna', 'sei uno stronzo', 'vaffanculo', 'minchia'])
      expect(censor(ok)).toBe(ok);
  });
  it('hides two letters of ordinary swear words, so they stay readable', () => {
    expect(censor('what the fuck')).toBe('what the f**k');
    expect(censor('fucking 9')).toBe('f**king 9');
    expect(censor('motherfucker')).toBe('motherf**ker');
    expect(censor('shit!')).toBe('s**t!');
    expect(censor('la concha de tu madre')).toBe('la c**cha de tu madre');
    expect(censor('che troia')).toBe('che t**ia');
    expect(censor('FUUUUCK')).toBe('F**UUCK');
    expect(censor('f*ck you')).toBe('f*ck you');
    expect(censor('f u c k off')).toBe('f * * k off');
  });
  it('fully hides slurs and hate', () => {
    expect(censor('sos un trolo')).toBe('sos un *****');
    expect(censor('n1gger')).toBe('******');
    expect(censor('heil hitler')).toBe('**** ******');
    expect(censor('kys')).toBe('***');
  });
  it('leaves normal words alone', () => {
    for (const ok of ['la computadora anda mal', 'conocer a Pedro', 'disputa', 'peacock', 'nice cocktail', 'mi pijama', 'ortografía', 'Gilberto juega', 'pasta e fagioli', 'buena partida', 'I have a 9', 'ok 👍'])
      expect(censor(ok)).toBe(ok);
  });
});
