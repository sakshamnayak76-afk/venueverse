import { Link } from 'react-router'

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-bold text-accent">404</p>
      <p className="mt-3 text-muted">That page does not exist.</p>
      <Link to="/" className="mt-6 inline-block text-sm underline">Back to home</Link>
    </div>
  )
}
