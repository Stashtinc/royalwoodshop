import { useEffect } from 'react'
import { useLocation } from 'react-router'
import Hero from '../components/Hero'
import AboutUs from '../components/AboutUs'
import ProductsGrid from '../components/ProductsGrid'
import ShowroomBanner from '../components/ShowroomBanner'
import Journal from '../components/Journal'

export default function Home() {
  const { hash } = useLocation()

  useEffect(() => {
    if (!hash) return
    // Wait until the route has settled (ScrollRestoration runs on navigation
    // and would otherwise cut the smooth scroll short), then glide down.
    const id = setTimeout(() => {
      const el = document.querySelector(hash)
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => clearTimeout(id)
  }, [hash])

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
