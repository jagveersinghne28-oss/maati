/** React 19 hoists <title>/<meta> into <head>. */
export default function Seo({ title, description }) {
  const full = title ? `${title} — Maati` : 'Maati — Hand-thrown Khurja stoneware'
  return (
    <>
      <title>{full}</title>
      {description && <meta name="description" content={description} />}
      <meta property="og:title" content={full} />
      {description && <meta property="og:description" content={description} />}
    </>
  )
}
