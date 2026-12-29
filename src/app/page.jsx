import ProductTour from '../ProductTour'

export default function Page() {
  return (
    <>
      <svg className="sprite" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <symbol id="arrow" viewBox="0 0 24 24">
          <path d="M4 12h16m-7-7 7 7-7 7" />
        </symbol>
        <symbol id="up-right" viewBox="0 0 24 24">
          <path d="M5 19 19 5M6 5h13v13" />
        </symbol>
        <symbol id="close" viewBox="0 0 24 24">
          <path d="m5 5 14 14M5 19 19 5" />
        </symbol>
        <symbol id="check" viewBox="0 0 24 24">
          <path d="m4 12 5 5L20 6" />
        </symbol>
        <symbol id="plus" viewBox="0 0 24 24">
          <path d="M5 12h14m-7-7v14" />
        </symbol>
        <symbol id="minus" viewBox="0 0 24 24">
          <path d="M5 12h14" />
        </symbol>
        <symbol id="again" viewBox="0 0 24 24">
          <path d="M4 10A8 8 0 1 1 5 17M4 4v6h6" />
        </symbol>
        <symbol id="bag" viewBox="0 0 24 24">
          <path d="M5.5 7.5h13L20 21H4L5.5 7.5Z" />
          <path d="M9 10V6a3 3 0 0 1 6 0v4" />
        </symbol>
      </svg>

      <ProductTour
        logo={
          <svg viewBox="0 0 138 30" aria-hidden="true">
            <path d="M0 3h10l10.7 19L31.8 3h5.3L23 27h-9zm15.1 0h11.4l-5.8 10z" />
            <path d="M43 6h6.3l5.6 12.4L60.4 6h6.1l-8.9 18h-5.7zm23.8 0h6.8l5.6 7.1L85 6h6.5L82 17.5V24h-5.7v-6.4z" />
            <path
              fillRule="evenodd"
              d="M93 6h12c4.9 0 7.7 2 7.7 6.2 0 2.7-1.3 4.7-4 5.7l5.2 6.1h-6.8l-4.3-5.5h-4.2V24H93zm5.6 4.5v3.8h6.1c1.7 0 2.4-.6 2.4-2s-.7-1.8-2.4-1.8zM126.6 5.6C134 5.6 138 9 138 15s-4 9.5-11.4 9.5-11.4-3.4-11.4-9.5 4-9.4 11.4-9.4zm0 4.6c-3.7 0-5.6 1.7-5.6 4.8s1.9 4.9 5.6 4.9 5.6-1.7 5.6-4.9-1.9-4.8-5.6-4.8z"
            />
          </svg>
        }
      />
      <noscript>Enable JavaScript to explore the glasses and choose your lenses.</noscript>
    </>
  )
}
