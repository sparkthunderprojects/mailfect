// Published averages from email platforms' own annual studies. Each vendor measures differently
// (audiences, definitions, how opens are counted), so treat these as rough yardsticks, not targets.
// Update when new studies come out.
export const BENCHMARKS = [
  { source: 'Klaviyo 2026 (ecommerce brands, campaigns)', url: 'https://klaviyo.com/products/email-marketing/benchmarks', open: 31, click: 1.69, cto: null as number | null, note: 'Top 10% of brands: 45.1% opens, 3.38% clicks' },
  { source: 'MailerLite 2025 (all customers)', url: 'https://www.mailerlite.com/blog/email-marketing-benchmarks', open: 43.46, click: 2.09, cto: 6.81, note: 'Unsubscribe rate 0.22%' },
  { source: 'Omnisend 2025 (all industries)', url: 'https://www.omnisend.com/blog/email-marketing-benchmarks/', open: 30.22, click: 0.74, cto: 2.44, note: 'Unsubscribe rate 0.20%' },
];
