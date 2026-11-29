// glossary.test.ts: the 27 terms exist in ES and EN, stay short, carry "go deeper" links that point somewhere real; also the
// cover, the approved reading and the "why does it matter?" texts exist in both languages.
import { describe, expect, it } from 'vitest';
import { GLOSSARY, byKey, linkLabel, linksFor } from '../src/glossary';
import { DICT } from '../src/i18n';
import type { Key } from '../src/i18n';

const SPEC_KEYS = (
  'khipu cordon colgante locke nudo-largo qu-kh okr visita-1549 firma bloques s1-s2 preregistro commit enmienda compatible ' +
  'no-evaluable nulo permutacion p-valor comparaciones-multiples bh p-global control-positivo control-negativo intervalo kfg llms-txt'
).split(' ');

describe('glossary (U2)', () => {
  it('has exactly the 27 terms of the spec, each once', () => {
    expect(GLOSSARY.map((g) => g.key).sort()).toEqual([...SPEC_KEYS].sort());
    expect(new Set(GLOSSARY.map((g) => g.key)).size).toBe(27);
  });
  it('has a name and a short definition in both languages', () => {
    for (const g of GLOSSARY) {
      for (const l of ['es', 'en'] as const) {
        expect(g.name[l].trim(), `${g.key} name ${l}`).not.toBe('');
        expect(g[l].trim().length, `${g.key} ${l}`).toBeGreaterThan(30);
        expect(g[l].length, `${g.key} ${l} length`).toBeLessThanOrEqual(300);
      }
    }
  });
  it('links to a source (https) or to a scene of the page, at least one per term', () => {
    for (const g of GLOSSARY) {
      expect(g.links.length, g.key).toBeGreaterThan(0);
      for (const h of g.links) expect(h, g.key).toMatch(/^(https:\/\/\S+|#scene-[1-5])$/);
    }
  });
  it('leaves out the Wikipedia page of the other language when one of the active language exists', () => {
    const k = byKey('khipu')!;
    expect(linksFor(k, 'es')).toEqual(['https://es.wikipedia.org/wiki/Quipu']);
    expect(linksFor(k, 'en')).toEqual(['https://en.wikipedia.org/wiki/Quipu']);
    expect(linksFor(byKey('kfg')!, 'es')).toEqual(['https://khipufieldguide.com/']);
    expect(linkLabel('#scene-4', 'es')).toBe('Escena 4 de esta página');
    expect(linkLabel('https://es.wikipedia.org/wiki/Quipu', 'es')).toBe('Wikipedia');
  });
  it('writes decimals with a comma in ES and a dot in EN', () => {
    for (const g of GLOSSARY) {
      expect(g.es, g.key).not.toMatch(/(?<![A-Za-z\d.])\d+\.\d+(?![\w.])/);
      expect(g.en, g.key).not.toMatch(/(?<![\d,])\d,\d{1,2}(?![\d,])/);
    }
    expect(byKey('control-negativo')!.es).toContain('6,1 %');
    expect(byKey('control-negativo')!.en).toContain('6.1 %');
    expect(byKey('p-valor')!.es).toContain('0,30');
  });
  it('does not overstate (D7): no "found" / "proves" wording in the definitions or the new texts', () => {
    const bad = /se encontr|demuestra|prueba que|\bfound\b|\bproves?\b/i;
    for (const g of GLOSSARY) expect(`${g.es} ${g.en}`).not.toMatch(bad);
    for (const k of Object.keys(DICT.en) as Key[]) if (/^(cover|why|gloss)\./.test(k)) expect(`${DICT.es[k]} ${DICT.en[k]}`, k).not.toMatch(bad);
  });
});

describe('cover (C1, C2) and "why does it matter?" (C4) texts', () => {
  it('has the literal approved reading in ES and the README sentence in EN', () => {
    expect(DICT.es['cover.answer']).toBe('Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los controles muestran que la regla es demasiado permisiva para separar señal de azar.');
    expect(DICT.en['cover.answer']).toBe('With this rule, as preregistered, there is no evidence of the signature in the corpus; the controls show the rule is too permissive to separate signal from chance.');
  });
  it('names the three levels, Level III as the main one and Level II with its limit', () => {
    expect(DICT.es['cover.l3']).toBe('Nivel III · Validación');
    expect(DICT.es['cover.l1']).toBe('Nivel I · Buscador visual');
    expect(DICT.es['cover.l2.sub']).toBe('Mostrado con sus límites (ninguno sobrevive a BH)');
    expect(DICT.en['cover.l3']).toBe('Level III · Validation');
    expect(DICT.es['cover.main']).toBe('Principal');
  });
  it('has the identity line with the khipu count as a placeholder', () => {
    expect(DICT.es['cover.id']).toBe('Chiqaq pone a prueba una regla para encontrar el patrón de Huánuco en {n} khipus, y muestra con controles por qué no basta.');
    expect(DICT.en['cover.id']).toContain('{n} khipus');
  });
  it('has one "why does it matter?" for each chapter 0 to 5, in both languages, in one or two sentences', () => {
    for (let n = 0; n <= 5; n++) {
      for (const l of ['es', 'en'] as const) {
        const txt = DICT[l][`why.${n}` as Key];
        expect(txt.length, `why.${n} ${l}`).toBeGreaterThan(40);
        expect(txt.split(/[.?]\s/).length, `why.${n} ${l}`).toBeLessThanOrEqual(2);
      }
    }
  });
});
