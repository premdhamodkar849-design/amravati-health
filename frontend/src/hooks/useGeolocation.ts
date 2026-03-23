import { useState, useEffect } from 'react'

interface Location {
  lat: number
  lon: number
  error: string | null
}

export function useGeolocation() {
  const [location, setLocation] = useState<Location>({
    lat: 20.9374,
    lon: 77.7796,
    error: null
  })

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation(prev => ({ ...prev, error: 'Geolocation not supported' }))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          error: null
        })
      },
      () => {
        setLocation({
          lat: 20.9374,
          lon: 77.7796,
          error: 'Using default Amravati location'
        })
      }
    )
  }, [])

  return location
}