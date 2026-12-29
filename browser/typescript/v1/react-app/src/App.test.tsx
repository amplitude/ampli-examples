import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from './App';

test('renders the Ampli example', () => {
  render(<App />);
  const heading = screen.getByRole('heading', { name: /Ampli Browser TypeScript Example with React/i });
  expect(heading).toBeInTheDocument();
});
