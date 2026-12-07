export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN')

/**
 * Image reference -> URL. A reference is "3060" (studio photo), "f12" (Figma lifestyle photo)
 * or "u:<uuid>" (admin upload in Supabase Storage). Sizes: w480 | w1100.
 */
export function imgSrc(id, size = 'w1100') {
  const s = String(id)
  if (s.startsWith('u:')) return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/product-images/${s.slice(2)}-${size}.webp`
  return `/img/${/^\d+$/.test(s) ? 'p' : ''}${s}-${size}.webp`
}
export const imgSet = (id) => `${imgSrc(id, 'w480')} 480w, ${imgSrc(id, 'w1100')} 1100w`

export const dateFmt = (d, opts) =>
  new Date(d).toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'long', year: 'numeric' })

export const STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh',
  'Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha',
  'Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
  'Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir',
  'Ladakh','Lakshadweep','Puducherry',
]

export const PHONE_RE = /^(\+91[\s-]?)?[6-9]\d{9}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PIN_RE = /^[1-9]\d{5}$/
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`
