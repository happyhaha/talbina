import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { setupTestUser, teardownTestUser, cleanupTestData, getTestUserId } from './helpers'
import { supabase } from '@/infrastructure/supabase/client'

beforeAll(async () => { await setupTestUser() })
afterAll(async () => { await teardownTestUser() })
afterEach(async () => { await cleanupTestData() })

describe('Settings flow', () => {
  it('22. markWelcomeSeen', async () => {
    const userId = getTestUserId()

    await supabase.from('user_settings').upsert({
      user_id: userId,
      welcome_seen: true,
    })

    const { data } = await supabase.from('user_settings').select('*').eq('user_id', userId).single()
    expect(data.welcome_seen).toBe(true)
  })

  it('23. dismissHint — добавление в массив', async () => {
    const userId = getTestUserId()

    await supabase.from('user_settings').upsert({
      user_id: userId,
      welcome_seen: false,
      dismissed_hints: ['hint-1'],
    })

    const { data: first } = await supabase.from('user_settings').select('*').eq('user_id', userId).single()
    expect(first.dismissed_hints).toContain('hint-1')

    await supabase.from('user_settings').upsert({
      user_id: userId,
      welcome_seen: false,
      dismissed_hints: ['hint-1', 'hint-2'],
    })

    const { data: second } = await supabase.from('user_settings').select('*').eq('user_id', userId).single()
    expect(second.dismissed_hints).toContain('hint-1')
    expect(second.dismissed_hints).toContain('hint-2')
  })
})
