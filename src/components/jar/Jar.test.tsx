import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MAX_PAPERS } from '@/utils/jarVisual';
import { Jar } from './Jar';

describe('Jar', () => {
  it.each([
    [0, 'Bocal « Notre voyage », encore vide'],
    [1, 'Bocal « Notre voyage », 1 petit bonheur'],
    [148, 'Bocal « Notre voyage », 148 petits bonheurs'],
  ])('décrit un bocal de %i souvenirs', (count, label) => {
    render(<Jar name="Notre voyage" count={count} />);
    expect(screen.getByRole('img', { name: label })).toBeInTheDocument();
  });

  it('limite le nombre de papiers dessinés', () => {
    render(<Jar name="Notre voyage" count={5000} />);
    expect(screen.getAllByTestId('paper')).toHaveLength(MAX_PAPERS);
  });
});
