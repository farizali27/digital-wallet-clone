const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

// Amounts are stored in paise (1/100 of a rupee)
export const formatPaise = (paise: number) => inr.format(paise / 100);