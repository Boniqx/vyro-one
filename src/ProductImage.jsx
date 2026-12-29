export function ProductImage({ lens, size = 'hero' }) {
  const width = lens === 'smoke' ? 1672 : 1671
  const file = '/assets/' + lens
  const sizes =
    size === 'hero'
      ? '(max-aspect-ratio: 11/10) 94vw, (max-height: 590px) 99dvh, min(69vw,107dvh,1550px)'
      : 'min(76vw,370px)'
  return (
    <img
      alt={`Vyro One black camera glasses with ${lens} lenses`}
      className={size === 'hero' ? 'selected' : 'item'}
      width={width}
      height={941}
      srcSet={`${file}-480.webp 480w, ${file}-768.webp 768w, ${file}-1152.webp 1152w, ${file}.webp ${width}w`}
      sizes={sizes}
      fetchPriority={size === 'hero' ? 'high' : 'auto'}
      decoding="async"
      src={file + '.webp'}
    />
  )
}
