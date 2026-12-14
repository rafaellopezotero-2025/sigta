import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const root = process.cwd()
const ignored = new Set(['.git', 'node_modules', 'dist', 'coverage', '.pnpm-store', '.pnpm-cache'])
const rules = [
  // Prefix assembled in pieces so this scanner does not match its own source.
  { name: 'Supabase secret key', regex: new RegExp(`${['sb', 'secret'].join('_')}_[A-Za-z0-9_-]{24,}`, 'g') },
  {
    name: 'Supabase service-role credential assignment',
    regex: /\b(?:SUPABASE_)?SERVICE_ROLE(?:_KEY)?\s*[:=]\s*["']?(?!your\b|changeme\b|example\b|<|\$\{|\.\.\.)[A-Za-z0-9._-]{24,}/i,
  },
  {
    name: 'Private credential assignment',
    regex: /\b((?!PUBLIC\b|PUBLISHABLE\b|ANON\b)[A-Z][A-Z0-9_]*(?:API_KEY|ACCESS_KEY|SECRET|TOKEN|PASSWORD|PRIVATE_KEY))\s*[:=]\s*["']?(?!your\b|changeme\b|example\b|<|\$\{|\.\.\.)[A-Za-z0-9._+/-]{24,}=?/i,
  },
  { name: 'Credential embedded in URL', regex: /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]{12,}@/i },
  { name: 'Private key block', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'AWS access key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub access token', regex: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/ },
  { name: 'npm access token', regex: /\bnpm_[A-Za-z0-9]{36,}\b/ },
  { name: 'Stripe secret key', regex: /\bsk_(?:live|test)_[A-Za-z0-9]{24,}\b/ },
]
const findings = []

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && ignored.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full)
    else if (entry.isFile()) {
      const data = await readFile(full)
      if (data.includes(0)) continue
      const content = data.toString('utf8')
      for (const rule of rules) {
        rule.regex.lastIndex = 0
        if (rule.regex.test(content)) findings.push(`${path.relative(root, full)}: patrón sospechoso (${rule.name})`)
      }
    }
  }
}

await walk(root)
if (findings.length) {
  console.error(`Posibles secretos detectados:\n${findings.join('\n')}`)
  process.exitCode = 1
} else {
  console.log('No se detectaron patrones de secretos conocidos.')
}

console.log('Este escaneo local es heurístico; no reemplaza el escaneo de secretos de GitHub ni los controles de CI.')
