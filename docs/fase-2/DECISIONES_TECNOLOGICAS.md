# SIGTA — Decisiones tecnológicas propuestas

**Estado:** recomendaciones para evaluación; no son aprobación ni selección final. Las decisiones rectoras y pendientes institucionales prevalecen.

## 1. Criterios

Priorizar compatibilidad con arquitectura SIGTA, soporte vigente, seguridad, operación sencilla en Ubuntu, transacciones PostgreSQL, mantenibilidad y capacidad de probar autorización. Evitar dependencias externas innecesarias.

## 2. Frontend y toolchain

| Área | Situación / propuesta | Estado |
|---|---|---|
| UI | React + TypeScript + Vite, conforme al scaffold | Base existente |
| Runtime de tooling | Evaluar Node.js 24 LTS como candidato por madurez del ecosistema; verificar fecha de fin de soporte y compatibilidad efectiva al fijar implementación | Recomendación, no pin aprobado |
| Gestor | pnpm y lockfile versionado | Mantener versión declarada por scaffold; actualizar solo con proceso controlado |
| Variables frontend | Toda variable `VITE_*` es pública | Regla de seguridad |

## 3. API de dominio

La API `api-sigta` debe ser frontera para operaciones clínicas/sensibles y transacciones con varias escrituras. Debe verificar JWT, derivar el principal, aplicar autorización contextual, validar datos, invocar transacción/RPC y emitir `request_id` de punta a punta.

Framework/runtime aún sin decisión. Comparación para la primera entrega:

| Opción | Ventajas | Costes/riesgos | Evaluación |
|---|---|---|---|
| Node.js + TypeScript | Lenguaje compartido con frontend, ecosistema HTTP/PostgreSQL, familiaridad del scaffold | Requiere fijar framework y disciplina de validación/errores | Candidato preferido para evaluar |
| Supabase Edge Functions/Deno | Integración cercana con Supabase | Dependencia de runtime y límites de ejecución; menos adecuada como autoridad transaccional central si la lógica exige coordinación compleja | No elegir sin validar self-host y operación |
| Go | Binario compacto, concurrencia y tipos estáticos | Otro lenguaje y curva de operación | Alternativa si requisitos operativos lo justifican |
| Python | Ecosistema amplio | Lenguaje/runtime adicional frente al frontend; requiere selección y soporte explícitos | No necesario para el MVP actual |
| Escritura directa desde PostgREST | Menos API propia | Difumina frontera de dominio para flujos complejos; configuración/grants delicados | Reservar a lectura/controlada si se aprueba; no para saltar API de dominio |

No se selecciona Express/Fastify/Nest ni framework concreto sin decisión de equipo y evaluación de mantenimiento. Evitar que la API se conecte con credenciales superusuario para toda operación; privilegiar usuario de servicio de mínimo alcance y funciones SQL transaccionales acotadas.

### Conexión API–PostgreSQL: recomendación

El patrón preferido para solicitudes de usuario es que `api-sigta` verifique JWT Auth y reenvíe el JWT original a RPC acotadas de PostgREST. PostgREST establece el rol Supabase `authenticated` y el contexto para `auth.uid()`; RLS/grants reducen filas y operaciones. La RPC vuelve a comprobar autorización sensible y estado mutable dentro de la transacción. La API no entrega JWT falso ni toma actor/rol/sede de campos del cuerpo.

Si una operación requiere conexión SQL directa, evaluar un login dedicado `sigta_api_login` sin superusuario ni `BYPASSRLS`, sin ownership y con grants mínimos. Solo tras validar JWT, la API abre transacción, aplica contexto de rol/claims local a esa transacción (nunca a la sesión persistente del pool), invoca rutina autorizada y limpia/rollback de forma garantizada. La DB no se expone al cliente ni Internet; por la confianza depositada en el backend, se requiere prueba de que no puede suplantar actor ni invocar operación fuera de su contrato. Verificar comportamiento de roles/GUCs y helpers de Supabase con la versión exacta antes de implementarlo.

`anon` y `authenticated` son nombres de rol/contexto del flujo API Supabase (claims JWT mapeados a roles PostgreSQL), no roles institucionales. `service_role` es credencial supabase privilegiada que puede omitir RLS; no es sinónimo de login SQL de mínimo privilegio y no se recomienda para cada request. Posibles roles propios (`sigta_api_login`, ejecutor `NOLOGIN`, writer de auditoría `NOLOGIN`) requieren revisión del modelo de grants. Operaciones elevadas solo por una RPC estrecha o proceso aislado: owner no superuser, `search_path` fijo, argumentos allowlist, autorización dentro de la rutina, acceso mínimo, auditoría y ADR; nunca habilitar DML general como atajo.

## 4. Auth, JWT y cliente Supabase

- Supabase Auth autohospedado como proveedor de identidad.
- El servidor valida JWT y claims según configuración self-hosted; verificar firma, `iss`, `aud`, expiración y revocación/estado de cuenta conforme al flujo.
- La biblioteca `@supabase/supabase-js` del scaffold es cliente de integración, no sustituto de autorización del servidor.
- El cliente puede evaluar `auth.getClaims()` para verificar claims/JWKS conforme a versión instalada. No confiar en `user_metadata` editable para roles.
- `service_role`, JWT secret y credenciales de DB solo en servidor; jamás en bundle Vite.

Referencias oficiales: [JWTs en Supabase](https://supabase.com/docs/guides/auth/jwts), [`getClaims()` en JS](https://supabase.com/docs/reference/javascript/auth-getclaims).

## 5. PostgreSQL y transacciones

- PostgreSQL autohospedado es fuente de verdad; la versión de producción se define con compatibilidad de la versión Supabase fijada y política de soporte.
- Migraciones SQL versionadas, pequeñas, revisadas y ordenadas; prohibido editar una migración ya aplicada sin estrategia explícita.
- Operaciones de negocio multi-entidad se ejecutan en una única transacción en DB/RPC, llamada por API. Validar autorización y reglas dentro de esa frontera de manera que no haya brecha TOCTOU.
- Reserva/cupo usa bloqueo apropiado y comprobación atómica; idempotencia para reintentos. La expiración lógica se evalúa en la operación concurrente; job de limpieza auxiliar.
- Añadir grants/RLS y pruebas de regresión en la misma entrega que expone cada tabla.

## 6. Supabase CLI y versiones actuales del scaffold

En `supabase/config.jsonc`, `db.major_version: 17` corresponde al entorno local descrito por la CLI; no fija producción. El scaffold declara Supabase CLI `^3.5.0` y `supabase-js` `^2.120.0` (el lockfile inspeccionado resuelve 3.5.0 y 2.120.0). No actualizar versiones en este documento ni asumir que son versión recomendada para siempre. Antes de iniciar implementación, verificar changelogs, soporte y compatibilidad oficial, fijar versiones y actualizar lockfile en un cambio revisable.

La configuración de CLI y `supabase start` son para desarrollo local. La instalación self-hosted requiere Compose oficial mantenido, adaptaciones auditadas y tags/digests fijados; no debe extrapolarse desde el JSON local.

## 7. Pruebas y calidad

Vitest/TypeScript existentes para frontend y lógica; añadir pruebas de integración PostgreSQL/Supabase solo cuando el entorno correspondiente esté autorizado y reproducible. Seeds ficticios. Las pruebas RLS deben conectarse como roles/usuarios reales de prueba, no usar service role para simular RLS. Concurrencia probará últimos cupos, expiración, idempotencia y reprogramaciones atómicas.

## 8. Decisiones que permanecen abiertas

Framework API, patrón de despliegue API (Compose u otro proceso administrado), gateway Kong/Envoy, versión PostgreSQL y tags de stack, estrategia de secretos, topología de Storage, política de JWT/sesiones, límites de upload y observabilidad. Ninguna se fija con base en valor local de ejemplo.

Los códigos del registro de decisiones de Fase 2 usan prefijo `F2-D-`; no deben confundirse con `D-01`…`D-21` de la arquitectura rectora. F2-D-15 (ámbito de paciente) se coordina con ARQ-D-15/17; F2-D-16 (vínculo documental) con ARQ-D-11/19/20.
