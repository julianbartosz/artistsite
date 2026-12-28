import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from '@/components/Header';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { DEFAULT_NAVIGATION, DEFAULT_SITE_IDENTITY } from '@/lib/site-content-shared';

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(() => ({ data: null, status: 'unauthenticated', update: jest.fn() })),
  signOut: jest.fn(),
}));

jest.mock('@/components/CartContext', () => ({
  useCart: jest.fn(() => ({
    state: { items: [], total: 0, itemCount: 0, isOpen: false, isLoaded: true, lastUpdated: 0 },
    toggleCart: jest.fn(),
    restoreCart: jest.fn(),
  })),
}));

jest.mock('@/components/CartDrawer', () => ({
  CartDrawer: () => null,
}));

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(() => '/'),
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Cast the mocked function for TypeScript
const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;
const mockUseSession = useSession as jest.MockedFunction<typeof useSession>;

describe('Header Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSession.mockReturnValue({ data: null, status: 'unauthenticated', update: jest.fn() });
  });

  it('renders navigation links correctly', () => {
    render(<Header />);
    
    expect(screen.getByText(DEFAULT_SITE_IDENTITY.siteName)).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Portfolio')).toBeInTheDocument();
    expect(screen.getByText('Updates')).toBeInTheDocument();
    expect(screen.getByText('Shop')).toBeInTheDocument();
    expect(screen.getByText('Contact')).toBeInTheDocument();
  });

  it('highlights active navigation item', () => {
    mockUsePathname.mockReturnValue('/portfolio');
    
    render(<Header />);
    
    const portfolioLink = screen.getByText('Portfolio');
    expect(portfolioLink).toHaveClass('text-primary');
  });

  it('opens and closes mobile menu', () => {
    render(<Header />);

    expect(screen.queryByTestId('mobile-menu')).not.toBeInTheDocument();

    const menuButton = screen.getByLabelText('Open main menu');
    fireEvent.click(menuButton);

    expect(screen.getByTestId('mobile-menu')).toBeInTheDocument();
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(menuButton).toHaveAttribute('aria-label', 'Close main menu');
  });

  it('closes mobile menu when link is clicked', () => {
    render(<Header />);
    
    // Open mobile menu
    const menuButton = screen.getByLabelText('Open main menu');
    fireEvent.click(menuButton);
    
    // Click a navigation link in mobile menu
    const mobileLinks = screen.getAllByText('Portfolio');
    const mobilePortfolioLink = mobileLinks.find(link => 
      link.className.includes('block')
    );
    
    if (mobilePortfolioLink) {
      fireEvent.click(mobilePortfolioLink);
    }
    
    // Menu should close (button should show "open" state)
    expect(screen.getByLabelText('Open main menu')).toBeInTheDocument();
  });

  it('has correct link hrefs', () => {
    render(<Header />);
    
    expect(screen.getByRole('link', { name: DEFAULT_SITE_IDENTITY.siteName })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Portfolio' })).toHaveAttribute('href', '/portfolio');
    expect(screen.getByRole('link', { name: 'Updates' })).toHaveAttribute('href', '/updates');
    expect(screen.getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/shop');
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/contact');
  });

  it.each([
    { logoDisplay: 'logo-only' as const, showsTextName: false },
    { logoDisplay: 'logo-with-name' as const, showsTextName: true },
  ])('renders logo with logoDisplay=$logoDisplay', ({ logoDisplay, showsTextName }) => {
    const { container } = render(
      <Header
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          siteName: 'Painted Market Studio',
          logoImage: 'https://example.com/logo.png',
          logoDisplay,
        }}
      />
    );

    const img = container.querySelector('img[src="https://example.com/logo.png"]');
    expect(img).toBeInTheDocument();
    if (showsTextName) {
      expect(screen.getByText('Painted Market Studio')).toBeInTheDocument();
      expect(img).toHaveAttribute('alt', '');
    } else {
      expect(screen.queryByText('Painted Market Studio')).not.toBeInTheDocument();
      expect(img).toHaveAttribute('alt', 'Painted Market Studio');
    }
  });

  it.each([
    {
      label: 'managed raster upload resolves to WebP thumb variant',
      logoImage: '/uploads/images/brand-mark.png',
      expectedSrc: '/uploads/images/brand-mark-thumb.webp',
    },
    {
      label: 'managed SVG upload preserves vector file',
      logoImage: '/uploads/images/brand-mark.svg',
      expectedSrc: '/uploads/images/brand-mark.svg',
    },
  ])('optimizes brand logo src ($label)', ({ logoImage, expectedSrc }) => {
    const { container } = render(
      <Header
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          logoImage,
          logoDisplay: 'logo-only',
        }}
      />
    );

    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', expectedSrc);
  });

  it('applies custom active nav link color when headerActiveColor is configured', () => {
    mockUsePathname.mockReturnValue('/shop');
    render(
      <Header
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          theme: {
            ...DEFAULT_SITE_IDENTITY.theme,
            headerTone: 'custom',
            headerColor: '#d9b549',
            headerActiveColor: '#ff8da1',
          },
        }}
      />
    );

    const shopLink = screen.getByRole('link', { name: 'Shop' });
    expect(shopLink).toHaveStyle({ color: '#ff8da1' });
  });

  it('truncates long site names for narrow layouts', () => {
    render(
      <Header
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          siteName: 'Elena Michale Art Studio With A Very Long Name',
          headerName: '',
          tagline: 'Test tagline',
          footerTagline: 'Footer',
          copyrightName: 'Test',
        }}
      />
    );

    const siteName = screen.getByTitle('Elena Michale Art Studio With A Very Long Name');
    expect(siteName).toHaveClass('truncate');
  });

  it('uses a compact header name when provided', () => {
    render(
      <Header
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          siteName: 'Elena Michale Art Studio',
          headerName: 'Elena Michale',
          tagline: 'Test tagline',
          footerTagline: 'Footer',
          copyrightName: 'Test',
        }}
      />
    );

    expect(screen.getByRole('link', { name: 'Elena Michale' })).toHaveAttribute('href', '/');
    expect(screen.getByTitle('Elena Michale Art Studio')).toBeInTheDocument();
  });

  it('uses artist-configured navigation labels and visibility', () => {
    render(
      <Header
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          navigation: DEFAULT_NAVIGATION.map((item) => {
            if (item.key === 'blog') return { ...item, visible: false };
            if (item.key === 'shop') return { ...item, label: 'Store' };
            return item;
          }),
        }}
      />
    );

    expect(screen.queryByRole('link', { name: 'Updates' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Store' })).toHaveAttribute('href', '/shop');
  });

  it('is sticky positioned', () => {
    render(<Header />);
    
    const header = screen.getByRole('banner');
    expect(header).toHaveClass('sticky', 'top-0', 'z-50');
  });

  it('shows a studio dashboard shortcut for admins', () => {
    mockUseSession.mockReturnValue({
      data: { user: { isAdmin: true, name: 'Admin User', email: 'artist@artistsite.com' } },
      status: 'authenticated',
    } as never);

    render(<Header />);

    expect(screen.getByRole('link', { name: 'Studio' })).toHaveAttribute('href', '/admin');
  });

  it('links the desktop account icon directly to sign in without a redundant create account item when signed out', () => {
    render(<Header />);

    const accountLink = screen.getByTestId('account-menu-button');
    expect(accountLink).toHaveAttribute('href', '/auth/signin');
    expect(screen.queryByRole('link', { name: /create account/i })).not.toBeInTheDocument();
  });

  it('shows user menu items when signed in, closes on Escape, and stays quiet while session loads', () => {
    mockUseSession.mockReturnValue({ data: null, status: 'loading', update: jest.fn() });
    const { rerender } = render(<Header />);
    expect(screen.getByTestId('account-menu-button')).toBeDisabled();

    mockUseSession.mockReturnValue({
      data: { user: { isAdmin: false, name: 'Jane Collector', email: 'jane@example.com' } },
      status: 'authenticated',
      update: jest.fn(),
    } as never);
    rerender(<Header />);

    const accountButton = screen.getByTestId('account-menu-button');
    expect(accountButton).not.toBeDisabled();
    fireEvent.click(accountButton);
    expect(screen.getByText('Jane Collector')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'My Account' })).toHaveAttribute('href', '/account');
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(accountButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menuitem', { name: 'My Account' })).not.toBeInTheDocument();
  });
});