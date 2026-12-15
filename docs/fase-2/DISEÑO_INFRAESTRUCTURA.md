# SIGTA — Diseño de infraestructura self-hosted

**Estado:** propuesta para revisión; no desplegada ni validada en Ubuntu.
**Restricciones:** Supabase autohospedado; sin Supabase Cloud ni dependencia de Lovable.

## 1. Componentes y límites

```mermaid
flowchart LR
  U[Usuario navegador] -->|HTTPS| GW[Gateway de entrada]
  GW --> FE[Frontend React servido estáticamente]
  FE --> API[api-sigta]
  FE --> AUTH[Supabase Auth]
  API --> ST[Supabase Storage privado]
  API -->|JWT de usuario + RPC| GW[Gateway Supabase]
  GW --> REST[PostgREST / funciones de dominio]
  REST --> DB[(PostgreSQL)]
  API -. error post-rollback, login de auditoría restringido .-> DB
  AUTH --> DB
  ST --> DB
  ST --> OBJ[(Volumen de objetos)]
  GW -. administración restringida .-> STUDIO[Supabase Studio]
  API --> AUD[Auditoría y logs protegidos]
```

El frontend no contiene secretos. La API de dominio valida JWT y autorización de negocio; para operación normal reenvía el JWT de usuario a RPC/PostgREST y no utiliza `service_role`. PostgreSQL aplica integridad, transacción y RLS bajo contexto autenticado. Una ruta SQL separada y restringida solo se evalúa para registrar errores después del rollback; no es un canal general de bypass. Supabase provee Auth y Storage autohospedados. PostgreSQL y los volúmenes permanecen en red privada. Studio es una herramienta administrativa y no se expone públicamente; sus usuarios y acceso se restringen por red y autenticación.

## 2. Compose por ambiente

- Usar la configuración oficial de Supabase self-hosted como base revisada y versionada; mantener adaptaciones de SIGTA pequeñas, documentadas y con versiones/imágenes fijadas.
- Separar plantillas de desarrollo, staging y producción mediante archivos/variables explícitos; no reutilizar claves ni volúmenes entre ambientes.
- Desarrollo local: CLI y `supabase/config.jsonc` para ciclo local; esto no equivale al despliegue self-hosted productivo.
- Staging/producción: Compose del stack self-hosted y API/frontend; secretos inyectados fuera del repositorio, persistencia en volúmenes y política de respaldo/restauración probada.
- No copiar valores de ejemplo de la documentación oficial a un entorno real. Generar secretos criptográficamente aleatorios y controlar rotación.
- Exponer solo gateway HTTPS; PostgreSQL, API administrativa, servicios internos y métricas quedan en redes privadas/restringidas.
- Healthchecks y dependencias de arranque deben reflejar readiness real; reinicio no sustituye recuperación de base o integridad.

### Punto de decisión sobre gateway

`ARQUITECTURA_SIGTA.md` especifica Kong para API Supabase; documentación de Supabase self-hosted ha mostrado Compose con Envoy predeterminado y Kong disponible como alternativa. Son implementaciones/generaciones de gateway distintas: cambian imagen/configuración, formato de rutas, filtros/plugins disponibles, puertos, soporte de operación y proceso de actualización. No asumir que un plugin Kong tiene equivalente idéntico en Envoy ni que Envoy incorpora automáticamente políticas del gateway anterior. El proxy inverso TLS perimetral de SIGTA tampoco se debe confundir con el gateway interno que enruta Auth/REST/Storage.

La decisión se contrasta con el tag o commit concreto del repositorio oficial de Compose que se vaya a desplegar, su matriz de compatibilidad Supabase/PostgreSQL, configuración y documentación de ese release. Registrar un ADR que compare soporte/mantenimiento, rutas y headers requeridos, TLS/perímetro, rate limits, exposición de Studio, configuración/rotación, observabilidad, actualización/rollback y pruebas. Hasta entonces la arquitectura rectora sigue nombrando Kong y esta propuesta solo documenta la discrepancia; no afirma que Kong ni Envoy esté instalado o elegido. Ninguno se considera sistema de auditoría de dominio.

## 3. Ambientes y configuración

| Ambiente | Propósito | Datos | Secretos | Acceso |
|---|---|---|---|---|
| Local | Desarrollo aislado y pruebas | Seeds ficticios | Valores locales descartables | Solo equipo desarrollador |
| Integración/staging | Validación funcional, RLS y actualización | Sintéticos; sin datos sanitarios reales | Secretos propios con rotación | Acceso restringido |
| Producción | Operación institucional | Datos reales sujetos a políticas aprobadas | Gestor seguro/secretos del host, mínimo privilegio | HTTPS y controles operativos |

Variables por ambiente deben documentarse con nombre, consumidor y si son públicas/secretas. Las variables `VITE_*` se consideran públicas y nunca reciben secretos. La URL pública/anon key puede ser necesaria en cliente según el flujo, pero no reemplaza Auth/RLS; `service_role`, claves JWT, credenciales DB y claves Storage quedan solo en servidor.

## 4. Redes y persistencia

- Redes Compose separadas para entrada y tráfico interno; publicar únicamente puertos necesarios en el host.
- PostgreSQL sin puerto público por defecto; acceso de administración por canal restringido y auditado.
- Volúmenes persistentes independientes para base, objetos y configuración. Definir permisos del host, cifrado de disco/backup y capacidad.
- TLS termina en gateway/proxy aprobado. HSTS, límites de solicitud y protección de fuerza bruta se definen y prueban en la capa seleccionada.
- API de dominio desplegable con usuario no root, filesystem mínimo y acceso de red solo a servicios necesarios.

## 5. Backups, actualización y observabilidad

- Backups cifrados de PostgreSQL y Storage coordinados para consistencia, con RPO/RTO institucionales pendientes.
- Definir punto de recuperación común: coordinar base consistente (backup base + WAL/PITR si se selecciona), snapshot/versión de objetos Storage y manifiesto con instante, versión y hashes. La tabla de metadatos y el objeto deben restaurarse al mismo corte; si la plataforma no ofrece snapshot atómico, pausar brevemente escrituras de documentos o usar protocolo de generación/confirmación que permita reconciliar objetos.
- Cifrar en tránsito y reposo; guardar claves de backup separadas de los datos, con acceso mínimo y procedimiento de recuperación de clave probado. Copias fuera de host y de dominio de fallo; snapshots del mismo volumen no bastan.
- Ensayar restauración en ambiente aislado; monitorear éxito, duración y antigüedad del último respaldo.
- Probar integridad referencial, versión/objeto y SHA-256, Auth, permisos RLS/Storage y descarga privada antes de habilitar servicio. Repetir ensayos periódicos, registrar resultado y medir RPO/RTO efectivo frente al aprobado.
- Fijar tags/digests de imágenes y registrar versiones de Supabase, PostgreSQL y API. Actualizar en staging, revisar cambios y rollback antes de producción.
- Logs estructurados con `request_id`, actor técnico/resultado mínimo, sin PHI ni secretos; proteger acceso y retención.
- Alertas de disponibilidad, espacio de volúmenes, errores, expiración TLS y fallos de backup. La retención y operación de métricas requieren aprobación.

### Recuperación ante desastres

Definir responsables y runbook para pérdida de host, corrupción de base, indisponibilidad de Storage y compromiso de credenciales. La recuperación parte de host limpio, restauración de PostgreSQL y objetos desde copias cifradas coherentes, rotación de secretos afectados y verificación de integridad, Auth, RLS y acceso documental. Ensayar periódicamente en red aislada, medir RPO/RTO y conservar evidencia. No reabrir servicio hasta validar seguridad y consistencia clínica. Los destinos de backup, retención y objetivos se aprueban institucionalmente; no se asume que snapshots del mismo host constituyen backup.

## 6. Instalación Ubuntu: secuencia futura

No se ejecuta en esta fase. Cuando se autorice: preparar host soportado y endurecido; Docker Engine/Compose según documentación oficial; DNS/TLS y firewall; secretos y volúmenes; desplegar primero staging desde Compose versionado; aplicar migraciones revisadas; verificar Auth, RLS y Storage; ensayar backup/restore; completar checklist institucional antes de producción. Registrar versiones y evidencia. No instalar en hosts con datos reales durante pruebas.

## 7. Decisiones pendientes

Gateway (Kong/Envoy por versión concreta; requiere ADR), dominio y terminación TLS, operación/rotación de secretos, consistencia y destino de backup, cifrado/gestión de claves, retención, objetivos RPO/RTO, almacenamiento, monitorización, frecuencia/evidencia de restauración, método de actualización y límites de acceso administrativo. El `db.major_version` local 17 y límite local de Storage no constituyen decisiones de producción.

## 8. Referencias oficiales

- [Supabase self-hosting con Docker](https://supabase.com/docs/guides/self-hosting/docker)
- [Supabase self-hosting overview](https://supabase.com/docs/guides/self-hosting)
- [Supabase local development](https://supabase.com/docs/guides/local-development)
