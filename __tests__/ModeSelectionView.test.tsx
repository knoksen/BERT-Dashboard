import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import ModeSelectionView from '../components/ModeSelectionView';

describe('ModeSelectionView', () => {
  it('shows every assistant and no credit restrictions', () => {
    localStorage.setItem('credits','0');
    render(<ModeSelectionView onModeSelect={vi.fn()} />);
    expect(screen.getByText('21 of 21 assistants')).toBeInTheDocument();
    expect(screen.getByRole('button',{name:/FinanceBERT Gateway/i})).toBeEnabled();
    expect(screen.queryByText(/insufficient credits/i)).not.toBeInTheDocument();
  });
  it('launches an assistant even when legacy balance is zero', async () => {
    const onModeSelect=vi.fn();
    render(<ModeSelectionView onModeSelect={onModeSelect} />);
    await userEvent.click(screen.getByRole('button',{name:/Artist Scam Detector/i}));
    expect(onModeSelect).toHaveBeenCalledWith('ARTIST');
  });
  it('filters on text and category', async () => {
    render(<ModeSelectionView onModeSelect={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Search assistants'),'recipe');
    expect(screen.getByRole('button',{name:/Kitchen/i})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:/FinanceBERT Gateway/i})).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Search assistants'));
    await userEvent.click(screen.getByRole('button',{name:'Creative studio'}));
    expect(screen.getByText('5 of 21 assistants')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:/Kitchen/i})).not.toBeInTheDocument();
  });
});
