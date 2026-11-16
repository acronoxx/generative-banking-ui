// Login in demo mode: the customers of the test database have no known PIN,
// so the page lists sample customers and the user picks one (backend/app/api/auth.py).

import { get, post } from './client'

// DemoProfileOut (backend/app/schemas/auth.py)
export type DemoProfile = { user_id: number; first_name: string; last_name: string; city: string | null }

export const fetchDemoProfiles = () => get<DemoProfile[]>('/auth/demo-profiles')

// Returns the session token of the chosen customer
export const demoLogin = (userId: number) =>
  post<{ token: string }>('/auth/demo-login', { user_id: userId }).then((data) => data.token)
