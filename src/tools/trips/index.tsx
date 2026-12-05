import { Navigate, Route, Routes } from 'react-router'
import { TripScreen } from './TripScreen'
import { TripsListScreen } from './TripsListScreen'
import { TripsProvider } from './TripsProvider'

/** Outil Projets (lot 6, renommé au lot 18) : `/projets`, `/projets/:tripId/:onglet`. */
export default function TripsTool() {
  return (
    <TripsProvider>
      <Routes>
        <Route index element={<TripsListScreen />} />
        <Route path=":tripId" element={<TripScreen />} />
        <Route path=":tripId/:tab" element={<TripScreen />} />
        <Route path="*" element={<Navigate to="/projets" replace />} />
      </Routes>
    </TripsProvider>
  )
}
