import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { getOrCreateShopSessionId } from '../utils/session';
import { trackAnalytics } from '../utils/analytics';
import { v4 as uuidv4 } from 'uuid';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';
const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra Bank'];

interface SavedAddress {
  addressId: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  city: string;
  state: string;
  pinCode: string;
  label: string;
  isDefault: number;
}

export const Checkout: React.FC = () => {
  const { cart, cartSummary, cartTotal, refreshCart } = useCart();
  const { isAuthenticated, customer, token } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  const [info, setInfo] = useState({ name: '', email: '', phone: '' });
  const [address, setAddress] = useState({ line1: '', city: '', state: '', pin: '' });
  const [payment, setPayment] = useState('UPI');
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [bankName, setBankName] = useState(BANKS[0]);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    const sessionId = getOrCreateShopSessionId();
    fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}/checkout-start`, {
      method: 'POST',
      headers: { 'x-session-id': sessionId },
    }).catch(e => console.error('[Checkout] failed to notify checkout-start', e));
  }, []);

  useEffect(() => {
    if (customer) {
      setInfo(prev => ({
        name: prev.name || customer.fullName || '',
        email: prev.email || customer.email || '',
        phone: prev.phone || customer.phone || '',
      }));
    }
  }, [customer]);

  useEffect(() => {
    if (!token) return;
    fetch(`${BACKEND_URL}/api/v1/auth/addresses`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => (res.ok ? res.json() : { items: [] }))
      .then(data => {
        const list: SavedAddress[] = data.items || [];
        setSavedAddresses(list);
        const def = list.find(a => a.isDefault) || list[0];
        if (def) {
          setAddress(prev =>
            prev.line1
              ? prev
              : {
                  line1: def.addressLine1,
                  city: def.city,
                  state: def.state,
                  pin: def.pinCode,
                }
          );
        }
      })
      .catch(() => {});
  }, [token]);

  const subtotal = cartSummary.subtotal || cartTotal;
  const tax = cartSummary.tax ?? subtotal * 0.18;
  const delivery = cartSummary.deliveryFee ?? (subtotal > 499 ? 0 : 50);
  const discount = cartSummary.discount || 0;
  const finalTotal = cartSummary.total || subtotal - discount + tax + delivery;

  const validateStep1 = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (info.name.trim().length < 2) errs.name = 'Please enter your full name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email.trim())) errs.email = 'Please enter a valid email address.';
    const phoneDigits = info.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) errs.phone = 'Please enter a valid 10-digit phone number.';
    return errs;
  };

  const validateStep2 = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (address.line1.trim().length < 5) errs.line1 = 'Please enter your full street address (min 5 characters).';
    if (address.city.trim().length < 2) errs.city = 'City is required.';
    if (address.state.trim().length < 2) errs.state = 'State is required.';
    if (!/^\d{5,6}$/.test(address.pin.trim())) errs.pin = 'Please enter a valid 5 or 6 digit PIN code.';
    return errs;
  };

  const validateStep3 = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (!payment) {
      errs.payment = 'Please choose a payment method.';
      return errs;
    }
    if (payment === 'UPI' && !/^[\w.-]+@[\w.-]+$/.test(upiId.trim())) {
      errs.upiId = 'Please enter a valid UPI ID (e.g., username@okaxis).';
    }
    if (payment === 'Credit/Debit Card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (!/^\d{13,19}$/.test(digits)) errs.cardNumber = 'Please enter a valid 16-digit card number.';
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) errs.cardExpiry = 'Enter expiry as MM/YY.';
      if (!/^\d{3,4}$/.test(cardCvv.trim())) errs.cardCvv = 'Enter a valid 3 or 4 digit CVV.';
    }
    if (payment === 'Net Banking' && !bankName.trim()) {
      errs.bankName = 'Please select your bank.';
    }
    return errs;
  };

  const handleContinueFromStep1 = () => {
    const errs = validateStep1();
    setFieldErrors(errs);
    if (Object.keys(errs).length === 0) setStep(2);
  };

  const handleContinueFromStep2 = () => {
    const errs = validateStep2();
    setFieldErrors(errs);
    if (Object.keys(errs).length === 0) setStep(3);
  };

  const handleContinueFromStep3 = () => {
    const errs = validateStep3();
    setFieldErrors(errs);
    if (Object.keys(errs).length === 0) setStep(4);
  };

  const handlePlaceOrder = async () => {
    if (isSubmitting) return;
    if (cart.length === 0) {
      setCheckoutError('Your cart is empty.');
      return;
    }

    const s1Err = validateStep1();
    if (Object.keys(s1Err).length > 0) {
      setFieldErrors(s1Err);
      setCheckoutError('Please complete all required customer information fields.');
      setStep(1);
      return;
    }
    const s2Err = validateStep2();
    if (Object.keys(s2Err).length > 0) {
      setFieldErrors(s2Err);
      setCheckoutError('Please complete all required shipping address fields.');
      setStep(2);
      return;
    }
    const s3Err = validateStep3();
    if (Object.keys(s3Err).length > 0) {
      setFieldErrors(s3Err);
      setCheckoutError('Please complete your payment details.');
      setStep(3);
      return;
    }

    setIsSubmitting(true);
    setCheckoutError(null);
    trackAnalytics('CHECKOUT_SUBMITTED');

    const sessionId = getOrCreateShopSessionId();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Session-ID': sessionId,
      'Idempotency-Key': uuidv4(),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const paymentDetails =
      payment === 'UPI'
        ? { upiId: upiId.trim() }
        : payment === 'Credit/Debit Card'
          ? { cardNumber: cardNumber.replace(/\s+/g, ''), cardExpiry: cardExpiry.trim(), cardCvv: cardCvv.trim() }
          : payment === 'Net Banking'
            ? { bankName }
            : {};

    try {
      const response = await fetch(`${BACKEND_URL}/api/v1/checkout/${sessionId}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName: info.name.trim(),
          customerEmail: info.email.trim(),
          customerPhone: info.phone.trim(),
          shippingAddress: {
            line1: address.line1.trim(),
            city: address.city.trim(),
            state: address.state.trim(),
            pin: address.pin.trim(),
          },
          paymentMethod: payment,
          paymentDetails,
        }),
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.message || body.error || `Checkout failed (${response.status})`);
      }

      await refreshCart();
      navigate(`/order-success/${body.orderId}`, {
        state: { workflowExecutionId: body.workflowExecutionId },
      });
    } catch (err: any) {
      console.error('[Checkout] Error:', err);
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        setCheckoutError('Request timed out. Please try again in a moment.');
      } else {
        setCheckoutError(err.message || 'Failed to place order. Please try again.');
      }
      setIsSubmitting(false);
    }
  };

  const fieldErrorStyle: React.CSSProperties = {
    color: '#dc2626',
    fontSize: '12px',
    marginTop: '4px',
  };

  if (cart.length === 0) {
    return (
      <div className="container" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <h2>Your Cart is Empty</h2>
        <p style={{ color: '#64748b' }}>Add items to your cart before proceeding to checkout.</p>
        <Link to="/products" className="btn-primary" style={{ display: 'inline-block', marginTop: '16px' }}>
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="checkout-page container" style={{ padding: '40px 20px', maxWidth: '800px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <h1 style={{ margin: 0 }}>Checkout</h1>
        {!isAuthenticated && (
          <div style={{ fontSize: '13px', color: '#475569' }}>
            Have an account?{' '}
            <Link to="/login?redirect=/checkout" style={{ color: '#4f46e5', fontWeight: 600 }}>Sign in</Link>
            {' '}or{' '}
            <Link to="/register?redirect=/checkout" style={{ color: '#4f46e5', fontWeight: 600 }}>Create account</Link>
          </div>
        )}
      </div>

      <div className="checkout-steps" style={{ display: 'flex', gap: '10px', margin: '20px 0 30px' }}>
        {[1, 2, 3, 4].map(s => (
          <div key={s} style={{ flex: 1, height: '4px', background: step >= s ? '#4f46e5' : '#e2e8f0', borderRadius: '2px' }} />
        ))}
      </div>

      {checkoutError && (
        <div style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 16px', marginBottom: '20px' }}>
          {checkoutError}
        </div>
      )}

      <div className="step-content" style={{ background: '#fff', padding: '30px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        {step === 1 && (
          <div>
            <h2>1. Customer Information</h2>
            <p style={{ color: '#64748b', fontSize: '14px', marginTop: 0 }}>All fields marked with * are required.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '20px' }}>
              <div>
                <input
                  type="text"
                  required
                  placeholder="Full Name *"
                  value={info.name}
                  onChange={e => setInfo({ ...info, name: e.target.value })}
                  style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.name ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                />
                {fieldErrors.name && <div style={fieldErrorStyle}>{fieldErrors.name}</div>}
              </div>
              <div>
                <input
                  type="email"
                  required
                  placeholder="Email Address *"
                  value={info.email}
                  onChange={e => setInfo({ ...info, email: e.target.value })}
                  style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.email ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                />
                {fieldErrors.email && <div style={fieldErrorStyle}>{fieldErrors.email}</div>}
              </div>
              <div>
                <input
                  type="tel"
                  required
                  placeholder="10-Digit Phone Number *"
                  value={info.phone}
                  onChange={e => setInfo({ ...info, phone: e.target.value })}
                  style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.phone ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                />
                {fieldErrors.phone && <div style={fieldErrorStyle}>{fieldErrors.phone}</div>}
              </div>
              <button type="button" className="btn-primary" onClick={handleContinueFromStep1}>
                Continue to Address
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2>2. Shipping Address</h2>
            <p style={{ color: '#64748b', fontSize: '14px', marginTop: 0 }}>Enter where you would like your order delivered.</p>

            {savedAddresses.length > 0 && (
              <div style={{ marginBottom: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {savedAddresses.map(a => (
                  <button
                    key={a.addressId}
                    type="button"
                    onClick={() =>
                      setAddress({ line1: a.addressLine1, city: a.city, state: a.state, pin: a.pinCode })
                    }
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      cursor: 'pointer',
                      fontSize: '12px',
                      textAlign: 'left',
                    }}
                  >
                    <strong>{a.label}:</strong> {a.addressLine1}, {a.city} - {a.pinCode}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '15px' }}>
              <div>
                <input
                  type="text"
                  required
                  placeholder="Address Line 1 (House No, Street, Area) *"
                  value={address.line1}
                  onChange={e => setAddress({ ...address, line1: e.target.value })}
                  style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.line1 ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                />
                {fieldErrors.line1 && <div style={fieldErrorStyle}>{fieldErrors.line1}</div>}
              </div>
              <div style={{ display: 'flex', gap: '15px' }}>
                <div style={{ flex: 1 }}>
                  <input
                    type="text"
                    required
                    placeholder="City *"
                    value={address.city}
                    onChange={e => setAddress({ ...address, city: e.target.value })}
                    style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.city ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                  />
                  {fieldErrors.city && <div style={fieldErrorStyle}>{fieldErrors.city}</div>}
                </div>
                <div style={{ flex: 1 }}>
                  <input
                    type="text"
                    required
                    placeholder="State *"
                    value={address.state}
                    onChange={e => setAddress({ ...address, state: e.target.value })}
                    style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.state ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                  />
                  {fieldErrors.state && <div style={fieldErrorStyle}>{fieldErrors.state}</div>}
                </div>
                <div style={{ flex: 1 }}>
                  <input
                    type="text"
                    required
                    placeholder="PIN Code *"
                    value={address.pin}
                    onChange={e => setAddress({ ...address, pin: e.target.value })}
                    style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.pin ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                  />
                  {fieldErrors.pin && <div style={fieldErrorStyle}>{fieldErrors.pin}</div>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="button" onClick={() => { setFieldErrors({}); setStep(1); }} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '8px', cursor: 'pointer' }}>
                  Back
                </button>
                <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={handleContinueFromStep2}>
                  Continue to Payment
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2>3. Payment Method</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '20px' }}>
              {['UPI', 'Credit/Debit Card', 'Net Banking', 'Cash on Delivery'].map(m => (
                <div key={m} style={{ padding: '15px', border: payment === m ? '2px solid #4f46e5' : '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <label style={{ cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input type="radio" name="payment" checked={payment === m} onChange={() => { setPayment(m); setFieldErrors({}); }} />
                    {m}
                  </label>

                  {payment === 'UPI' && m === 'UPI' && (
                    <div style={{ marginTop: '12px' }}>
                      <input
                        type="text"
                        required
                        placeholder="Enter UPI ID (e.g., priya@okicici) *"
                        value={upiId}
                        onChange={e => setUpiId(e.target.value)}
                        style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.upiId ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                      />
                      {fieldErrors.upiId && <div style={fieldErrorStyle}>{fieldErrors.upiId}</div>}
                    </div>
                  )}

                  {payment === 'Credit/Debit Card' && m === 'Credit/Debit Card' && (
                    <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div>
                        <input
                          type="text"
                          required
                          placeholder="16-Digit Card Number *"
                          value={cardNumber}
                          onChange={e => setCardNumber(e.target.value)}
                          style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.cardNumber ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                        />
                        {fieldErrors.cardNumber && <div style={fieldErrorStyle}>{fieldErrors.cardNumber}</div>}
                      </div>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <div style={{ flex: 1 }}>
                          <input
                            type="text"
                            required
                            placeholder="Expiry MM/YY *"
                            value={cardExpiry}
                            onChange={e => setCardExpiry(e.target.value)}
                            style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.cardExpiry ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                          />
                          {fieldErrors.cardExpiry && <div style={fieldErrorStyle}>{fieldErrors.cardExpiry}</div>}
                        </div>
                        <div style={{ flex: 1 }}>
                          <input
                            type="password"
                            required
                            placeholder="CVV *"
                            maxLength={4}
                            value={cardCvv}
                            onChange={e => setCardCvv(e.target.value)}
                            style={{ width: '100%', padding: '10px', boxSizing: 'border-box', border: fieldErrors.cardCvv ? '1px solid #dc2626' : '1px solid #cbd5e1', borderRadius: '6px' }}
                          />
                          {fieldErrors.cardCvv && <div style={fieldErrorStyle}>{fieldErrors.cardCvv}</div>}
                        </div>
                      </div>
                    </div>
                  )}

                  {payment === 'Net Banking' && m === 'Net Banking' && (
                    <div style={{ marginTop: '12px' }}>
                      <select
                        value={bankName}
                        onChange={e => setBankName(e.target.value)}
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                      >
                        {BANKS.map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                      {fieldErrors.bankName && <div style={fieldErrorStyle}>{fieldErrors.bankName}</div>}
                    </div>
                  )}

                  {payment === 'Cash on Delivery' && m === 'Cash on Delivery' && (
                    <div style={{ marginTop: '8px', fontSize: '13px', color: '#64748b' }}>
                      Pay cleanly via cash or UPI when your order is delivered.
                    </div>
                  )}
                </div>
              ))}
              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => { setFieldErrors({}); setStep(2); }} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '8px', cursor: 'pointer' }}>
                  Back
                </button>
                <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={handleContinueFromStep3}>
                  Review Order
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2>4. Review & Confirm Order</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', background: '#f8fafc', padding: '16px', borderRadius: '8px', marginBottom: '20px', fontSize: '14px' }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: '4px' }}>Delivering to</div>
                <div>{info.name}</div>
                <div>{address.line1}</div>
                <div>{address.city}, {address.state} - {address.pin}</div>
                <div style={{ color: '#64748b', marginTop: '4px' }}>{info.phone} • {info.email}</div>
              </div>
              <div>
                <div style={{ fontWeight: 700, marginBottom: '4px' }}>Payment Method</div>
                <div>{payment}</div>
                {payment === 'UPI' && <div style={{ color: '#64748b' }}>{upiId}</div>}
                {payment === 'Net Banking' && <div style={{ color: '#64748b' }}>{bankName}</div>}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal ({cart.length} items)</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981' }}>
                  <span>Discount</span>
                  <span>-₹{discount.toFixed(2)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Tax (GST 18%)</span>
                <span>₹{tax.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery</span>
                <span>{delivery === 0 ? 'FREE' : `₹${delivery.toFixed(2)}`}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '12px', fontSize: '20px', fontWeight: 'bold' }}>
                <span>Total</span>
                <span>₹{finalTotal.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" onClick={() => setStep(3)} disabled={isSubmitting} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '8px', cursor: 'pointer' }}>
                Back
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1, padding: '14px', fontSize: '16px', fontWeight: 'bold' }}
                onClick={handlePlaceOrder}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Placing Order...' : 'Place Order'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
