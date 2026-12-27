'use client';

import { Suspense, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useCart, type CartItem } from '@/components/CartContext';
import { useAnalytics } from '@/components/AnalyticsProvider';
import type { MarketCheckoutBootstrap } from './page';
import {
  allowedCheckoutCountriesForItems,
  calculateItemShipping,
  cartItemLineTotal,
  CHECKOUT_COUNTRY_LABELS,
  E2E_CHECKOUT_SESSION_PREFIX,
  formatCartItemVariant,
  formatPrice,
} from '@/lib/commerce';
import ProductImage from '@/components/ProductImage';
import { DEFAULT_SHOP_PAGE, type ShopPageContent } from '@/lib/site-content-shared';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';
import {
  loadStripe,
  type StripeCheckout,
  type StripePaymentElement,
} from '@stripe/stripe-js';

interface CheckoutFormData {
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
  promoCode: string;
  isGift: boolean;
  giftMessage: string;
}

interface BillingAddressData {
  name: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

interface ActiveStripeCheckout {
  sessionId: string;
  orderId: string;
  cancelToken: string;
  checkout: StripeCheckout;
  paymentElement: StripePaymentElement;
}

type CheckoutStep = 'contact' | 'shipping' | 'review';

type CheckoutPageClientProps = {
  initialShopCopy?: ShopPageContent;
  checkoutMode?: 'stripe' | 'manual';
  manualPaymentInstructions?: string;
  automaticTaxEnabled?: boolean;
  stripePublishableKey?: string;
  isE2e?: boolean;
  marketBootstrap?: MarketCheckoutBootstrap | null;
};

export default function CheckoutPageClient({
  initialShopCopy,
  checkoutMode = 'stripe',
  manualPaymentInstructions = '',
  automaticTaxEnabled = false,
  stripePublishableKey = '',
  isE2e = false,
  marketBootstrap = null,
}: CheckoutPageClientProps) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-surface-muted flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-gray-900" aria-label="Loading checkout" />
      </div>
    }>
      <CheckoutPageContent
        initialShopCopy={initialShopCopy}
        checkoutMode={checkoutMode}
        manualPaymentInstructions={manualPaymentInstructions}
        automaticTaxEnabled={automaticTaxEnabled}
        stripePublishableKey={stripePublishableKey}
        isE2e={isE2e}
        marketBootstrap={marketBootstrap}
      />
    </Suspense>
  );
}

function CheckoutPageContent({
  initialShopCopy,
  checkoutMode = 'stripe',
  manualPaymentInstructions = '',
  automaticTaxEnabled = false,
  stripePublishableKey = '',
  isE2e = false,
  marketBootstrap = null,
}: CheckoutPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();
  const analytics = useAnalytics();
  const { state, getItemKey, closeCart, restoreCart } = useCart();
  const isMarketPickup = Boolean(marketBootstrap);
  const [marketItems, setMarketItems] = useState<CartItem[]>(() =>
    marketBootstrap
      ? marketBootstrap.items.map(({ product, quantity }) => ({
          product,
          quantity,
          totalPrice: product.price,
          addedAt: Date.now(),
        }))
      : [],
  );
  const [formData, setFormData] = useState<CheckoutFormData>({
    email: '',
    firstName: '',
    lastName: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'US',
    phone: '',
    promoCode: marketBootstrap?.promoCode || '',
    isGift: false,
    giftMessage: '',
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [errors, setErrors] = useState<Partial<CheckoutFormData>>({});
  const [submitError, setSubmitError] = useState('');
  const [shopCopy] = useState(() => ({
    ...DEFAULT_SHOP_PAGE,
    ...(initialShopCopy || {}),
  }));
  const isManualCheckout = checkoutMode === 'manual';
  const checkoutSteps = useMemo<Array<{ id: CheckoutStep; label: string }>>(() => (
    isMarketPickup
      ? [
          { id: 'contact', label: 'Receipt' },
          { id: 'review', label: isManualCheckout ? 'Review & request' : 'Pay at booth' },
        ]
      : [
          { id: 'contact', label: shopCopy.checkoutStepContact },
          { id: 'shipping', label: shopCopy.checkoutStepShipping },
          { id: 'review', label: isManualCheckout ? 'Review & request' : shopCopy.checkoutStepReview },
        ]
  ), [isManualCheckout, isMarketPickup, shopCopy.checkoutStepContact, shopCopy.checkoutStepReview, shopCopy.checkoutStepShipping]);
  const [step, setStep] = useState<CheckoutStep>('contact');
  const recoveryHandled = useRef(false);
  const checkoutTracked = useRef(false);
  const profilePrefilled = useRef(false);
  const [reviewSubmitReady, setReviewSubmitReady] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(() => Boolean(searchParams.get('recover')));
  const [promoDiscount, setPromoDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [promoStatus, setPromoStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [promoError, setPromoError] = useState('');
  const useInlineStripePayment = !isManualCheckout && !isE2e;
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [paymentLoadError, setPaymentLoadError] = useState('');
  const [paymentRetryNonce, setPaymentRetryNonce] = useState(0);
  const [liveStripeTotals, setLiveStripeTotals] = useState<{ tax: number; total: number } | null>(null);
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState<BillingAddressData>({
    name: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'US',
  });
  const [billingErrors, setBillingErrors] = useState<Partial<BillingAddressData>>({});
  const paymentMountRef = useRef<HTMLDivElement | null>(null);
  const activeStripeRef = useRef<ActiveStripeCheckout | null>(null);
  const confirmedPaymentRef = useRef(false);

  const cancelPendingCheckoutOrder = useCallback((orderId: string, token: string) => {
    void fetch('/api/checkout', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, token }),
    }).catch(() => undefined);
  }, []);

  const releaseActiveStripeCheckout = useCallback((cancelOrder: boolean) => {
    const active = activeStripeRef.current;
    activeStripeRef.current = null;
    if (active) {
      try {
        active.paymentElement.unmount();
        active.paymentElement.destroy();
      } catch {
        // Element may already be detached during navigation.
      }
      if (cancelOrder && !confirmedPaymentRef.current) {
        cancelPendingCheckoutOrder(active.orderId, active.cancelToken);
      }
    }
    setPaymentStatus('idle');
    setPaymentLoadError('');
    setLiveStripeTotals(null);
  }, [cancelPendingCheckoutOrder]);

  useEffect(() => {
    const recoverToken = searchParams.get('recover');
    if (!recoverToken || recoveryHandled.current || !state.isLoaded) {
      if (!recoverToken) setRecoveryLoading(false);
      return;
    }

    recoveryHandled.current = true;
    fetch(`/api/cart/recover?token=${encodeURIComponent(recoverToken)}`)
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data.items) && data.items.length > 0) {
          restoreCart(data.items);
        }
        if (typeof data.email === 'string' && data.email.trim()) {
          setFormData((current) => ({ ...current, email: data.email.trim() }));
        }
      })
      .catch(() => undefined)
      .finally(() => setRecoveryLoading(false));
  }, [searchParams, state.isLoaded, restoreCart]);

  // Close cart drawer when entering checkout (avoids overlay blocking the form)
  useEffect(() => {
    closeCart();
  }, [closeCart]);

  // Prefill signed-in collector details into empty fields without overwriting edits or cart recovery.
  useEffect(() => {
    if (sessionStatus !== 'authenticated' || !session?.user?.id || profilePrefilled.current) return;
    profilePrefilled.current = true;

    const sessionEmail = session.user.email?.trim() || '';
    if (sessionEmail) {
      setFormData((current) => (current.email ? current : { ...current, email: sessionEmail }));
    }

    let cancelled = false;
    fetch('/api/account/profile', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data?.profile) return;
        const { email, firstName, lastName, phone } = data.profile as {
          email?: string | null;
          firstName?: string | null;
          lastName?: string | null;
          phone?: string | null;
        };
        setFormData((current) => ({
          ...current,
          email: current.email || email?.trim() || '',
          firstName: current.firstName || firstName?.trim() || '',
          lastName: current.lastName || lastName?.trim() || '',
          phone: current.phone || phone?.trim() || '',
        }));
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [session?.user?.email, session?.user?.id, sessionStatus]);

  useEffect(() => {
    if (step !== 'review') {
      setReviewSubmitReady(false);
      return;
    }
    const timer = window.setTimeout(() => setReviewSubmitReady(true), 350);
    return () => window.clearTimeout(timer);
  }, [step]);

  const activeItems = useMemo(
    () => (isMarketPickup && marketItems.length > 0 ? marketItems : state.items),
    [isMarketPickup, marketItems, state.items],
  );

  // Calculate totals & allowed shipping countries
  const shippingPolicy = useMemo(() => allowedCheckoutCountriesForItems(activeItems), [activeItems]);
  useEffect(() => {
    if (isMarketPickup) return;
    if (shippingPolicy.countries.length > 0 && !shippingPolicy.countries.includes(formData.country as (typeof shippingPolicy.countries)[number])) {
      setFormData((prev) => ({ ...prev, country: shippingPolicy.countries[0] }));
    }
  }, [isMarketPickup, shippingPolicy.countries, formData.country]);

  const subtotal = useMemo(
    () => activeItems.reduce((sum, item) => sum + cartItemLineTotal(item), 0),
    [activeItems],
  );
  const discountAmount = promoDiscount?.amount ?? 0;
  const shipping = isMarketPickup
    ? 0
    : activeItems.reduce((sum, item) => {
        return sum + (calculateItemShipping(item.product, formData.country) * item.quantity);
      }, 0);
  const marketTaxRate = isMarketPickup && !automaticTaxEnabled ? (marketBootstrap?.salesTaxRate ?? 0) : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const marketTax = marketTaxRate > 0 ? Math.round(discountedSubtotal * (marketTaxRate / 100) * 100) / 100 : 0;
  const total = discountedSubtotal + shipping + marketTax;

  const updateMarketItemQuantity = (productId: string, delta: number) => {
    setMarketItems((current) =>
      current.map((item) => {
        if (item.product.id !== productId) return item;
        const nextQty = Math.max(1, Math.min(20, item.quantity + delta));
        return { ...item, quantity: nextQty, totalPrice: item.product.price };
      }),
    );
    if (step === 'review') {
      releaseActiveStripeCheckout(true);
      setStep('contact');
    }
  };

  const validatePromoCode = useCallback(async (
    code: string,
    currentSubtotal: number,
    options?: { silentOnInvalid?: boolean },
  ) => {
    const trimmed = code.trim();
    if (!trimmed) {
      setPromoDiscount(null);
      setPromoError('');
      setPromoStatus('idle');
      return;
    }
    setPromoStatus('checking');
    setPromoError('');
    try {
      const response = await fetch('/api/checkout/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promoCode: trimmed, subtotal: currentSubtotal }),
      });
      const data = await response.json();
      if (!response.ok || !data.valid) {
        setPromoDiscount(null);
        if (options?.silentOnInvalid) {
          setPromoStatus('idle');
          setPromoError('');
          setFormData((prev) => ({ ...prev, promoCode: '' }));
        } else {
          setPromoStatus('invalid');
          setPromoError(data.error || 'Invalid promo code');
        }
        return;
      }
      setPromoDiscount({ code: data.code, amount: Number(data.amount) || 0 });
      setPromoStatus('valid');
      setPromoError('');
    } catch {
      setPromoDiscount(null);
      if (options?.silentOnInvalid) {
        setPromoStatus('idle');
        setPromoError('');
        setFormData((prev) => ({ ...prev, promoCode: '' }));
      } else {
        setPromoStatus('invalid');
        setPromoError('Could not validate promo code');
      }
    }
  }, []);

  const autoAppliedMarketPromoRef = useRef(false);
  useEffect(() => {
    if (autoAppliedMarketPromoRef.current) return;
    const code = marketBootstrap?.promoCode?.trim();
    if (isMarketPickup && code && subtotal > 0) {
      autoAppliedMarketPromoRef.current = true;
      void validatePromoCode(code, subtotal, { silentOnInvalid: true });
    }
  }, [isMarketPickup, marketBootstrap?.promoCode, subtotal, validatePromoCode]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'promoCode') {
      setPromoDiscount(null);
      setPromoError('');
      setPromoStatus('idle');
    }
    // Clear error when user starts typing
    if (errors[name as keyof CheckoutFormData]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<CheckoutFormData> = {};

    if (!formData.email) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Email is invalid';

    if (!isMarketPickup) {
      if (!formData.firstName) newErrors.firstName = 'First name is required';
      if (!formData.lastName) newErrors.lastName = 'Last name is required';
      if (!formData.address) newErrors.address = 'Address is required';
      if (!formData.city) newErrors.city = 'City is required';
      if (!formData.state) newErrors.state = 'State is required';
      if (!formData.postalCode) newErrors.postalCode = 'Postal code is required';
      if (!formData.phone) newErrors.phone = 'Phone number is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateContactStep = (): boolean => {
    const newErrors: Partial<CheckoutFormData> = {};
    if (!formData.email) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Email is invalid';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const isValidCheckoutEmail = (email: string): boolean => Boolean(email.trim()) && /\S+@\S+\.\S+/.test(email);

  const trackCheckoutRecovery = useCallback(async (email: string) => {
    if (checkoutTracked.current || state.items.length === 0 || !isValidCheckoutEmail(email)) {
      return;
    }
    checkoutTracked.current = true;

    let recoveryPath: string | undefined;
    try {
      const recoveryResponse = await fetch('/api/cart/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: state.items, email }),
      });
      const recoveryData = await recoveryResponse.json();
      if (recoveryResponse.ok && typeof recoveryData.recoveryPath === 'string') {
        recoveryPath = recoveryData.recoveryPath;
      }
    } catch {
      // Recovery link creation must not block checkout.
    }

    analytics.trackBeginCheckout(
      state.items.map((item) => ({
        item_id: item.product.id,
        item_name: item.product.title,
        price: item.totalPrice,
        quantity: item.quantity,
        currency: item.product.currency,
      })),
      total,
      { email, recovery_path: recoveryPath },
    );
  }, [analytics, state.items, total]);

  const handleContactEmailBlur = () => {
    if (step !== 'contact') return;
    void trackCheckoutRecovery(formData.email);
  };

  const validateShippingStep = (): boolean => {
    const newErrors: Partial<CheckoutFormData> = {};
    if (!formData.firstName) newErrors.firstName = 'First name is required';
    if (!formData.lastName) newErrors.lastName = 'Last name is required';
    if (!formData.address) newErrors.address = 'Address is required';
    if (!formData.city) newErrors.city = 'City is required';
    if (!formData.state) newErrors.state = 'State is required';
    if (!formData.postalCode) newErrors.postalCode = 'Postal code is required';
    if (!formData.phone) newErrors.phone = 'Phone number is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const scrollStepIntoView = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToNextStep = () => {
    setSubmitError('');
    if (step === 'contact' && validateContactStep()) {
      void trackCheckoutRecovery(formData.email);
      if (isMarketPickup) {
        setReviewSubmitReady(false);
        setStep('review');
      } else {
        setStep('shipping');
      }
      scrollStepIntoView();
      return;
    }
    if (step === 'shipping' && validateShippingStep()) {
      setReviewSubmitReady(false);
      setStep('review');
      scrollStepIntoView();
    }
  };

  const goToPreviousStep = () => {
    setSubmitError('');
    if (step === 'review') {
      releaseActiveStripeCheckout(true);
      setStep(isMarketPickup ? 'contact' : 'shipping');
      scrollStepIntoView();
    } else if (step === 'shipping') {
      setStep('contact');
      scrollStepIntoView();
    }
  };

  const editStepFromReview = (target: 'contact' | 'shipping') => {
    setSubmitError('');
    releaseActiveStripeCheckout(true);
    setStep(target);
    scrollStepIntoView();
  };

  const handleBillingChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setBillingAddress((prev) => ({ ...prev, [name]: value }));
    if (billingErrors[name as keyof BillingAddressData]) {
      setBillingErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validateBillingAddress = (): boolean => {
    if (billingSameAsShipping) {
      setBillingErrors({});
      return true;
    }
    const nextErrors: Partial<BillingAddressData> = {};
    if (!billingAddress.name.trim()) nextErrors.name = 'Name on card is required';
    if (!billingAddress.address.trim()) nextErrors.address = 'Billing address is required';
    if (!billingAddress.city.trim()) nextErrors.city = 'City is required';
    if (!billingAddress.state.trim()) nextErrors.state = 'State is required';
    if (!billingAddress.postalCode.trim()) nextErrors.postalCode = 'Postal code is required';
    if (!billingAddress.country.trim()) nextErrors.country = 'Country is required';
    setBillingErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  // Mount Stripe's inline Payment Element on Step 3 so customer details carry over with zero re-entry.
  useEffect(() => {
    if (step !== 'review' || !useInlineStripePayment) {
      return;
    }

    if (formData.promoCode.trim() && !promoDiscount) {
      setPaymentStatus('error');
      setPaymentLoadError('Apply your promo code on the contact step, or clear it before paying.');
      return;
    }

    let cancelled = false;
    confirmedPaymentRef.current = false;
    setPaymentStatus('loading');
    setPaymentLoadError('');
    setLiveStripeTotals(null);

    const initInlinePayment = async () => {
      let createdOrderId: string | null = null;
      let createdCancelToken: string | null = null;

      try {
        const response = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: activeItems,
            customerInfo: formData,
            promoCode: formData.promoCode,
            giftMessage: formData.isGift ? formData.giftMessage.trim() || undefined : undefined,
            fulfillmentMode: isMarketPickup ? 'pickup' : 'shipping',
            marketEventSlug: marketBootstrap?.eventSlug || undefined,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || 'Failed to initialize payment');
        }

        const { sessionId, clientSecret, orderId, cancelToken } = payload as {
          sessionId?: string;
          clientSecret?: string | null;
          orderId?: string;
          cancelToken?: string;
        };

        if (orderId && cancelToken) {
          createdOrderId = orderId;
          createdCancelToken = cancelToken;
        }

        if (cancelled) {
          if (createdOrderId && createdCancelToken) {
            cancelPendingCheckoutOrder(createdOrderId, createdCancelToken);
          }
          return;
        }

        if (!sessionId || !clientSecret || !orderId || !cancelToken) {
          throw new Error('Payment session could not be initialized. Please try again.');
        }

        let publishableKey = stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';
        if (!publishableKey) {
          const configResponse = await fetch('/api/config/public');
          const publicConfig = await configResponse.json();
          publishableKey = publicConfig.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';
        }
        if (!publishableKey) {
          throw new Error('Stripe publishable key is not configured');
        }

        const stripe = await loadStripe(publishableKey);
        if (!stripe) {
          throw new Error('Could not load Stripe payment form. Please check your connection and try again.');
        }

        const checkout = await stripe.initCheckout({
          fetchClientSecret: () => Promise.resolve(clientSecret),
          elementsOptions: {
            appearance: {
              theme: 'stripe',
              variables: {
                borderRadius: '8px',
                fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              },
            },
          },
        });

        if (cancelled) {
          cancelPendingCheckoutOrder(orderId, cancelToken);
          return;
        }

        const syncTotals = () => {
          const currentSession = checkout.session();
          if (currentSession?.total) {
            setLiveStripeTotals({
              tax: currentSession.total.taxExclusive.minorUnitsAmount / 100,
              total: currentSession.total.total.minorUnitsAmount / 100,
            });
          }
        };
        syncTotals();
        checkout.on('change', syncTotals);

        const paymentElement = checkout.createPaymentElement({
          layout: 'tabs',
          fields: {
            billingDetails: isMarketPickup
              ? { email: 'never', phone: 'never' }
              : 'never',
          },
        });

        if (!paymentMountRef.current) {
          paymentElement.destroy();
          cancelPendingCheckoutOrder(orderId, cancelToken);
          return;
        }

        paymentElement.on('ready', () => {
          if (!cancelled) {
            setPaymentStatus('ready');
          }
        });
        paymentElement.on('loaderror', (event) => {
          if (!cancelled) {
            setPaymentStatus('error');
            setPaymentLoadError(event.error?.message || 'Could not load payment form.');
          }
        });

        paymentElement.mount(paymentMountRef.current);
        activeStripeRef.current = {
          sessionId,
          orderId,
          cancelToken,
          checkout,
          paymentElement,
        };
      } catch (error) {
        if (cancelled) {
          if (createdOrderId && createdCancelToken) {
            cancelPendingCheckoutOrder(createdOrderId, createdCancelToken);
          }
          return;
        }
        console.error('Inline Stripe checkout init error:', error);
        setPaymentStatus('error');
        setPaymentLoadError(error instanceof Error ? error.message : 'Could not load payment form. Please try again.');
      }
    };

    void initInlinePayment();

    return () => {
      cancelled = true;
      releaseActiveStripeCheckout(true);
    };
    // Intentionally initialize once per entry into review (or explicit retry); editing form fields navigates off review first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, useInlineStripePayment, paymentRetryNonce]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (step !== 'review') return;
    if (!reviewSubmitReady) return;
    if (!validateForm()) return;
    if (formData.promoCode.trim() && !promoDiscount) {
      setSubmitError('Apply your promo code on the contact step, or clear it before paying.');
      return;
    }

    if (useInlineStripePayment) {
      if (!isMarketPickup && !validateBillingAddress()) return;
      const active = activeStripeRef.current;
      if (!active || paymentStatus !== 'ready') {
        setSubmitError('Payment form is still loading. Please wait a moment and try again.');
        return;
      }

      setIsProcessing(true);
      try {
        const result = isMarketPickup
          ? await active.checkout.confirm({ redirect: 'if_required' })
          : await active.checkout.confirm({
              billingAddress: billingSameAsShipping
                ? {
                    name: `${formData.firstName} ${formData.lastName}`.trim(),
                    address: {
                      line1: formData.address.trim(),
                      city: formData.city.trim(),
                      state: formData.state.trim(),
                      postal_code: formData.postalCode.trim(),
                      country: formData.country.trim().toUpperCase(),
                    },
                  }
                : {
                    name: billingAddress.name.trim(),
                    address: {
                      line1: billingAddress.address.trim(),
                      city: billingAddress.city.trim(),
                      state: billingAddress.state.trim(),
                      postal_code: billingAddress.postalCode.trim(),
                      country: billingAddress.country.trim().toUpperCase(),
                    },
                  },
              redirect: 'if_required',
            });

        if (result.type === 'error') {
          setSubmitError(result.error.message || 'Payment could not be completed. Please check your card details and try again.');
          return;
        }

        confirmedPaymentRef.current = true;
        router.push(`/checkout/success?session_id=${encodeURIComponent(active.sessionId)}`);
      } catch (error) {
        console.error('Stripe confirmation error:', error);
        setSubmitError(error instanceof Error ? error.message : 'Payment could not be completed. Please try again.');
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    setIsProcessing(true);

    try {
      // Create checkout session (Manual mode or Playwright E2E)
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: activeItems,
          customerInfo: formData,
          promoCode: formData.promoCode,
          giftMessage: formData.isGift ? formData.giftMessage.trim() || undefined : undefined,
          fulfillmentMode: isMarketPickup ? 'pickup' : 'shipping',
          marketEventSlug: marketBootstrap?.eventSlug || undefined,
        }),
      });

      const payload = await response.json();
      const { sessionId, error, e2e, manualRequest, orderId, accessToken } = payload;
      if (!response.ok) {
        throw new Error(error || 'Failed to create checkout session');
      }

      if (manualRequest && orderId && accessToken) {
        router.push(`/checkout/success?order=${encodeURIComponent(orderId)}&t=${encodeURIComponent(accessToken)}`);
        return;
      }

      if (!sessionId) {
        throw new Error(error || 'Failed to create checkout session');
      }

      if (e2e || (typeof sessionId === 'string' && sessionId.startsWith(E2E_CHECKOUT_SESSION_PREFIX))) {
        router.push(`/checkout/success?session_id=${encodeURIComponent(sessionId)}`);
        return;
      }
    } catch (error) {
      console.error('Checkout error:', error);
      setSubmitError(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!state.isLoaded || recoveryLoading) {
    return (
      <div className="min-h-screen bg-neutral-50 py-12">
        <div className="mx-auto max-w-3xl px-4 text-center text-neutral-600">
          {recoveryLoading ? 'Restoring your cart…' : 'Loading checkout…'}
        </div>
      </div>
    );
  }

  if (activeItems.length === 0) {
    return (
      <div className="min-h-screen bg-neutral-50 py-12">
        <div className="mx-auto max-w-lg px-4 text-center">
          <h1 className="text-2xl font-semibold text-gray-900">Your cart is empty</h1>
          <p className="mt-2 text-sm text-gray-600">
            Add a work from the shop before checking out.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/shop" className="btn-primary px-5 py-2.5 text-sm font-medium">
              Browse shop
            </Link>
            <Link href="/portfolio" className="btn-primary-outline px-5 py-2.5 text-sm font-medium">
              View portfolio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const displayedTotal = liveStripeTotals ? liveStripeTotals.total : total;

  const orderSummary = (
    <div className="bg-surface rounded-lg shadow-sm border border-gray-200 p-6">
      {isMarketPickup && (
        <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          In-person market pickup{marketBootstrap?.eventName ? ` at ${marketBootstrap.eventName}` : ''}. No shipping address required.
        </div>
      )}
      <div className="space-y-4 mb-6">
        {activeItems.map((item) => {
          const itemKey = getItemKey(item.product.id, item.variant);
          const variantLabel = formatCartItemVariant(item.variant);
          return (
            <div key={itemKey} className="flex gap-4">
              <div className="relative w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                <ProductImage
                  product={item.product}
                  fill
                  className="object-cover"
                  sizes="64px"
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-gray-900 truncate">{item.product.title}</h3>
                <p className="text-sm text-gray-500">{item.product.medium}</p>
                {variantLabel && <p className="text-sm text-gray-500">{variantLabel}</p>}
                {isMarketPickup && marketItems.length > 0 ? (
                  <div className="mt-1 inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateMarketItemQuantity(item.product.id, -1)}
                      disabled={item.quantity <= 1}
                      aria-label={`Decrease quantity for ${item.product.title}`}
                      className="flex h-6 w-6 items-center justify-center rounded border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="text-sm font-medium text-gray-900">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateMarketItemQuantity(item.product.id, 1)}
                      aria-label={`Increase quantity for ${item.product.title}`}
                      className="flex h-6 w-6 items-center justify-center rounded border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                )}
              </div>
              <div className="text-right">
                <p className="font-medium text-gray-900">{formatPrice(cartItemLineTotal(item))}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-gray-200 pt-6 space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Subtotal</span>
          <span className="text-gray-900">{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Shipping</span>
          <span className="text-gray-900">
            {isMarketPickup ? 'In-person pickup ($0.00)' : shippingPolicy.isPickupOnly ? 'Local pickup' : shipping <= 0 ? 'Free' : formatPrice(shipping)}
          </span>
        </div>
        {promoDiscount && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Promo ({promoDiscount.code})</span>
            <span className="text-gray-900">−{formatPrice(promoDiscount.amount)}</span>
          </div>
        )}
        {marketTax > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Sales tax ({marketTaxRate}%)</span>
            <span className="text-gray-900">{formatPrice(marketTax)}</span>
          </div>
        )}
        {!isManualCheckout && automaticTaxEnabled && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Tax</span>
            <span className="text-gray-900">
              {liveStripeTotals ? formatPrice(liveStripeTotals.tax) : 'Calculated at payment'}
            </span>
          </div>
        )}
        <div className="border-t border-gray-200 pt-2 flex justify-between font-semibold text-lg">
          <span>{!isManualCheckout && automaticTaxEnabled && !liveStripeTotals ? 'Estimated total' : 'Total'}</span>
          <span>{formatPrice(displayedTotal)}</span>
        </div>
        {!isManualCheckout && automaticTaxEnabled && !liveStripeTotals && (
          <p className="text-xs text-gray-500 pt-1">Final tax is calculated securely at payment.</p>
        )}
        <p className="text-xs text-gray-500 pt-2 border-t border-gray-100">
          <Link
            href="/shipping-returns"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline underline-offset-4"
          >
            Shipping, returns &amp; refunds policy ↗
          </Link>
        </p>
      </div>
    </div>
  );

  return (
    <div className="relative group min-h-screen bg-surface-muted py-6 md:py-12">
      <CmsEditAnchor targetKey="shop:checkout" />
      <div className="max-w-7xl mx-auto page-x">
        <div className="text-center mb-6 md:mb-10">
          <h1 className="text-3xl font-bold text-gray-900 mb-3">
            {isMarketPickup ? 'Pay at the Booth' : shopCopy.checkoutPageTitle}
          </h1>
          <p className="text-gray-600">
            {isMarketPickup
              ? `In-person pickup${marketBootstrap?.eventName ? ` at ${marketBootstrap.eventName}` : ''}. No shipping address required.`
              : shopCopy.checkoutPageSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
          <div className="order-1 lg:order-none">
            <details className="lg:hidden mb-6 rounded-lg border border-gray-200 bg-surface" open={isMarketPickup}>
              <summary className="cursor-pointer list-none px-4 py-3 font-medium text-gray-900 flex items-center justify-between">
                <span>Order summary</span>
                <span>{formatPrice(displayedTotal)}</span>
              </summary>
              <div className="px-4 pb-4">{orderSummary}</div>
            </details>

            <div className="hidden lg:block">
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Order Summary</h2>
              {orderSummary}
            </div>
          </div>

          <div className="order-2 lg:order-none">
            <div className="mb-6 flex items-center gap-3">
              {checkoutSteps.map((entry, index) => {
                const activeIndex = checkoutSteps.findIndex((item) => item.id === step);
                const isComplete = index < activeIndex;
                const isCurrent = entry.id === step;
                const hasConnector = index < checkoutSteps.length - 1;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center gap-2.5 min-w-0 ${hasConnector ? 'flex-1' : 'shrink-0'}`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                        isCurrent
                          ? 'bg-primary text-white'
                          : isComplete
                            ? 'bg-primary/15 text-primary'
                            : 'bg-gray-200/90 text-gray-700'
                      }`}
                    >
                      {index + 1}
                    </div>
                    <span className={`text-sm whitespace-nowrap ${isCurrent ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>
                      {entry.label}
                    </span>
                    {hasConnector && (
                      <div
                        aria-hidden="true"
                        className={`hidden sm:block h-px flex-1 ${isComplete ? 'bg-primary/60' : 'bg-gray-400/55'}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <h2 className="text-xl font-semibold text-gray-900 mb-6">
              {step === 'contact'
                ? (isMarketPickup ? 'Receipt Email' : 'Contact Information')
                : step === 'shipping'
                  ? 'Shipping Information'
                  : isManualCheckout
                    ? 'Review & Request'
                    : isMarketPickup
                      ? 'Pay at Booth'
                      : 'Review & Pay'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              {submitError && (
                <div data-testid="checkout-error" role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  {submitError}
                </div>
              )}

              <div className="bg-surface rounded-lg shadow-sm border border-gray-200 p-6">
                {step === 'contact' && (
                <>
                <div className="mb-6">
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    {isMarketPickup ? 'Email Address (for your receipt)' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    onBlur={handleContactEmailBlur}
                    className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                      errors.email ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="you@example.com"
                  />
                  {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
                </div>

                {isMarketPickup && (
                  <div className="mb-6">
                    <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
                      Your Name (optional)
                    </label>
                    <input
                      type="text"
                      id="firstName"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleInputChange}
                      placeholder="Optional"
                      className="w-full px-3 py-2 border border-gray-300 rounded-input focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="promoCode" className="block text-sm font-medium text-gray-700 mb-1">
                    Promo Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      id="promoCode"
                      name="promoCode"
                      value={formData.promoCode}
                      onChange={handleInputChange}
                      onBlur={() => {
                        if (formData.promoCode.trim()) {
                          void validatePromoCode(formData.promoCode, subtotal);
                        }
                      }}
                      className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary uppercase ${
                        promoStatus === 'invalid' ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Optional"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => void validatePromoCode(formData.promoCode, subtotal)}
                      disabled={!formData.promoCode.trim() || promoStatus === 'checking'}
                      className="shrink-0 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      {promoStatus === 'checking' ? 'Checking…' : 'Apply'}
                    </button>
                  </div>
                  {promoStatus === 'valid' && promoDiscount && (
                    <p className="mt-1 text-xs text-green-700">
                      {promoDiscount.code} saves {formatPrice(promoDiscount.amount)}
                    </p>
                  )}
                  {promoError && <p className="mt-1 text-xs text-red-600">{promoError}</p>}
                </div>
                </>
                )}

                {step === 'shipping' && (
                <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <div>
                    <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
                      First Name
                    </label>
                    <input
                      type="text"
                      id="firstName"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                        errors.firstName ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                    {errors.firstName && <p className="text-red-500 text-sm mt-1">{errors.firstName}</p>}
                  </div>
                  <div>
                    <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      id="lastName"
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                        errors.lastName ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                    {errors.lastName && <p className="text-red-500 text-sm mt-1">{errors.lastName}</p>}
                  </div>
                </div>

                {/* Address */}
                <div className="space-y-4">
                  <div>
                    <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      id="address"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                        errors.address ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                    {errors.address && <p className="text-red-500 text-sm mt-1">{errors.address}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        id="city"
                        name="city"
                        value={formData.city}
                        onChange={handleInputChange}
                        className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                          errors.city ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.city && <p className="text-red-500 text-sm mt-1">{errors.city}</p>}
                    </div>
                    <div>
                      <label htmlFor="state" className="block text-sm font-medium text-gray-700 mb-1">
                        State
                      </label>
                      <input
                        type="text"
                        id="state"
                        name="state"
                        value={formData.state}
                        onChange={handleInputChange}
                        className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                          errors.state ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.state && <p className="text-red-500 text-sm mt-1">{errors.state}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="postalCode" className="block text-sm font-medium text-gray-700 mb-1">
                        Postal Code
                      </label>
                      <input
                        type="text"
                        id="postalCode"
                        name="postalCode"
                        value={formData.postalCode}
                        onChange={handleInputChange}
                        className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                          errors.postalCode ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.postalCode && <p className="text-red-500 text-sm mt-1">{errors.postalCode}</p>}
                    </div>
                    <div>
                      <label htmlFor="country" className="block text-sm font-medium text-gray-700 mb-1">
                        Country
                      </label>
                      <select
                        id="country"
                        name="country"
                        value={formData.country}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-input focus:ring-2 focus:ring-primary focus:border-primary"
                      >
                        {shippingPolicy.countries.map((code) => (
                          <option key={code} value={code}>{CHECKOUT_COUNTRY_LABELS[code]}</option>
                        ))}
                      </select>
                      {shippingPolicy.isPickupOnly ? (
                        <p className="mt-1 text-xs text-gray-500">Local pickup. No shipping will be charged.</p>
                      ) : shippingPolicy.countries.length === 1 && shippingPolicy.countries[0] === 'US' ? (
                        <p className="mt-1 text-xs text-gray-500">US shipping only for items in your cart.</p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-input focus:ring-2 focus:ring-primary focus:border-primary ${
                        errors.phone ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                    {errors.phone && <p className="text-red-500 text-sm mt-1">{errors.phone}</p>}
                  </div>

                  <div className="rounded-lg border border-gray-200 bg-surface-muted p-4 space-y-3">
                    <label className="flex items-start gap-3 cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={formData.isGift}
                        onChange={(event) => setFormData((current) => ({
                          ...current,
                          isGift: event.target.checked,
                          giftMessage: event.target.checked ? current.giftMessage : '',
                        }))}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
                      />
                      <span>
                        <span className="block font-medium text-gray-900">This is a gift</span>
                        <span className="block text-gray-600">Include a note for the studio to print with the package.</span>
                      </span>
                    </label>
                    {formData.isGift && (
                      <div>
                        <label htmlFor="giftMessage" className="block text-sm font-medium text-gray-700 mb-1">
                          Gift message (optional)
                        </label>
                        <textarea
                          id="giftMessage"
                          name="giftMessage"
                          rows={3}
                          maxLength={500}
                          value={formData.giftMessage}
                          onChange={handleInputChange}
                          placeholder="A short note for the recipient…"
                          className="w-full rounded-input border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>
                    )}
                  </div>
                </div>
                </>
                )}

                {step === 'review' && (
                <div className="space-y-5 text-sm text-gray-700">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-gray-200">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-gray-900">Contact</p>
                        <button
                          type="button"
                          onClick={() => editStepFromReview('contact')}
                          className="text-xs font-medium text-gray-600 underline underline-offset-2 hover:text-gray-900"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="mt-1 break-all">{formData.email}</p>
                      {promoDiscount
                        ? <p className="text-green-700">Promo: {promoDiscount.code} (−{formatPrice(promoDiscount.amount)})</p>
                        : formData.promoCode.trim()
                          ? <p className="text-amber-700">Promo entered. Apply it on the contact step before paying</p>
                          : null}
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-gray-900">{isMarketPickup ? 'Pickup' : 'Ship to'}</p>
                        {!isMarketPickup && (
                          <button
                            type="button"
                            onClick={() => editStepFromReview('shipping')}
                            className="text-xs font-medium text-gray-600 underline underline-offset-2 hover:text-gray-900"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                      {isMarketPickup ? (
                        <p className="mt-1">
                          In-person pickup{marketBootstrap?.eventName ? ` at ${marketBootstrap.eventName}` : ' at the booth'}
                        </p>
                      ) : (
                        <>
                          <p className="mt-1">{formData.firstName} {formData.lastName}</p>
                          <p>{formData.address}</p>
                          <p>{formData.city}, {formData.state} {formData.postalCode}</p>
                          <p>{formData.country} · {formData.phone}</p>
                          {formData.isGift && (
                            <p className="mt-1 text-xs text-gray-500">
                              Gift order{formData.giftMessage.trim() ? `: “${formData.giftMessage.trim()}”` : ''}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {isManualCheckout ? (
                    <div className="rounded-lg border border-gray-200 bg-surface-muted/60 p-3.5 text-sm text-gray-700">
                      <p className="font-medium text-gray-900">Direct studio payment</p>
                      <p className="mt-1 text-gray-600">{manualPaymentInstructions}</p>
                    </div>
                  ) : useInlineStripePayment ? (
                    <div className="space-y-4">
                      <div>
                        <p className="font-medium text-gray-900">{isMarketPickup ? 'Payment' : 'Card details'}</p>
                        <p className="mt-0.5 text-xs text-gray-600">
                          {isMarketPickup
                            ? 'Pay with Apple Pay, Google Pay, or card. No shipping address needed.'
                            : 'Your contact, shipping, and billing details carry over automatically. Just enter your card to pay.'}
                        </p>
                      </div>

                      {paymentStatus === 'error' ? (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-3">
                          <p>{paymentLoadError || 'Could not load the payment form.'}</p>
                          <button
                            type="button"
                            onClick={() => setPaymentRetryNonce((n) => n + 1)}
                            className="inline-flex items-center rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50"
                          >
                            Retry payment form
                          </button>
                        </div>
                      ) : (
                        <div className="relative min-h-[120px]">
                          {paymentStatus !== 'ready' && (
                            <div className="flex items-center gap-2 py-6 text-sm text-gray-500">
                              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-700" aria-hidden="true" />
                              Loading secure payment form…
                            </div>
                          )}
                          <div
                            ref={paymentMountRef}
                            data-testid="stripe-payment-element"
                            className={paymentStatus === 'ready' ? 'block' : 'sr-only'}
                          />
                        </div>
                      )}

                      {!isMarketPickup && (
                      <div className="pt-2 border-t border-gray-100 space-y-3">
                        <label className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-700">
                          <input
                            type="checkbox"
                            checked={billingSameAsShipping}
                            onChange={(event) => {
                              const same = event.target.checked;
                              setBillingSameAsShipping(same);
                              setBillingErrors({});
                              if (!same && !billingAddress.address) {
                                setBillingAddress({
                                  name: `${formData.firstName} ${formData.lastName}`.trim(),
                                  address: formData.address,
                                  city: formData.city,
                                  state: formData.state,
                                  postalCode: formData.postalCode,
                                  country: formData.country,
                                });
                              }
                            }}
                            className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
                          />
                          <span>Billing address same as shipping</span>
                        </label>

                        {!billingSameAsShipping && (
                          <div className="space-y-3 rounded-lg border border-gray-200 bg-surface-muted/50 p-4">
                            <div>
                              <label htmlFor="billing-name" className="block text-xs font-medium text-gray-700 mb-1">
                                Full Name on Card
                              </label>
                              <input
                                id="billing-name"
                                name="name"
                                type="text"
                                value={billingAddress.name}
                                onChange={handleBillingChange}
                                className={`w-full px-3 py-2 border rounded-input text-sm focus:ring-2 focus:ring-primary focus:border-primary ${
                                  billingErrors.name ? 'border-red-500' : 'border-gray-300'
                                }`}
                              />
                              {billingErrors.name && <p className="text-red-500 text-xs mt-1">{billingErrors.name}</p>}
                            </div>
                            <div>
                              <label htmlFor="billing-address" className="block text-xs font-medium text-gray-700 mb-1">
                                Billing Street Address
                              </label>
                              <input
                                id="billing-address"
                                name="address"
                                type="text"
                                value={billingAddress.address}
                                onChange={handleBillingChange}
                                className={`w-full px-3 py-2 border rounded-input text-sm focus:ring-2 focus:ring-primary focus:border-primary ${
                                  billingErrors.address ? 'border-red-500' : 'border-gray-300'
                                }`}
                              />
                              {billingErrors.address && <p className="text-red-500 text-xs mt-1">{billingErrors.address}</p>}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="billing-city" className="block text-xs font-medium text-gray-700 mb-1">
                                  City
                                </label>
                                <input
                                  id="billing-city"
                                  name="city"
                                  type="text"
                                  value={billingAddress.city}
                                  onChange={handleBillingChange}
                                  className={`w-full px-3 py-2 border rounded-input text-sm focus:ring-2 focus:ring-primary focus:border-primary ${
                                    billingErrors.city ? 'border-red-500' : 'border-gray-300'
                                  }`}
                                />
                                {billingErrors.city && <p className="text-red-500 text-xs mt-1">{billingErrors.city}</p>}
                              </div>
                              <div>
                                <label htmlFor="billing-state" className="block text-xs font-medium text-gray-700 mb-1">
                                  State / Province
                                </label>
                                <input
                                  id="billing-state"
                                  name="state"
                                  type="text"
                                  value={billingAddress.state}
                                  onChange={handleBillingChange}
                                  className={`w-full px-3 py-2 border rounded-input text-sm focus:ring-2 focus:ring-primary focus:border-primary ${
                                    billingErrors.state ? 'border-red-500' : 'border-gray-300'
                                  }`}
                                />
                                {billingErrors.state && <p className="text-red-500 text-xs mt-1">{billingErrors.state}</p>}
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="billing-postalCode" className="block text-xs font-medium text-gray-700 mb-1">
                                  Postal Code
                                </label>
                                <input
                                  id="billing-postalCode"
                                  name="postalCode"
                                  type="text"
                                  value={billingAddress.postalCode}
                                  onChange={handleBillingChange}
                                  className={`w-full px-3 py-2 border rounded-input text-sm focus:ring-2 focus:ring-primary focus:border-primary ${
                                    billingErrors.postalCode ? 'border-red-500' : 'border-gray-300'
                                  }`}
                                />
                                {billingErrors.postalCode && <p className="text-red-500 text-xs mt-1">{billingErrors.postalCode}</p>}
                              </div>
                              <div>
                                <label htmlFor="billing-country" className="block text-xs font-medium text-gray-700 mb-1">
                                  Country
                                </label>
                                <select
                                  id="billing-country"
                                  name="country"
                                  value={billingAddress.country}
                                  onChange={handleBillingChange}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-input text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                                >
                                  {Object.entries(CHECKOUT_COUNTRY_LABELS).map(([code, countryLabel]) => (
                                    <option key={code} value={code}>{countryLabel}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-600">
                      Your contact and shipping details are ready. Complete your purchase below.
                    </p>
                  )}
                </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3">
                {step !== 'contact' && (
                  <button
                    type="button"
                    onClick={goToPreviousStep}
                    className="w-full sm:w-auto px-6 py-3 rounded-button border border-gray-300 bg-surface text-gray-900 hover:bg-surface-muted transition-colors"
                  >
                    Back
                  </button>
                )}
                {step !== 'review' ? (
                  <button
                    type="button"
                    onClick={goToNextStep}
                    className="w-full sm:flex-1 btn-primary py-3 px-6"
                  >
                    {isMarketPickup ? 'Continue to payment' : 'Continue'}
                  </button>
                ) : (
              <button
                type="submit"
                data-testid="complete-order"
                disabled={isProcessing || !reviewSubmitReady || (useInlineStripePayment && paymentStatus !== 'ready')}
                className="w-full sm:flex-1 btn-primary py-4 px-6 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {isManualCheckout ? 'Sending request...' : 'Processing...'}
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    {isManualCheckout ? `Request to Purchase (${formatPrice(displayedTotal)})` : `Complete Purchase (${formatPrice(displayedTotal)})`}
                  </>
                )}
              </button>
                )}
              </div>

              {step === 'review' && !isManualCheckout && (
              <p className="text-sm text-gray-500 text-center">{shopCopy.checkoutTrustCopy}</p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}