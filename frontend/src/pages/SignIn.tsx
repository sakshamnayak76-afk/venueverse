import { useNavigate, useSearchParams } from 'react-router'
import SignInForm from '../components/SignInForm'
import { useAuth } from '../lib/auth'

export default function SignIn() {
  const { user, signOut } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = params.get('next')?.startsWith('/') ? params.get('next')! : '/'

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold">{user ? 'Signed in' : 'Sign in'}</h1>
      <div className="mt-6 rounded-xl border border-line bg-panel p-5">
        {user ? (
          <div className="space-y-3 text-sm">
            <p>You are signed in as <span className="font-semibold">{user.name}</span> ({user.email}).</p>
            <button onClick={signOut} className="rounded-lg border border-line px-3 py-2 hover:border-accent">Sign out</button>
          </div>
        ) : (
          <SignInForm onDone={() => navigate(next)} />
        )}
      </div>
    </div>
  )
}
