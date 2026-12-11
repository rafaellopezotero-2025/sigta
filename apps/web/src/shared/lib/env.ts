import { z } from 'zod'

const publicUrl = z.string().trim().min(1).url().refine((value) => {
  const protocol = new URL(value).protocol
  return protocol === 'http:' || protocol === 'https:'
}, 'La URL debe usar HTTP o HTTPS')

function isPublicKey(value: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true

  // Older self-hosted Supabase releases may still provide an anon JWT. Accept only
  // tokens that explicitly identify themselves as the public `anon` role.
  const parts = value.split('.')
  if (parts.length !== 3) return false

  try {
    const encodedPayload = parts[1].replaceAll('-', '+').replaceAll('_', '/')
    const payload = JSON.parse(atob(encodedPayload.padEnd(Math.ceil(encodedPayload.length / 4) * 4, '='))) as { role?: unknown }
    return payload.role === 'anon'
  } catch {
    return false
  }
}

const publishableKey = z.string().trim().min(1).refine(isPublicKey, {
  message: 'Se requiere una clave pública publishable o una clave anon heredada válida; no se aceptan claves privadas o administrativas',
})

export const publicEnvSchema = z.object({
  VITE_SUPABASE_URL: publicUrl.optional(),
  VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey.optional(),
}).superRefine((env, context) => {
  const hasUrl = env.VITE_SUPABASE_URL !== undefined
  const hasKey = env.VITE_SUPABASE_PUBLISHABLE_KEY !== undefined

  if (hasUrl !== hasKey) {
    context.addIssue({
      code: 'custom',
      path: [hasUrl ? 'VITE_SUPABASE_PUBLISHABLE_KEY' : 'VITE_SUPABASE_URL'],
      message: 'La URL y la clave pública deben configurarse juntas',
    })
  }
})

export const parsePublicEnv = (input: unknown) => publicEnvSchema.parse(input)
export const publicEnv = parsePublicEnv(import.meta.env)
export const hasSupabaseConfig = Boolean(publicEnv.VITE_SUPABASE_URL && publicEnv.VITE_SUPABASE_PUBLISHABLE_KEY)
