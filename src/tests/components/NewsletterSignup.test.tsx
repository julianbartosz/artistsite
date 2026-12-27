import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewsletterSignup } from '@/components/NewsletterSignup';

// Mock fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('NewsletterSignup Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockClear();
  });

  it('renders signup form correctly', () => {
    render(<NewsletterSignup />);
    
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subscribe' })).toBeInTheDocument();
    expect(screen.getByText('No spam, unsubscribe at any time.')).toBeInTheDocument();
  });

  it('validates email input', async () => {
    const user = userEvent.setup();
    render(<NewsletterSignup />);
    
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });
    
    // Try to submit empty form
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Please enter your email address')).toBeInTheDocument();
    });
  });

  it('validates email format', async () => {
    const user = userEvent.setup();
    render(<NewsletterSignup />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });
    
    // Enter invalid email
    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    });
  });

  it.each([
    {
      name: 'reports welcome email when SMTP delivered it',
      emailSent: true,
      expectedText: 'Thank you for subscribing! Check your inbox for a welcome note from the studio.',
    },
    {
      name: 'does not promise an email when delivery is off or unavailable',
      emailSent: false,
      expectedText: "You're on the list! We'll write when new artwork and studio updates arrive.",
    },
  ])('submits form successfully and $name', async ({ emailSent, expectedText }) => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Success!', emailSent }),
    });

    render(<NewsletterSignup />);

    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });

    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/newsletter', expect.objectContaining({ method: 'POST' }));
      expect(screen.getByText(expectedText)).toBeInTheDocument();
    });

    expect(emailInput).toHaveValue('');
  });

  it('handles already subscribed error', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: 'Already subscribed' }),
    });
    
    render(<NewsletterSignup />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });
    
    await user.type(emailInput, 'existing@example.com');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('This email is already subscribed to our newsletter.')).toBeInTheDocument();
    });
  });

  it('handles network errors', async () => {
    const user = userEvent.setup();
    mockFetch.mockRejectedValueOnce(new Error('Network error'));
    
    render(<NewsletterSignup />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });
    
    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Network error. Please check your connection and try again.')).toBeInTheDocument();
    });
  });

  it('clears error when user starts typing', async () => {
    const user = userEvent.setup();
    render(<NewsletterSignup />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });
    
    // Trigger an error
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Please enter your email address')).toBeInTheDocument();
    });
    
    // Start typing should clear error
    await user.type(emailInput, 'test');
    
    await waitFor(() => {
      expect(screen.queryByText('Please enter your email address')).not.toBeInTheDocument();
    });
  });

  it('shows subscribe another email option after success', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Success!' }),
    });
    
    render(<NewsletterSignup />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: 'Subscribe' });
    
    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Subscribe another email')).toBeInTheDocument();
    });
    
    // Click to reset form
    await user.click(screen.getByText('Subscribe another email'));
    
    expect(screen.getByText('No spam, unsubscribe at any time.')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    render(<NewsletterSignup className="custom-class" />);
    
    const container = screen.getByRole('button', { name: 'Subscribe' }).closest('div');
    expect(container).toHaveClass('custom-class');
  });

  it.each([
    { variant: 'onLight' as const, buttonPattern: /btn-primary/, disclaimerPattern: /text-ink-muted/, errorPattern: /text-red-700/ },
    { variant: 'onDark' as const, buttonPattern: /bg-white.*text-primary/, disclaimerPattern: /text-gray-300/, errorPattern: /text-red-300/ },
  ])('uses contrasting styles for $variant variant', async ({ variant, buttonPattern, disclaimerPattern, errorPattern }) => {
    const user = userEvent.setup();
    render(<NewsletterSignup variant={variant} />);

    const button = screen.getByTestId('newsletter-submit');
    expect(button.className).toMatch(buttonPattern);
    expect(screen.getByText('No spam, unsubscribe at any time.').className).toMatch(disclaimerPattern);

    await user.click(button);
    await waitFor(() => {
      expect(screen.getByTestId('newsletter-error').className).toMatch(errorPattern);
    });
  });

  it('tracks newsletter form view at most once across typing re-renders', async () => {
    const analyticsModule = jest.requireMock('@/components/AnalyticsProvider') as {
      useNewsletterTracking: jest.Mock;
    };
    const trackFormView = jest.fn();
    const originalImpl = analyticsModule.useNewsletterTracking;
    analyticsModule.useNewsletterTracking = jest.fn(() => ({
      trackFormView,
      trackSignup: jest.fn(),
    }));

    try {
      const user = userEvent.setup();
      render(<NewsletterSignup />);
      const emailInput = screen.getByPlaceholderText('Enter your email');
      await user.type(emailInput, 'collector@example.com');
      expect(trackFormView).toHaveBeenCalledTimes(1);
    } finally {
      analyticsModule.useNewsletterTracking = originalImpl;
    }
  });
});