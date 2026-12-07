let loading
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = resolve
    s.onerror = () => { loading = null; reject(new Error('Could not load the payment window. Check your connection.')) }
    document.head.appendChild(s)
  })
  return loading
}

/** Opens Razorpay Checkout. Resolves with the payment response, rejects with {dismissed:true} or an error. */
export async function payWithRazorpay({ key, order_id, amount, currency }, { name, email, phone, method, description }) {
  await loadRazorpay()
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key, order_id, amount, currency,
      name: 'Maati', description: description || 'Hand-thrown Khurja stoneware',
      image: `${window.location.origin}/favicon.svg`,
      prefill: { name, email, contact: phone, ...(method && method !== 'cod' ? { method } : {}) },
      theme: { color: '#2c1810' },
      retry: { enabled: true, max_count: 3 },
      handler: resolve,
      modal: { ondismiss: () => reject({ dismissed: true }), confirm_close: true },
    })
    rzp.on('payment.failed', (r) => reject(new Error(r?.error?.description || 'Payment failed. Please try again.')))
    rzp.open()
  })
}
