'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { price, variants } from './catalog'
import { chapters, last } from './chapters'
import { Icon } from './Icon'
import { ProductImage } from './ProductImage'
import { startTour } from './tour'

const loadShop = () => import('./ShopPanel')
const ShopPanel = lazy(loadShop)
const steps = chapters.map((_, i) => <div key={i} />)
const pad = (n) => String(n).padStart(2, '0')

function Buy({ open, children }) {
  return (
    <button
      className="primary"
      data-popup="buy"
      aria-haspopup="dialog"
      onPointerEnter={loadShop}
      onFocus={loadShop}
      onClick={() => open('buy')}
    >
      {children}
    </button>
  )
}

export default function ProductTour({ logo }) {
  const [lens, setLens] = useState(variants[0].id)
  const [index, setIndex] = useState(0)
  const [panel, open] = useState(null)
  const main = useRef(null)
  const controls = useRef(null)
  const chapter = chapters[index]

  useEffect(() => {
    const tour = startTour(main.current, setIndex)
    controls.current = tour
    return () => {
      controls.current = null
      tour.dispose()
    }
  }, [])
  useEffect(() => controls.current?.setLens(lens), [lens])

  function go(step) {
    controls.current?.go(step)
  }
  function warm() {
    controls.current?.warm()
  }
  return (
    <>
      <header>
        <div className="brand-group">
          <button className="brand" onClick={() => go(0)} aria-label="Vyro home">
            {logo}
          </button>
          <span className="demo-label">Demo</span>
        </div>
        <nav aria-label="Product">
          <button className="overview" onClick={() => go(0)} aria-current={!chapter ? 'page' : undefined}>
            Overview
          </button>
          <button
            className="inside"
            onPointerEnter={warm}
            onFocus={warm}
            onClick={() => go(1)}
            aria-current={chapter ? 'page' : undefined}
          >
            Inside Vyro
          </button>
          <button
            data-popup="specs"
            onPointerEnter={loadShop}
            onFocus={loadShop}
            aria-haspopup="dialog"
            onClick={() => open('specs')}
          >
            Tech specs
          </button>
        </nav>
        <div className="purchase">
          <span>${price}</span>
          <Buy open={open}>
            Buy now <Icon name="up-right" />
          </Buy>
        </div>
      </header>
      <main id="tour" ref={main} aria-label="Vyro One product tour">
        <div className="scroll" aria-hidden="true" tabIndex={-1}>
          {steps}
        </div>
        <div className="stage" data-scene={index}>
          <div className="hero-copy">
            <h1>Vyro One</h1>
            <p>AI camera glasses</p>
          </div>
          <div className="shadow" />
          <div className="photos">
            <ProductImage lens={lens} />
          </div>
          <div className="assembly" aria-hidden="true">
            <canvas />
            <img className="fallback" width="1050" height="800" alt="" />
            <svg className="diagram" viewBox="0 0 1050 800" focusable="false">
              {[0, 1].map((n) => (
                <g key={n}>
                  <path />
                  <circle r="6" />
                </g>
              ))}
            </svg>
            {[0, 1].map((n) => (
              <span className="callout" key={n}>
                {chapter?.labels[n][0]}
              </span>
            ))}
          </div>
          <div className="chapters" aria-live="polite" aria-atomic="true">
            {chapters.map((item, step) =>
              item ? (
                <section key={item.name} hidden={step !== index}>
                  <small>{item.name}</small>
                  <h2>{item.title}</h2>
                  <p>{item.body}</p>
                </section>
              ) : null,
            )}
          </div>
          <div className="finish">
            <p>Vyro One</p>
            <h2>All in one frame.</h2>
            <Buy open={open}>
              Choose your lenses <Icon name="arrow" />
            </Buy>
          </div>
        </div>
        <footer>
          <div className="finish-picker">
            <div className="swatches" role="group" aria-label="Lens options">
              {variants.map(({ id, name }) => (
                <button
                  key={id}
                  className="swatch"
                  data-lens={id}
                  title={name}
                  aria-label={name + ' lenses'}
                  aria-pressed={id === lens}
                  onClick={() => setLens(id)}
                />
              ))}
            </div>
            <span className="finish-name">{variants.find((v) => v.id === lens).name}</span>
          </div>
          <button
            className="explore"
            onPointerEnter={warm}
            onFocus={warm}
            onClick={() => go(index === last ? 0 : index + 1)}
          >
            {index === last ? (
              <>
                <Icon name="again" /> Replay tour
              </>
            ) : (
              <>
                <span className="mouse">
                  <i />
                </span>
                <span className="explore-label">{index ? 'Keep scrolling' : 'Scroll to explore'}</span>
              </>
            )}
          </button>
          <div className="steps">
            <span
              className="count"
              aria-live="polite"
              style={{ '--progress': (index + 1) / chapters.length }}
            >
              <strong>{pad(index + 1)}</strong>
              <i />
              {pad(chapters.length)}
            </span>
            <button
              className="circle prev"
              aria-label="Previous chapter"
              disabled={index === 0}
              onClick={() => go(index - 1)}
            >
              <Icon name="arrow" />
            </button>
            <button
              className="circle next"
              aria-label="Next chapter"
              disabled={index === last}
              onClick={() => go(index + 1)}
              onPointerEnter={warm}
              onFocus={warm}
            >
              <Icon name="arrow" />
            </button>
          </div>
        </footer>
      </main>
      {panel ? (
        <Suspense
          fallback={
            <span className="loading" role="status">
              Loading…
            </span>
          }
        >
          <ShopPanel initialView={panel} lens={lens} onLensChange={setLens} onClose={() => open(null)} />
        </Suspense>
      ) : null}
    </>
  )
}
