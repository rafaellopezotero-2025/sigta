# Supabase en desarrollo

La configuración de Supabase CLI para el stack local está en `config.jsonc`. Este espacio se reserva para desarrollo local y futuras migraciones revisadas. Fase 1 no define tablas clínicas ni datos de prueba y no crea migraciones. La carga de seeds permanece desactivada y la exposición automática de tablas nuevas está desactivada en la configuración inicial. El patrón de ruta de seeds apunta a `supabase/seed/`, donde solo hay documentación y no hay archivos de datos.

## Stack local

1. Instale un runtime de contenedores compatible y la Supabase CLI según documentación oficial.
2. Inicialice la configuración local con `pnpm exec supabase init` cuando corresponda.
3. Revise la configuración generada antes de iniciar servicios con `pnpm exec supabase start`.
4. El stack CLI local es solo desarrollo; no se publica ni se usa como servidor productivo.

Los comandos de inicio requieren Docker/compatible y no se ejecutan automáticamente al instalar dependencias. No use información real de pacientes.

## Diferencia entre CLI local y self-hosted

`config.jsonc` configura el stack efímero/local de Supabase CLI; no es la configuración de la distribución Docker oficial para producción. La instalación futura self-hosted debe partir de la distribución oficial versionada descrita en [`../infra/compose/README.md`](../infra/compose/README.md), y verificar por separado sus servicios, secretos y parámetros. En particular, `db.major_version: 17` solo fija la base del entorno CLI local: antes de adoptar migraciones se debe comprobar compatibilidad con la versión exacta de Supabase self-hosted que se apruebe. No se cambia esta versión en esta fase porque no existe una versión productiva fijada como referencia.

El límite de 50 MiB de Storage de esta configuración es local y no constituye una política productiva aprobada. Los buckets clínicos deberán definirse privados, con límites y tipos permitidos revisados antes de habilitar cargas. La API solo expone `public` y `graphql_public`; `auto_expose_new_tables` permanece en `false`. No se agregan tablas, migraciones, seeds, políticas RLS ni buckets en esta fase.

La aplicación web solo consume URL y publishable key públicas (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Para compatibilidad con instalaciones self-hosted anteriores, el validador también acepta una clave JWT heredada únicamente cuando su claim `role` es `anon`; rechaza `service_role` y claves `sb_secret_`. Los secretos administrativos pertenecen al entorno servidor y no deben llevar prefijo `VITE_`.
