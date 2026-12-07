import { imgSet, imgSrc } from '../lib/format'

/** Responsive product photo with explicit sizes + lazy loading. */
export default function Img({ id, alt = '', sizes = '(max-width: 700px) 50vw, 25vw', eager = false, className, style }) {
  if (!id) return <div className={`skeleton ${className || ''}`} style={style} />
  return (
    <img src={imgSrc(id, 'w480')} srcSet={imgSet(id)} sizes={sizes} alt={alt} width="480" height="640"
      loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" className={className} style={style} />
  )
}
