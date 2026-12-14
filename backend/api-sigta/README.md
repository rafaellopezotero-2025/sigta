# API de dominio SIGTA

Este directorio queda reservado para la futura API server-side requerida por la arquitectura para orquestar operaciones clínicas, reservas y cambios de sesión. En esta fase no se eligen framework, runtime, protocolo, endpoints ni contratos. La selección requiere decisiones explícitas de operación y seguridad; no se deriva automáticamente de la existencia de este directorio.

## Límite entre navegador, Supabase y API de dominio

- El navegador puede usar Supabase Auth para iniciar y mantener una sesión, y consumir lecturas de catálogos y operaciones ordinarias que estén expresamente habilitadas por grants y RLS. También podrá usar Storage mediante el JWT del usuario cuando el objeto y sus políticas lo autoricen.
- La interfaz no es una frontera de seguridad: validación de formulario, ocultamiento de botones o identificadores impredecibles no sustituyen autorización del servidor ni RLS.
- La API SIGTA debe mediar reservas, reprogramaciones, cancelaciones y demás transiciones de agenda/turnos con invariantes transaccionales; lecturas y escrituras clínicas; cargas o asociaciones documentales que requieran autorización de dominio; y operaciones cuyo rechazo, rollback o resultado deba correlacionarse y auditarse.
- El límite server-side debe validar el JWT de Supabase Auth, conservar la identidad del actor, verificar permisos y alcance de sede desde datos confiables, validar entradas, aplicar idempotencia cuando corresponda, llamar RPC acotadas con contexto del usuario, propagar un `request_id` generado en el servidor, registrar eventos técnicos o de dominio según su resultado y devolver errores sanitizados.
- Las credenciales administrativas, PostgreSQL privilegiadas y claves `service_role`/`sb_secret_` son exclusivas del servidor y no deben compilarse, almacenarse ni transmitirse al navegador. Preferir contexto del usuario y permisos mínimos; cualquier operación privilegiada excepcional deberá tener alcance y auditoría aprobados.

## Decisiones previas a implementar

Definir runtime/framework y ciclo de soporte; ubicación de despliegue y red privada; contrato y versionado de API; verificación de JWT y preservación de actor; forma de evaluar roles/sedes; identidad de conexión hacia Postgres/RPC; límites de operaciones privilegiadas; propagación de `request_id`; idempotencia y reintentos; canal de auditoría después de rollback; límites de tamaño, rate limits, gestión de secretos, logging sin datos clínicos, métricas, salud, respaldo y recuperación. Estas decisiones deben ser coherentes con [`../../ARQUITECTURA_SIGTA.md`](../../ARQUITECTURA_SIGTA.md) y las aprobaciones institucionales pendientes.

No hay endpoints ni implementación en esta fase. No usar datos clínicos reales.
