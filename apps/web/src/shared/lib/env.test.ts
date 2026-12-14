import { describe, expect, it } from 'vitest'
import { hasSupabaseConfig, parsePublicEnv } from './env'

describe('configuración pública de Supabase', () => {
  it('acepta que ambas variables estén ausentes para la landing sin integración activa', () => {
    expect(parsePublicEnv({})).toEqual({})
    expect(typeof hasSupabaseConfig).toBe('boolean')
  })

  it('acepta una URL HTTP local y una publishable key', () => {
    expect(parsePublicEnv({
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-key',
    })).toEqual({
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-key',
    })
  })

  it('acepta una clave anon JWT heredada para self-hosted anteriores', () => {
    const anonJwt = 'eyJhbGciOiJub25lIn0.eyJyb2xlIjoiYW5vbiJ9.signature'
    expect(parsePublicEnv({
      VITE_SUPABASE_URL: 'https://example.test',
      VITE_SUPABASE_PUBLISHABLE_KEY: anonJwt,
    }).VITE_SUPABASE_PUBLISHABLE_KEY).toBe(anonJwt)
  })

  it.each([
    { VITE_SUPABASE_URL: 'https://example.test' },
    { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-key' },
    { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    { VITE_SUPABASE_URL: '   ', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-key' },
    { VITE_SUPABASE_URL: 'not-a-url', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-key' },
    { VITE_SUPABASE_URL: 'ftp://example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-key' },
    { VITE_SUPABASE_URL: 'https://example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_private-key' },
    { VITE_SUPABASE_URL: 'https://example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'legacy-service-role-placeholder' },
    { VITE_SUPABASE_URL: 'https://example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJub25lIn0.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature' },
  ])('rechaza configuración incompleta, vacía o no pública', (input) => {
    expect(() => parsePublicEnv(input)).toThrow()
  })
})
