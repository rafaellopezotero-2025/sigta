# Docker Compose y Supabase self-hosted

## Desarrollo local

La Supabase CLI inicia el stack local oficial mediante un runtime de contenedores. El comando `pnpm exec supabase start` es para desarrollo y no configura un servidor de producción.

## Instalación futura en Ubuntu

No se incluye un Compose recortado ni se despliegan servicios en Fase 1. Para una instalación aprobada, partir de la distribución Docker oficial de Supabase, fijando una versión compatible y registrándola junto con su origen. Seguir la guía oficial de self-hosting, revisar todos los servicios, volúmenes, dominios, puertos, TLS, backups, monitoreo y actualización antes de operar.

Flujo futuro, ejecutado por personal autorizado en el servidor designado:

1. Confirmar versión de Ubuntu, Docker Engine y plugin Compose compatibles con la versión fijada de Supabase.
2. Obtener la distribución oficial versionada; no reconstruir ni simplificar su Compose desde este repositorio.
3. Usar la plantilla `.env.example` oficial correspondiente y generar credenciales únicas con los mecanismos oficiales. No copiar valores de ejemplo a producción.
4. Mantener el archivo de entorno fuera del control de versiones, restringir permisos y respaldar secretos de forma segura.
5. Revisar exposición de red; publicar solo los puntos de entrada necesarios tras proxy/TLS y controles aprobados.
6. Validar configuración, política de backups/restauración, actualización y respuesta ante incidentes antes de habilitar uso institucional.

La instalación productiva requiere aprobación y decisiones institucionales pendientes. Esta guía no configura servicios, firewall, certificados, DNS, credenciales ni bases de datos.

## Fuentes oficiales

- [Self-hosting Supabase with Docker](https://supabase.com/docs/guides/self-hosting/docker)
- [Supabase local development](https://supabase.com/docs/guides/local-development)
