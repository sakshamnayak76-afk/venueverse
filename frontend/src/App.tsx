import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import { AuthProvider } from './lib/auth'
import EventDetail from './pages/EventDetail'
import Events from './pages/Events'
import Home from './pages/Home'
import Admin from './pages/Admin'
import BookingDetail from './pages/BookingDetail'
import MyBookings from './pages/MyBookings'
import NotFound from './pages/NotFound'
import SignIn from './pages/SignIn'
import Status from './pages/Status'
import Venues from './pages/Venues'

export default function App() {
  return (
    <AuthProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="events" element={<Events />} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="venues" element={<Venues />} />
          <Route path="status" element={<Status />} />
          <Route path="signin" element={<SignIn />} />
          <Route path="bookings" element={<MyBookings />} />
          <Route path="admin" element={<Admin />} />
          <Route path="bookings/:code" element={<BookingDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </AuthProvider>
  )
}
