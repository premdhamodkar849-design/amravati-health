import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { getNearbyHospitals } from '../../services/patient/discoveryService'
import { useGeolocation } from '../../hooks/useGeolocation'
import type { Hospital } from '../../types/hospital.types'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix leaflet default icons
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

const createHospitalIcon = (emergency: boolean, recommended: boolean) => {
  const color = emergency ? '#D32F2F' : recommended ? '#1A73E8' : '#2E7D32'
  return L.divIcon({
    className: '',
    html: `<div style="
      background: ${color};
      color: white;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      width: 32px; height: 32px;
      display: flex; align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      border: 2px solid white;
    ">
      <span style="transform: rotate(45deg); font-size: 14px;">
        ${emergency ? '🚨' : '🏥'}
      </span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
  })
}

function MapFlyTo({ lat, lon }: { lat: number, lon: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo([lat, lon], 14, { duration: 1 })
  }, [lat, lon])
  return null
}

export default function Discover() {
  const navigate = useNavigate()
  const { lat, lon } = useGeolocation()
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all'|'emergency'|'beds'>('all')
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null)
  const [showMap, setShowMap] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (lat && lon) {
      getNearbyHospitals(lat, lon).then(data => {
        setHospitals(data)
        setLoading(false)
      })
    }
  }, [lat, lon])

  const filtered = hospitals.filter(h => {
    const matchSearch = h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.area.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' ? true :
      filter === 'emergency' ? h.emergency_capable :
      h.available_beds > 0
    return matchSearch && matchFilter
  })

  const getBedStatus = (available: number) => {
    if (available >= 5) return { color: '#2E7D32', bg: '#E8F5E9', label: `${available} beds` }
    if (available >= 1) return { color: '#F57C00', bg: '#FFF3E0', label: `${available} beds` }
    return { color: '#D32F2F', bg: '#FFEBEE', label: 'Full' }
  }

  const handleSelectHospital = (hospital: Hospital) => {
    setSelectedHospital(hospital)
    // Scroll the card into view in list
    const el = document.getElementById(`hospital-${hospital.id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column',
      background: '#F0F4FF', overflow: 'hidden' }}>

      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #1A73E8 0%, #0D47A1 100%)',
        padding: '12px 16px', color: 'white', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 11, opacity: 0.8 }}>📍 Amravati, Maharashtra</div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Find Hospitals</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ background: 'rgba(255,255,255,0.2)',
              borderRadius: 20, padding: '4px 10px', fontSize: 12 }}>
              {hospitals.length} nearby
            </div>
            <button
              onClick={() => setShowMap(!showMap)}
              style={{ background: 'rgba(255,255,255,0.2)', border: 'none',
                color: 'white', padding: '6px 12px', borderRadius: 20,
                cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
              {showMap ? '📋 List' : '🗺 Map'}
            </button>
          </div>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <span style={{ position: 'absolute', left: 12, top: '50%',
            transform: 'translateY(-50%)', fontSize: 14 }}>🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search hospitals, areas..."
            style={{ width: '100%', padding: '10px 12px 10px 36px',
              borderRadius: 10, border: 'none', fontSize: 14,
              background: 'rgba(255,255,255,0.95)',
              boxSizing: 'border-box', outline: 'none' }} />
        </div>

        {/* Filter Pills */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { key: 'all', label: '🏥 All' },
            { key: 'emergency', label: '🚨 Emergency' },
            { key: 'beds', label: '🛏 Has Beds' }
          ].map(f => (
            <button key={f.key} onClick={() => setFilter(f.key as any)}
              style={{ padding: '5px 12px', borderRadius: 20, border: 'none',
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
                background: filter === f.key ? 'white' : 'rgba(255,255,255,0.2)',
                color: filter === f.key ? '#1A73E8' : 'white' }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stats Bar */}
      <div style={{ display: 'flex', gap: 8, padding: '8px 12px',
        background: 'white', borderBottom: '1px solid #eee', flexShrink: 0 }}>
        {[
          { label: 'Hospitals', value: hospitals.length, color: '#1A73E8' },
          { label: 'Emergency', value: hospitals.filter(h => h.emergency_capable).length, color: '#D32F2F' },
          { label: 'Beds Free', value: hospitals.reduce((a, h) => a + (h.available_beds || 0), 0), color: '#2E7D32' }
        ].map(s => (
          <div key={s.label} style={{ flex: 1, textAlign: 'center', padding: '4px 0' }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 10, color: '#888' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Main Content - List + Map */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Hospital List */}
        <div ref={listRef}
          style={{ width: showMap ? '42%' : '100%', overflowY: 'auto',
            padding: '8px', transition: 'width 0.3s',
            paddingBottom: 80 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🏥</div>
              <div style={{ color: '#666', fontSize: 14 }}>Finding hospitals...</div>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>😔</div>
              <div style={{ color: '#666' }}>No hospitals found</div>
            </div>
          ) : (
            filtered.map((hospital, index) => {
              const bedStatus = getBedStatus(hospital.available_beds || 0)
              const isSelected = selectedHospital?.id === hospital.id
              return (
                <div id={`hospital-${hospital.id}`} key={hospital.id}
                  onClick={() => {
                    handleSelectHospital(hospital)
                    navigate(`/hospital/${hospital.id}`)
                  }}
                  style={{ background: 'white', borderRadius: 14, padding: 12,
                    marginBottom: 8, cursor: 'pointer',
                    boxShadow: isSelected ?
                      '0 4px 20px rgba(26,115,232,0.25)' :
                      '0 2px 8px rgba(0,0,0,0.06)',
                    border: isSelected ? '2px solid #1A73E8' :
                      hospital.recommended ? '2px solid #E3F2FD' :
                      '2px solid transparent',
                    transition: 'all 0.2s' }}>

                  {/* Badges */}
                  <div style={{ display: 'flex', gap: 4, marginBottom: 6,
                    flexWrap: 'wrap' }}>
                    {hospital.recommended && (
                      <span style={{ background: '#E3F2FD', color: '#0D47A1',
                        fontSize: 10, fontWeight: 700, padding: '2px 8px',
                        borderRadius: 20 }}>⭐ TOP</span>
                    )}
                    {hospital.emergency_capable && (
                      <span style={{ background: '#FFEBEE', color: '#C62828',
                        fontSize: 10, fontWeight: 700, padding: '2px 8px',
                        borderRadius: 20 }}>🚨 EMERGENCY</span>
                    )}
                    <span style={{ marginLeft: 'auto', fontSize: 10,
                      color: '#999' }}>#{index + 1}</span>
                  </div>

                  <div style={{ fontWeight: 700, fontSize: 14,
                    color: '#1C1C1E', marginBottom: 2 }}>
                    {hospital.name}
                  </div>
                  <div style={{ color: '#888', fontSize: 12, marginBottom: 8 }}>
                    📍 {hospital.area} • {hospital.distance_km?.toFixed(1)} km
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span style={{ background: bedStatus.bg,
                        color: bedStatus.color, fontSize: 11, fontWeight: 700,
                        padding: '3px 8px', borderRadius: 20 }}>
                        🛏 {bedStatus.label}
                      </span>
                      <span style={{ background: '#FFF8E1', color: '#F57C00',
                        fontSize: 11, fontWeight: 600, padding: '3px 8px',
                        borderRadius: 20 }}>
                        ⭐ {hospital.rating}
                      </span>
                    </div>
                    <div style={{ background: '#1A73E8', color: 'white',
                      fontSize: 11, fontWeight: 600, padding: '5px 12px',
                      borderRadius: 20 }}>
                      Book →
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Map */}
        {showMap && (
          <div style={{ flex: 1, position: 'relative' }}>
            {lat && lon ? (
              <MapContainer
                center={[lat, lon]}
                zoom={13}
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}>
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='© OpenStreetMap'
                />

                {/* User location marker */}
                <Marker position={[lat, lon]}
                  icon={L.divIcon({
                    className: '',
                    html: `<div style="
                      background: #1A73E8; color: white;
                      border-radius: 50%; width: 20px; height: 20px;
                      display: flex; align-items: center; justify-content: center;
                      border: 3px solid white;
                      box-shadow: 0 2px 8px rgba(26,115,232,0.5);
                      font-size: 10px;
                    ">📍</div>`,
                    iconSize: [20, 20], iconAnchor: [10, 10]
                  })}>
                  <Popup>📍 Your Location</Popup>
                </Marker>

                {/* Hospital markers */}
                {filtered.map(hospital => (
                  hospital.latitude && hospital.longitude ? (
                    <Marker
                      key={hospital.id}
                      position={[hospital.latitude, hospital.longitude]}
                      icon={createHospitalIcon(
                        hospital.emergency_capable,
                        hospital.recommended || false
                      )}
                      eventHandlers={{
                        click: () => handleSelectHospital(hospital)
                      }}>
                      <Popup>
                        <div style={{ minWidth: 180 }}>
                          <div style={{ fontWeight: 700, fontSize: 13,
                            marginBottom: 4 }}>
                            {hospital.name}
                          </div>
                          <div style={{ fontSize: 12, color: '#666',
                            marginBottom: 6 }}>
                            📍 {hospital.area} • ⭐ {hospital.rating}
                          </div>
                          <div style={{ fontSize: 12, marginBottom: 8 }}>
                            🛏 {hospital.available_beds} beds free
                            {hospital.emergency_capable && ' • 🚨 Emergency'}
                          </div>
                          <button
                            onClick={() => navigate(`/hospital/${hospital.id}`)}
                            style={{ width: '100%', padding: '8px',
                              background: '#1A73E8', color: 'white',
                              border: 'none', borderRadius: 8,
                              fontSize: 12, fontWeight: 600,
                              cursor: 'pointer' }}>
                            Book Appointment →
                          </button>
                        </div>
                      </Popup>
                    </Marker>
                  ) : null
                ))}

                {/* Fly to selected hospital */}
                {selectedHospital?.latitude && selectedHospital?.longitude && (
                  <MapFlyTo
                    lat={selectedHospital.latitude}
                    lon={selectedHospital.longitude}
                  />
                )}
              </MapContainer>
            ) : (
              <div style={{ height: '100%', display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                background: '#E8EAF6' }}>
                <div style={{ textAlign: 'center', color: '#666' }}>
                  <div style={{ fontSize: 40, marginBottom: 8 }}>🗺</div>
                  <div>Loading map...</div>
                </div>
              </div>
            )}

            {/* Map Legend */}
            <div style={{ position: 'absolute', bottom: 16, left: 16,
              background: 'white', borderRadius: 10, padding: '8px 12px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)', zIndex: 1000,
              fontSize: 11 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <span>🔵 Recommended</span>
                <span>🔴 Emergency</span>
                <span>🟢 General</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0,
        background: 'white', borderTop: '1px solid #eee',
        display: 'flex', justifyContent: 'space-around',
        padding: '8px 0', boxShadow: '0 -4px 12px rgba(0,0,0,0.06)',
        zIndex: 1000 }}>
        {[
          { icon: '🏥', label: 'Discover', path: '/discover' },
          { icon: '🚨', label: 'Emergency', path: '/emergency' },
          { icon: '👨‍⚕️', label: 'Staff', path: '/staff/login' },
          { icon: '🏢', label: 'Admin', path: '/admin/login' }
        ].map(item => (
          <button key={item.path} onClick={() => navigate(item.path)}
            style={{ background: 'none', border: 'none', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: 2, color: item.path === '/discover' ? '#1A73E8' : '#666' }}>
            <span style={{ fontSize: 20 }}>{item.icon}</span>
            <span style={{ fontSize: 10, fontWeight: 600 }}>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}