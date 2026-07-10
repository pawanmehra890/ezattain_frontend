'use client';

import { useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';
import toast from 'react-hot-toast';

interface StripePaymentFormProps {
  onSuccess: (paymentIntentId: string) => Promise<void>;
  onCancel: () => void;
  payableAmount: number;
}

export default function StripePaymentForm({ onSuccess, onCancel, payableAmount }: StripePaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      toast.error('Stripe is not fully initialized. Please try again.');
      return;
    }

    setIsProcessing(true);

    try {
      // Confirm the payment using redirect: 'if_required' to allow handling success without leaving the page
      const result = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
      });

      if (result.error) {
        toast.error(result.error.message || 'An error occurred during payment.');
      } else if (result.paymentIntent && result.paymentIntent.status === 'succeeded') {
        toast.success('Payment succeeded!');
        await onSuccess(result.paymentIntent.id);
      } else {
        toast.error('Payment confirmation status: ' + (result.paymentIntent?.status || 'unknown'));
      }
    } catch (err: any) {
      toast.error(err.message || 'Payment failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="p-4 bg-muted/40 rounded-xl border border-border">
        <h4 className="text-sm font-semibold text-foreground mb-1">Payment Summary</h4>
        <div className="flex justify-between items-center text-sm font-medium">
          <span className="text-muted-foreground">Total Payable Amount</span>
          <span className="text-foreground text-base font-bold tabular-nums">
            ${payableAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="p-1">
        <PaymentElement
          options={{
            layout: 'tabs',
          }}
        />
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-border">
        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing}
          className="px-4 py-2 text-sm font-medium border border-border rounded-lg text-foreground bg-background hover:bg-muted transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!stripe || isProcessing}
          className="inline-flex items-center justify-center min-w-[140px] px-5 py-2 text-sm font-semibold bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] hover:opacity-90 text-white rounded-lg transition-all disabled:opacity-50 shadow-md"
        >
          {isProcessing ? (
            <div className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Processing…
            </div>
          ) : (
            'Pay & Subscribe'
          )}
        </button>
      </div>
    </form>
  );
}
