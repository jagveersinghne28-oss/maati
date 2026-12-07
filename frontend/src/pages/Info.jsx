import Seo from '../components/Seo'

const PAGES = {
  shipping: { title: 'Shipping & Returns', body: (<>
    <p>Every Maati vessel is inspected by hand in Khurja, wrapped in biodegradable honeycomb paper, and insured end-to-end.</p>
    <h2>Shipping</h2><ul><li>Complimentary insured shipping on orders over ₹2,500; a flat ₹149 applies below that.</li><li>Orders are dispatched within 2 business days; delivery across India takes 4–6 business days.</li><li>You will receive WhatsApp/email tracking once your order ships.</li></ul>
    <h2>Shatter-proof guarantee</h2><p>If anything arrives damaged, email us a photo within 48 hours of delivery and we will send a replacement at no cost.</p>
    <h2>Returns</h2><p>Unused pieces in original packaging may be returned within 7 days of delivery. Studio drops and bespoke orders are final sale. Refunds are issued to the original payment method within 5–7 business days of the piece reaching us.</p>
    <h2>Cash on delivery</h2><p>Available on orders up to ₹10,000.</p></>) },
  care: { title: 'Care & Vitrification', body: (<>
    <p>Maati stoneware is vitrified at 1,200°C - dense, non-porous and safe for daily use.</p>
    <h2>Everyday care</h2><ul><li>Microwave, oven (up to 220°C) and dishwasher safe. Allow pieces to cool before rinsing.</li><li>Avoid sudden temperature shocks, such as moving from the freezer to a hot oven.</li><li>Fondue warmers: use tealights only, on a heat-proof surface.</li></ul>
    <h2>About the glazes</h2><p>Glazes are mineral-based and free of lead and cadmium. Small variations in tone, speckles and pooling are natural to hand-thrown work - they are the signature of the potter, not defects.</p></>) },
  terms: { title: 'Terms of Craft', body: (<>
    <p>By using this site and placing an order you agree to these terms.</p>
    <h2>Orders &amp; pricing</h2><p>All prices are in Indian Rupees and inclusive of GST. We reserve the right to cancel an order in case of a pricing error or stock discrepancy, with a full refund.</p>
    <h2>Payments</h2><p>Online payments are processed securely by Razorpay. Maati never stores your card or UPI details.</p>
    <h2>Handmade variation</h2><p>Every piece is made by hand; minor variations are expected and are not grounds for return.</p>
    <h2>Contact</h2><p>Questions about these terms? Write to us from the contact page.</p></>) },
  privacy: { title: 'Privacy Policy', body: (<>
    <p>We collect only what is needed to fulfil your order and run your account.</p>
    <h2>What we store</h2><ul><li>Name, email, phone and delivery address you provide at checkout or in your account.</li><li>Order history, wishlist and workshop bookings.</li><li>Email address, if you join the Private Kiln Openings list.</li></ul>
    <h2>Who sees it</h2><p>Payments are handled by Razorpay; account sign-in by Supabase; delivery partners receive only your name, address and phone. We never sell your data.</p>
    <h2>Your choices</h2><p>You can update or delete your saved details from your account, or write to us to remove your data entirely.</p></>) },
}

export default function Info({ page }) {
  const p = PAGES[page]
  return (
    <div className="container" style={{ padding: '56px 0 96px' }}>
      <Seo title={p.title} />
      <span className="eyebrow">Maati studio</span><h1 style={{ fontSize: 'clamp(34px,5vw,52px)', marginBottom: 28 }}>{p.title}</h1>
      <div className="prose">{p.body}</div>
    </div>
  )
}
