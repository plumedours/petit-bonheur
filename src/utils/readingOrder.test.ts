import { describe, expect, it } from 'vitest';
import { orderMemories } from './readingOrder';

const memories = Array.from({ length: 30 }, (_, i) => ({
  id: `id-${i}`,
  memory_date: `2027-01-${String(30 - i).padStart(2, '0')}`,
  created_at: '2027-02-01T00:00:00Z',
}));
const ids = (list: { id: string }[]) => list.map((memory) => memory.id);

describe('orderMemories', () => {
  it('trie par date du souvenir', () =>
    expect(ids(orderMemories(memories, 'chronologique', 'a'))).toEqual(ids(memories).reverse()));

  it('mélange sans rien perdre, toujours pareil pour une même personne', () => {
    const first = ids(orderMemories(memories, 'hasard', 'alice'));
    expect(first).toEqual(ids(orderMemories([...memories].reverse(), 'hasard', 'alice')));
    expect(first).not.toEqual(ids(orderMemories(memories, 'hasard', 'bruno')));
    expect(first).not.toEqual(ids(memories));
    expect([...first].sort()).toEqual(ids(memories).sort());
  });
});
