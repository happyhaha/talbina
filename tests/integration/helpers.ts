import { createClient } from '@supabase/supabase-js'
import { SupabaseSessionRepository } from '@/infrastructure/supabase/supabase-session-repository'
import { SupabaseBookRepository } from '@/infrastructure/supabase/supabase-book-repository'
import { SupabaseActivityRepository } from '@/infrastructure/supabase/supabase-activity-repository'

const supabaseUrl = process.env.VITE_SUPABASE_URL
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
  throw new Error('Missing env vars: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY')
}

const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey)

const TEST_EMAIL = `test-${Date.now()}@integration.test`
const TEST_PASSWORD = 'test-password-123'

let testUserId: string

export function getTestUserId(): string {
  return testUserId
}

export const sessionRepo = new SupabaseSessionRepository()
export const bookRepo = new SupabaseBookRepository()
export const activityRepo = new SupabaseActivityRepository()

export async function setupTestUser(): Promise<void> {
  const { data, error } = await adminClient.auth.admin.createUser({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    email_confirm: true,
  })
  if (error) throw error
  testUserId = data.user.id

  // Sign in as test user so RLS works via the global supabase client
  const { supabase } = await import('@/infrastructure/supabase/client')
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  })
  if (signInError) throw signInError
}

export async function cleanupTestData(): Promise<void> {
  // Order matters: reading_details → sessions → books → activities → settings
  await adminClient.from('reading_details')
    .delete()
    .in('session_id',
      (await adminClient.from('activity_sessions').select('id').eq('user_id', testUserId)).data?.map(r => r.id) ?? []
    )
  await adminClient.from('activity_sessions').delete().eq('user_id', testUserId)
  await adminClient.from('books').delete().eq('user_id', testUserId)
  await adminClient.from('activities').delete().eq('user_id', testUserId)
  await adminClient.from('user_settings').delete().eq('user_id', testUserId)
}

export async function teardownTestUser(): Promise<void> {
  await cleanupTestData()
  const { error } = await adminClient.auth.admin.deleteUser(testUserId)
  if (error) throw error
}
