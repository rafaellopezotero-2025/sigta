# SIGTA — Segunda auditoría: revisión documental y recuperación del trabajo local

**Fecha de auditoría:** 17 de diciembre de 2026  
**Repositorio:** rafaellopezotero-2025/sigta  
**Alcance:** inspección local y consultas remotas de solo lectura. No se modificaron archivos, ramas ni referencias locales.

## A. Resumen ejecutivo

Se identificaron tres worktrees locales. El worktree de Fase 3 contiene seis documentos Fase 3.0 modificados, cinco documentos Fase 3.1, cinco documentos Fase 3.2 y cuatro documentos Fase 3.3 sin seguimiento. Ninguno estaba staged.

La rama remota feature/sigta-fase3-preparacion está en 00dacb02b0f3660aeff773a5632446c81228dea7. La rama remota main está en ab61519a2b18b3383e785355229742bf701e77b6. Las consultas se hicieron mediante endpoints GET de GitHub; no se ejecutó fetch ni se cambiaron referencias locales.

El commit local de Fase 3, 70e056cfa3eebe51027d0a83778e31b75850f9a7, tiene el mismo árbol (71dcbc3509f9b6739ddf637d2d186fba8795108b) que el commit remoto 58aef4221a779c3fb892f49adf048e7d0e7f0623, antecesor de la rama remota actual. El SHA de commit es distinto, pero el contenido de ese árbol coincide. Los seis cambios unstaged actuales de Fase 3.0 sí difieren de lo publicado.

El scaffold local de main contiene 35 archivos sin seguimiento que coinciden, todos, con los archivos publicados en el main remoto. También hay cambios locales en README.md y ARQUITECTURA_SIGTA.md que deben preservarse.

No se ejecutaron instalaciones, pruebas, SQL, migraciones, Docker ni despliegues. No se encontraron patrones evidentes de secretos en la revisión heurística y no se encontraron datos sanitarios reales.

## B. Fase 3.0

Las seis versiones base están publicadas en la rama remota. Los cambios unstaged actuales no están publicados.

| Documento | Cambios locales respecto de HEAD | Evaluación |
|---|---|---|
| docs/fase-3/BLOQUEOS_Y_DEPENDENCIAS.md | Normaliza referencias técnicas a F2-T-xx y reemplaza el resumen de recomendaciones por bloqueos, dependencias y condiciones verificables para desbloquear. | Mejora trazabilidad; no aprueba decisiones. |
| docs/fase-3/DECISIONES_INSTITUCIONALES_PROPUESTAS.md | Añade la hipótesis de una institución con varias sedes e identidad de paciente compartida, marcada expresamente como no aprobada. Aclara que identidad común no concede acceso clínico intersede. | La hipótesis no debe convertirse en alcance, ownership o RLS por repetición. |
| docs/fase-3/DECISIONES_TECNICAS_PROPUESTAS.md | Explica que T-xx es el ID canónico y F2-T-xx un alias de procedencia; limita PostgREST directo a vistas/recursos aprobados; detalla auditoría post-rollback, request_id y validación de versiones. | Node/Fastify, PostgreSQL, gateway y demás tecnologías siguen como candidatas. Versiones consultadas el 15 de diciembre requieren revalidación. |
| docs/fase-3/INFORME_PREPARACION_FASE_3.md | Registra el cierre editorial, alcance, estado de publicación anterior y límites de esta revisión local. | Consistente con el estado observado; los cambios actuales siguen locales. |
| docs/fase-3/MATRIZ_ROLES_PERMISOS_PROPUESTA.md | Amplía dominios de permisos y distingue administración, operación y clínica. Aclara que sede, agenda o rol profesional no dan acceso automático a historia clínica. | Matriz propuesta, no política institucional aprobada. |
| docs/fase-3/PLAN_IMPLEMENTACION_BASE_DATOS.md | Refuerza puertas de revisión y autorización expresa antes de migraciones, DDL o RLS ejecutable. | Mantiene separadas las etapas conceptual, lógica y física. |

No se encontró que las modificaciones locales declaren aprobada una decisión pendiente. La hipótesis de identidad compartida de paciente es la de mayor impacto potencial y debe permanecer claramente identificada como hipótesis.

## C. Fase 3.1

Los cinco documentos locales son conceptuales, están sin seguimiento y no aparecen en el árbol remoto consultado.

| Documento | Propósito y contenido | Dependencias y estado |
|---|---|---|
| docs/fase-3-1/MODELO_CONCEPTUAL_DOMINIO.md | Dominios, actores y relaciones en diagrama Mermaid; separa agenda, sesión, turno, atención, evolución y documento. | Revisión conceptual; no prescribe tablas. Depende del alcance institucional y decisiones clínicas/documentales. |
| docs/fase-3-1/DICCIONARIO_ENTIDADES_ATRIBUTOS.md | Atributos conceptuales, obligatoriedad, sensibilidad y restricciones para organización, usuarios, pacientes, agenda, clínica y auditoría. | No define columnas PostgreSQL ni captura aprobada. Depende de minimización, identidad y roles. |
| docs/fase-3-1/RELACIONES_CARDINALIDADES_INVARIANTES.md | Cardinalidades, estados e invariantes de agenda, turnos, recepción, atención, evoluciones y documentos. | Reglas conceptuales; Fase 3.2 precisa algunas cardinalidades de recepción e integridad. |
| docs/fase-3-1/MODELO_CONCEPTUAL_SEGURIDAD.md | Separa identidad Auth, perfil, personal, rol, ámbito, relación asistencial y permiso; define escenarios de denegación. | No contiene policies, grants ni código. Depende de F2-D-01/02/03/15 y T-02/06/11. |
| docs/fase-3-1/DECISIONES_PENDIENTES_MODELO_DATOS.md | Inventario de decisiones institucionales y técnicas, alternativas, impactos y responsables sugeridos. | Todas las alternativas siguen pendientes. Niega expresamente autorización de DDL, RLS ejecutable o implementación. |

No detecté una contradicción material con la arquitectura rectora. Los conceptos opcionales (pertenencia, servicio/área, vínculo documental con evolución) deben mantenerse condicionales al avanzar el diseño.

## D. Fase 3.2

Los cinco archivos locales coinciden en contenido con la versión de GitHub en el commit 00dacb02b0f3660aeff773a5632446c81228dea7.

| Documento | Blob SHA publicado | Alcance |
|---|---|---|
| docs/fase-3-2/MODELO_LOGICO_DATOS.md | 9d434b345bffaef235bfdd85fdb4222282b6adbd | Entidades candidatas, relaciones, integridad e índices. |
| docs/fase-3-2/DICCIONARIO_DATOS.md | 9e7ccc616455be135597842520d3d588d7ff6ee5 | Tipos, sensibilidad, restricciones, bloqueos_recursos, tipos_consulta y snapshots. |
| docs/fase-3-2/DISEÑO_SEGURIDAD_RLS.md | da3c0013d850cdda372c313ebf0e1007c7cee5df | Identidad, ámbitos, matriz RLS conceptual y mínimo privilegio. |
| docs/fase-3-2/DISEÑO_INTEGRIDAD_CONCURRENCIA_AUDITORIA.md | 227c66ab0b6f860aeb59f1731cba55954824f65f | Reservas concurrentes, expiración, idempotencia, agenda, clínica y auditoría. |
| docs/fase-3-2/INFORME_REVISION_FASE_3_2.md | ab4ad2b465870098f96b3fb6b668caacc7762f3d | Trazabilidad, riesgos, bloqueos y dictamen de revisión documental. |

La igualdad de contenido se verificó consultando los archivos de la rama remota y comparando el contenido local. En MODELO_LOGICO_DATOS.md y DISEÑO_INTEGRIDAD_CONCURRENCIA_AUDITORIA.md, los hashes por defecto del checkout diferían; con hash-object --no-filters coinciden con los blobs remotos. El repositorio tiene core.autocrlf=true. No se detectó diferencia semántica.

Hallazgos de consistencia y seguridad:

- La propiedad/visibilidad de pacientes permanece bloqueada por F2-D-15; identidad compartida no concede lectura clínica intersede.
- usuario_rol_sede representa sede; sede_id NULL nunca representa acceso global. Otros ámbitos requieren decisión y FK tipadas.
- Las operaciones de cupo usan lock común y recuento posterior al lock. El vencimiento libera disponibilidad lógicamente por reloj de PostgreSQL y se materializa como expirado dentro del flujo; un worker no es autoridad de cupo.
- Los fallos técnicos tras rollback requieren clasificación server-side y canal restringido de auditoría con request_id. No se presume auditoría automática de Kong o PostgREST.
- Storage permanece privado; conocer un UUID, path o URL no sustituye autorización.
- La regla de coexistencia de bloque y excepción exige aprobación institucional y semántica, agenda común, coherencia temporal y restricciones de dominio. Hasta entonces no es implementable.
- Los snapshots candidatos consultorio_codigo_snapshot y consultorio_nombre_snapshot se distinguen de la FK consultorio_id y siguen pendientes de validación.
- Los documentos no contienen SQL, migraciones ni policies RLS ejecutables.

El commit remoto incluye docs/fase-3-2/SIGTA_FASE_3_2_REVISION.zip (blob 6b8b06a1063a0bac9100ef66bca4855d124c562c, 38.616 bytes). No se descargó ni extrajo. Se agregó antes de los commits a293d5… y 00dacb… que modificaron documentos; por orden temporal podría estar desactualizado, pero no se inspeccionó su contenido.

En una carpeta temporal local existe SIGTA_FASE_3_2_REVIEW_TEMP_caf44d9f948b4a2f89bdbd0edf10b72b con cinco copias de documentos de menor tamaño. No se encontró allí el ZIP. Las copias no se trataron como versiones vigentes.

## E. Fase 3.3

Los cuatro documentos son locales, están sin seguimiento y no aparecen en el árbol remoto consultado.

| Documento | Tema y estado |
|---|---|
| docs/fase-3-3/REGISTRO_CONSOLIDADO_DECISIONES_PENDIENTES.md | Consolida D-xx, F2-D-xx y T-xx sin fusionar IDs distintos. Mantiene estados pendientes. |
| docs/fase-3-3/MATRIZ_IMPACTO_Y_BLOQUEOS.md | Clasifica bloqueos absolutos, parciales y diferibles por dominio; no habilita implementación. |
| docs/fase-3-3/INSTRUMENTO_VALIDACION_INSTITUCIONAL.md | Formulario en blanco con preguntas, autoridad y evidencia; no contiene decisiones precargadas. |
| docs/fase-3-3/INFORME_PREPARACION_FASE_3_3.md | Resume trazabilidad, riesgos y bloqueos; recomienda someter el paquete a validación, no implementar. |

El registro distingue correctamente arquitectura D-15 (alcance institucional) de F2-D-15 (identidad/propiedad de paciente), y D-17 (identificadores) de F2-D-17 (profesional-sede). Su presencia no autoriza iniciar fase posterior.

## F. Scaffold local de main

Los 35 archivos locales sin seguimiento coinciden, por ruta y blob SHA, con los 35 archivos publicados en main remoto. El árbol es:

```text
.
├── .env.example
├── .gitignore
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── apps/web/
│   ├── components.json
│   ├── index.html
│   ├── package.json
│   ├── src/
│   │   ├── app/AppLayout.tsx
│   │   ├── components/BrandMark.tsx
│   │   ├── components/ui/button.tsx
│   │   ├── features/home/HomePage.tsx
│   │   ├── features/home/NotFoundPage.tsx
│   │   ├── main.tsx
│   │   ├── router.tsx
│   │   ├── shared/lib/env.test.ts
│   │   ├── shared/lib/env.ts
│   │   ├── shared/lib/supabase.ts
│   │   ├── shared/lib/utils.ts
│   │   └── styles.css
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── backend/api-sigta/README.md
├── docs/FASE_2_PLAN.md
├── docs/README.md
├── infra/compose/README.md
├── scripts/check-secrets.mjs
└── supabase/
    ├── .gitignore
    ├── README.md
    ├── config.jsonc
    ├── migrations/README.md
    └── seed/README.md
```

Tecnologías observadas: React 19.3.1, TypeScript ~5.9.3, Vite ^8.4.1, React Router ^8.5.3, Tailwind ^4.3.5, Supabase JS ^2.120.0, Supabase CLI ^3.5.0 (lock 3.5.0), pnpm 11.25.0, Zod ^4.6.7 y Vitest ^5.1.2.

Implementa únicamente landing, rutas, componentes visuales, validación de entorno público y cliente Supabase opcional. No implementa Auth UI, roles, pacientes, turnos, agenda, historia clínica, Storage, RLS ni API de dominio.

infra/compose contiene README, no Compose YAML. backend/api-sigta contiene README, no servicio ejecutable. supabase/migrations y supabase/seed contienen documentación; no hay SQL, migraciones ni seeds.

.env.example contiene variables públicas comentadas. .gitignore excluye .env y archivos locales. No existen .env ni .env.local en la raíz de este worktree. La revisión heurística de patrones no encontró coincidencias, pero no constituye certificación de ausencia de secretos. No se encontraron datos sanitarios reales.

En el worktree main también están modificados ARQUITECTURA_SIGTA.md y README.md. El primero contiene seis líneas editoriales pendientes respecto al remoto: actualización de títulos y eliminación de descripciones circunstanciales. README.md amplía el encabezado remoto mínimo con estado del proyecto, requisitos, comandos y enlaces documentales. Ambos cambios siguen locales.

## G. Coherencia, problemas y riesgos

1. Fase 3.0–3.3 mantiene las decisiones como pendientes; las propuestas no deben tratarse como aprobaciones.
2. El mayor riesgo de acceso está en convertir identidad/ámbito administrativo en permiso clínico. F2-D-15 y roles siguen sin resolver.
3. Las transacciones de cupo, idempotencia, expiración y cambios de sesión requieren implementación y pruebas futuras; los documentos no demuestran garantías ejecutadas.
4. Auditoría tras rollback depende de una API y canal restringido aún no implementados.
5. El ZIP remoto se creó antes de las dos últimas correcciones de Fase 3.2; su posible desactualización debe considerarse no verificada.
6. El worktree local main está seis commits detrás de la referencia local origin/main y contiene los 35 archivos del scaffold como untracked, aunque ya están versionados en GitHub. Una actualización local puede colisionar con ellos.
7. La rama local feature/sigta-fase3-preparacion sigue configurada para origin/main, no para origin/feature/sigta-fase3-preparacion.
8. Las decisiones institucionales pendientes incluyen alcance/sedes, roles/ciclo de cuentas, identidad de pacientes, clínica, retención, comunicaciones, capacidad, cambios de sesiones ocupadas, auditoría y continuidad.
9. Las decisiones técnicas pendientes incluyen runtime/contrato API, identidad PostgreSQL, gateway y versiones, secretos/red, concurrencia, Storage, auditoría post-rollback, backups y RPO/RTO.
10. No se verificó funcionalmente el scaffold: no se ejecutaron pruebas, instalación ni build.

## H. Plan seguro de recuperación

1. Preservar los tres worktrees y sus estados locales; no descartar archivos ni cambiar ramas en estos worktrees.
2. Tomar la rama remota feature/sigta-fase3-preparacion en 00dacb… como referencia actual para una futura reconciliación. El commit local 70e… tiene el mismo árbol que el commit remoto antecesor 58aef…, pero no es el mismo objeto de commit.
3. Tratar como cambios locales pendientes los seis documentos de Fase 3.0 y los documentos de Fase 3.1/3.3. Verificar sus diffs antes de publicación.
4. No volver a publicar los cinco documentos de Fase 3.2: ya coinciden con el contenido remoto. Verificar el ZIP por separado en otra tarea autorizada antes de considerarlo vigente.
5. Para main, conservar las dos ediciones locales y los 35 archivos. Reconciliar en un worktree separado solo con autorización expresa.
6. Mantener F2-D, T y decisiones rectoras pendientes hasta contar con autoridad y evidencia institucional.
7. No iniciar SQL, migraciones, RLS ejecutable, funcionalidades ni despliegue sin autorización específica posterior.

## I. Dictamen final

El trabajo local tiene valor y debe preservarse. El scaffold y los documentos de Fase 3.2 ya están publicados con contenido coincidente. Las modificaciones locales de Fase 3.0, los documentos Fase 3.1/3.3 y las ediciones de README/arquitectura requieren revisión y eventual reconciliación.

El entorno puede continuar con revisión documental. Para publicar trabajo adicional, el paso seguro es una reconciliación autorizada en un worktree separado basado en la punta remota actual, con respaldo y diff revisable antes de cualquier commit o push. Esta auditoría no publica esos cambios ni autoriza implementación.

## Evidencia de inspección

Comandos locales: git worktree list --porcelain, git branch -avv, git status --short --branch por worktree, git log, git rev-parse, git rev-list, git diff, git ls-tree, git hash-object y consultas de rutas/archivos.

Consultas remotas de solo lectura: ramas main y feature/sigta-fase3-preparacion, árboles de commits, metadatos de commits, contenidos y blobs de archivos, y comparación desde ab61519…. La rama remota Fase 3 sigue en 00dacb…; main sigue en ab61519….

Estado final: los tres worktrees conservaron el mismo estado que al comenzar; staging vacío. No se ejecutaron fetch, pull, push, commit, SQL, migraciones, instalaciones, pruebas, Docker ni despliegues.
