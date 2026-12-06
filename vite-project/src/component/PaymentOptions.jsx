import { Box, Card, CardContent, Typography, Grid } from '@mui/material';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';

function UpiIcon() {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#ff4d00"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 7h9l-3-3" />
      <path d="M19 17h-9l3 3" />
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M8 11.5h8" />
    </svg>
  );
}

const PaymentOptions = ({ onSelect }) => {
  const options = [
    {
      id: 'creditCard',
      label: 'Credit Card',
      sub: 'Visa, Mastercard, RuPay',
      icon: <CreditCardIcon fontSize="large" sx={{ color: '#ff4d00' }} />,
    },
    {
      id: 'paypal',
      label: 'PayPal',
      sub: 'Fast wallet checkout',
      icon: <AccountBalanceWalletIcon fontSize="large" sx={{ color: '#ff4d00' }} />,
    },
    {
      id: 'googlePay',
      label: 'UPI Payment',
      sub: 'Instant UPI via Razorpay',
      icon: <UpiIcon />,
    },
  ];

  return (
    <Box>
      <Typography variant="h5" align="center" fontWeight={700} color="#1f2937" gutterBottom>
        Choose Payment Method
      </Typography>
      <Typography variant="body2" align="center" color="#5b6472" sx={{ mb: 3 }}>
        Select a preferred payment option to confirm your vehicle reservation.
      </Typography>

      <Grid container spacing={2}>
        {options.map((opt) => (
          <Grid item xs={12} sm={4} key={opt.id}>
            <Card className="payment-option-card" onClick={() => onSelect(opt.id)}>
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <div className="payment-option-icon-wrap">{opt.icon}</div>
                <Typography variant="subtitle1" fontWeight={700} color="#1f2937">
                  {opt.label}
                </Typography>
                <Typography variant="caption" color="#5b6472">
                  {opt.sub}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

export default PaymentOptions;
