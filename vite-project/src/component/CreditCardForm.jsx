import { Box, TextField, Button, Typography, Alert } from '@mui/material';
import { useState } from 'react';

const CreditCardForm = ({ onPaymentComplete, onBack, bookingDetails }) => {
  const [cardNumber, setCardNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!cardNumber || !expiryDate || !cvc) {
      setError('Please fill in all fields');
      return;
    }

    if (cardNumber.replace(/\s+/g, '').length < 16) {
      setError('Please enter a valid 16-digit card number');
      return;
    }

    if (cvc.length < 3) {
      setError('Please enter a valid CVC');
      return;
    }

    setError('');
    onPaymentComplete();
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ maxWidth: 440, margin: 'auto' }}>
      <button type="button" className="payment-back-btn" onClick={onBack}>
        &larr; Change Payment Method
      </button>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Typography variant="h5" fontWeight={700} color="#1f2937" gutterBottom>
        Credit Card Payment
      </Typography>

      {bookingDetails && (
        <Typography variant="subtitle1" color="#ff4d00" fontWeight={700} gutterBottom sx={{ mb: 2 }}>
          Amount to Pay: ₹{bookingDetails.totalAmount}
        </Typography>
      )}

      <TextField
        required
        label="Card Number"
        placeholder="1234 5678 9012 3456"
        fullWidth
        margin="normal"
        value={cardNumber}
        onChange={(e) => setCardNumber(e.target.value)}
      />
      <Box sx={{ display: 'flex', gap: 2 }}>
        <TextField
          required
          label="Expiry Date (MM/YY)"
          placeholder="12/28"
          fullWidth
          margin="normal"
          value={expiryDate}
          onChange={(e) => setExpiryDate(e.target.value)}
        />
        <TextField
          required
          label="CVC"
          placeholder="123"
          fullWidth
          margin="normal"
          value={cvc}
          onChange={(e) => setCvc(e.target.value)}
        />
      </Box>

      <Button
        type="submit"
        variant="contained"
        color="primary"
        fullWidth
        sx={{ mt: 2, py: 1.3, fontWeight: 700, borderRadius: 2 }}
      >
        Pay ₹{bookingDetails?.totalAmount || ''}
      </Button>
    </Box>
  );
};

export default CreditCardForm;
