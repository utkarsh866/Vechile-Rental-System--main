import { useState } from 'react';
import { Box, Button, Typography, Alert, CircularProgress } from '@mui/material';

const SHOW_UPI_TEST_GUIDE = import.meta.env.VITE_RAZORPAY_TEST_MODE !== 'false';

const UPI_TEST_IDS = [
  {
    id: 'success',
    label: 'For success payment test:',
    vpa: 'success@razorpay',
    badge: 'Pass',
  },
  {
    id: 'failure',
    label: 'For failure test:',
    vpa: 'failure@razorpay',
    badge: 'Fail',
  },
];

const RazorpayForm = ({ onLaunchRazorpay, bookingDetails, loading, upiError }) => {
  const [copiedId, setCopiedId] = useState('');

  const handleCopy = async (id, vpa) => {
    try {
      await navigator.clipboard.writeText(vpa);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? '' : curr)), 1800);
    } catch {
      setCopiedId('');
    }
  };

  const amountText = bookingDetails?.totalAmount ? `₹${bookingDetails.totalAmount}` : '';

  return (
    <Box sx={{ maxWidth: 520, margin: 'auto' }}>
      {upiError && (
        <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
          {upiError}
        </Alert>
      )}

      <Typography variant="h5" fontWeight={700} color="#1f2937" gutterBottom>
        Complete Payment via Razorpay
      </Typography>
      <Typography variant="body2" color="#5b6472" sx={{ mb: 2 }}>
        Supports UPI, Credit/Debit Cards, Netbanking, and Wallets in one secure popup.
      </Typography>

      {SHOW_UPI_TEST_GUIDE && (
        <div className="payment-upi-guide-box">
          <div className="payment-upi-guide-head">
            <span className="payment-test-pill">Razorpay Test Mode</span>
            <span className="payment-upi-guide-note">
              Inside Razorpay, choose UPI (or Cards / Netbanking / Wallet) and test with these VPAs:
            </span>
          </div>
          <div className="payment-test-list">
            {UPI_TEST_IDS.map((item) => (
              <div key={item.id} className={`payment-test-item ${item.id}`}>
                <div className="payment-test-item-top">
                  <span>{item.label}</span>
                  <span className={`payment-test-tag ${item.id}`}>{item.badge}</span>
                </div>
                <div className="payment-test-vpa-row">
                  <code>{item.vpa}</code>
                  <button
                    type="button"
                    className="payment-copy-btn"
                    onClick={() => handleCopy(item.id, item.vpa)}
                  >
                    {copiedId === item.id ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Button
        type="button"
        variant="contained"
        color="primary"
        fullWidth
        disabled={loading}
        onClick={onLaunchRazorpay}
        sx={{ py: 1.4, fontWeight: 700, borderRadius: 2, fontSize: '1rem' }}
      >
        {loading ? (
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            <CircularProgress size={18} color="inherit" />
            <span>Opening Razorpay Checkout...</span>
          </Box>
        ) : upiError ? (
          `Retry Pay ${amountText} with Razorpay`
        ) : (
          `Pay ${amountText} with Razorpay`
        )}
      </Button>

      <Typography
        variant="caption"
        display="block"
        align="center"
        color="#6b7280"
        sx={{ mt: 1.5 }}
      >
        Secured by Razorpay · Server-verified booking confirmation
      </Typography>
    </Box>
  );
};

export default RazorpayForm;
