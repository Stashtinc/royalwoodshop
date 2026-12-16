import { useEffect } from 'react'
import { useLocation } from 'react-router'
import Hero from '../components/Hero'
import AboutUs from '../components/AboutUs'
import ProductsGrid from '../components/ProductsGrid'
import ShowroomBanner from '../components/ShowroomBanner'
import Journal from '../components/Journal'

export default function Home() {
  const { hash, state, key } = useLocation()
  // Nav links pass the target as router state rather than a #hash: a hash makes
  // ScrollRestoration jump straight to it, so the smooth scroll never shows.
  const target = hash || (state?.scrollTo ? `#${state.scrollTo}` : '')

  useEffect(() => {
    if (!target) return
    const id = setTimeout(() => {
      const el = document.querySelector(target)
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => clearTimeout(id)
  }, [target, key])

  return (
    <>
      <Hero />
      <AboutUs />
      <ProductsGrid />
      <ShowroomBanner />
      <Journal />
    </>
  )
}
