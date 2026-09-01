import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

const generateContentMock = vi.fn();
const getGenerativeModelMock = vi.fn(() => ({
  generateContent: generateContentMock,
}));
const GoogleGenerativeAIMock = vi.fn(() => ({
  getGenerativeModel: getGenerativeModelMock,
}));

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: GoogleGenerativeAIMock,
}));

describe('Gemini generation flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    import.meta.env.VITE_API_KEY = 'test-api-key';
    window.alert = vi.fn();
  });

  it('completes the generation flow when the Gemini client resolves successfully', async () => {
    generateContentMock.mockResolvedValueOnce({
      response: { text: () => 'Hello from Gemini' },
    });

    render(<App />);

    fireEvent.change(screen.getByPlaceholderText('Write your Prompt here...'), {
      target: { value: 'Write a hello world response' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.getByText('Write a hello world response')).toBeInTheDocument();
    });
    expect(screen.getByText('Hello from Gemini')).toBeInTheDocument();
    expect(generateContentMock).toHaveBeenCalledWith('Write a hello world response');
    expect(GoogleGenerativeAIMock).toHaveBeenCalledWith('test-api-key');
    expect(screen.getByPlaceholderText('Write your Prompt here...')).toHaveValue('');
  });

  it('renders a clear error and exits loading state when Gemini rejects for a missing key', async () => {
    generateContentMock.mockRejectedValueOnce(new Error('API key missing'));

    render(<App />);

    fireEvent.change(screen.getByPlaceholderText('Write your Prompt here...'), {
      target: { value: 'Trigger failure' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/please check your gemini api key/i)).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  it('catches rejected Gemini requests so the click path does not throw an uncaught promise failure', async () => {
    generateContentMock.mockRejectedValueOnce(new Error('Rejected request'));
    const unhandledRejectionHandler = vi.fn();
    window.addEventListener('unhandledrejection', unhandledRejectionHandler);

    render(<App />);

    fireEvent.change(screen.getByPlaceholderText('Write your Prompt here...'), {
      target: { value: 'Trigger rejection' },
    });

    expect(() => {
      fireEvent.click(screen.getByRole('button', { name: /send/i }));
    }).not.toThrow();

    await waitFor(() => {
      expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
    });
    expect(unhandledRejectionHandler).not.toHaveBeenCalled();
    window.removeEventListener('unhandledrejection', unhandledRejectionHandler);
  });
});
