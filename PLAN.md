# Luka — Financial buddy · Plan de construcción

Planner presupuestal de finanzas personales para el contexto colombiano: ingresos con lógica laboral local (prestaciones sociales, bonos no salariales), gastos por categorías, deudas con simulador de abonos y una sección de aportes (planilla PILA) con recordatorio de pago.

---

## 1. Visión

Una app donde el usuario registra manualmente sus finanzas y Luka hace el trabajo pesado:

- Proyecta lo que realmente recibe y lo que se causa a su favor (prima, cesantías, intereses de cesantías).
- Clasifica gastos en categorías y subcategorías y los compara contra un presupuesto.
- Calcula cuándo saldará cada deuda según los abonos que haga.
- Recuerda pagar la planilla de aportes cada mes.

**Principio guía:** registro manual simple + cálculo automático de todo lo derivable (prestaciones, amortizaciones, aportes).

## 2. Alcance del MVP

**Incluido:**
- Un solo usuario, sin login (app local).
- Registro manual de ingresos y gastos.
- Categorías y subcategorías de gastos (2 niveles), CRUD completo.
- Presupuesto mensual por categoría (opcional por categoría).
- Módulo de deudas con simulador de abonos.
- Módulo de aportes (planilla) con estado pagado/pendiente y recordatorio en la app.
- Dashboard con gráficas.

**Fuera del MVP (backlog):**
- Importación de extractos bancarios (CSV).
- Notificaciones push / correo (el recordatorio del MVP es dentro de la app).
- Multiusuario y sincronización en la nube.
- Categorización automática con IA.
- App móvil nativa (el MVP es web responsive; puede evolucionar a PWA).

## 3. Dominio: reglas del contexto colombiano

### 3.1 Ingresos

Cada fuente de ingreso tiene un **tipo** que determina qué cálculos aplican:

| Tipo | Ejemplo | Genera prestaciones | Base para aportes |
|---|---|---|---|
| Salarial | Salario $3.000.000, contrato indefinido | Sí (prima, cesantías, intereses, vacaciones) | Sí |
| Bono no salarial | Movilidad $1.000.000, alimentación $1.000.000 | No | Configurable |
| Otro | Ingresos ocasionales | No | Configurable |

Sobre el ingreso **salarial** la app proyecta automáticamente:

- **Prima de servicios:** medio salario por semestre → `salario_base × días_trabajados_semestre / 360`. Se muestra como "causado a la fecha" y con fechas esperadas de pago (junio y diciembre).
- **Cesantías:** un salario por año → `salario_base × días_trabajados_año / 360`. Consignación esperada en febrero.
- **Intereses de cesantías:** 12% anual sobre el saldo de cesantías, pago esperado en enero.
- **Vacaciones:** 15 días hábiles por año (solo como dato informativo de provisión).

> Nota: los bonos no salariales no entran en la base de prestaciones — por eso se modelan como fuentes separadas.

### 3.2 Aportes (planilla PILA)

El requerimiento es una sección "Aportes" que recuerde pagar la planilla. Como el esquema puede ser de empleado (descuentos de nómina) o de independiente (paga su propia planilla), el perfil tiene un **esquema de aportes configurable**:

- **Independiente:** `IBC = 40% del ingreso mensual` (mínimo 1 SMMLV). Salud = 12,5% del IBC, pensión = 16% del IBC, ARL opcional según nivel de riesgo.
- **Empleado:** descuentos de nómina: salud 4% + pensión 4% del salario (informativo, no genera recordatorio de pago).

Funcionamiento del módulo:
1. Cada mes se genera un registro de aporte con el valor calculado y una fecha límite (configurable por el usuario; a futuro se puede automatizar con el calendario PILA según los últimos dígitos del documento).
2. La app muestra un recordatorio visible (badge/banner) mientras el aporte del mes esté pendiente, y alerta cuando se acerca o vence la fecha límite.
3. El usuario marca "pagado" y el aporte queda registrado como gasto del mes en la categoría Aportes.

**Todos los valores legales van en una tabla de configuración editable** (SMMLV del año, auxilio de transporte, porcentajes) porque cambian anualmente. Nunca se codifican en duro.

### 3.3 Deudas

Cada deuda registra: nombre, saldo actual, tasa de interés (con su tipo: E.A., M.V. o N.A.M.V.), cuota mínima y día de pago.

Fórmulas del simulador:

- Conversión de tasa efectiva anual a mensual: `i_m = (1 + EA)^(1/12) − 1`
- Meses para saldar con cuota fija `C` y saldo `S`: `n = −ln(1 − S·i_m / C) / ln(1 + i_m)` (válido si `C > S·i_m`; si no, la cuota no cubre intereses y la app lo advierte).
- Simulación de abonos extra: proyección mes a mes (interés del mes = saldo × i_m; abono a capital = pago − interés). Permite comparar escenarios: "solo cuota mínima" vs "cuota + abono de X".

Salidas del simulador: fecha estimada de saldado, intereses totales pagados en cada escenario, ahorro por abonar extra, y tabla + gráfica de amortización.

## 4. Stack recomendado

| Capa | Elección | Por qué |
|---|---|---|
| Framework | Next.js 15 (App Router) + TypeScript | Full-stack en un solo proyecto, fácil de desplegar después |
| UI | Tailwind CSS + shadcn/ui | Componentes listos (formularios, tablas, dialogs) sin diseñar desde cero |
| Gráficas | Recharts | Integración directa con React, cubre barras/torta/líneas/área |
| Base de datos | SQLite (archivo local) + Drizzle ORM | Cero infraestructura, un archivo respaldable; Drizzle da tipos y migraciones |
| Validación | Zod | Un solo esquema para formularios y servidor |
| Fechas/dinero | date-fns + enteros en centavos (o pesos enteros) | Nunca floats para dinero |

**Alternativas si cambian las prioridades:** si se quiere móvil primero, React Native + Expo + SQLite; si se quiere desplegar multiusuario más adelante, migrar SQLite → Postgres (Drizzle lo facilita).

## 5. Arquitectura

```
src/
├── app/                    # Rutas (App Router)
│   ├── page.tsx            # Dashboard
│   ├── ingresos/
│   ├── gastos/             # Movimientos + gestión de categorías
│   ├── presupuesto/
│   ├── deudas/
│   │   └── [id]/           # Detalle + simulador
│   ├── aportes/
│   └── configuracion/
├── components/             # UI compartida (formularios, tablas, charts)
├── db/
│   ├── schema.ts           # Esquema Drizzle
│   └── migrations/
├── lib/
│   ├── engine/             # Motor de cálculo PURO (sin dependencias de UI/DB)
│   │   ├── prestaciones.ts # Prima, cesantías, intereses, vacaciones
│   │   ├── amortizacion.ts # Tasas, cuotas, proyecciones de deuda
│   │   └── pila.ts         # IBC, salud, pensión, ARL
│   ├── money.ts            # Aritmética de dinero, formato COP
│   └── validators.ts       # Esquemas Zod
└── server/                 # Server actions (CRUD)
```

**Regla clave:** `lib/engine/` son funciones puras `(entrada) → resultado`, sin tocar DB ni UI. Es la parte con más lógica de negocio y la más fácil de testear — ahí se concentran los tests unitarios.

## 6. Modelo de datos

```
config_legal      (id, año, smmlv, aux_transporte, pct_salud_emp, pct_pension_emp,
                   pct_salud_ind, pct_pension_ind, pct_ibc, pct_arl)

perfil            (id, nombre, esquema_aportes: 'empleado'|'independiente',
                   dia_limite_planilla, nivel_riesgo_arl)

fuentes_ingreso   (id, nombre, tipo: 'salarial'|'bono'|'otro', monto_mensual,
                   incluye_en_ibc: bool, activa: bool, fecha_inicio)

categorias        (id, nombre, padre_id → categorias.id | null, color, icono)
                   -- padre_id null = categoría; con padre = subcategoría

movimientos       (id, fecha, tipo: 'ingreso'|'gasto', monto,
                   categoria_id → categorias, fuente_ingreso_id → fuentes_ingreso | null,
                   nota)

presupuestos      (id, categoria_id → categorias, periodo 'YYYY-MM', monto)

deudas            (id, nombre, monto_original, saldo_actual, tasa_valor,
                   tasa_tipo: 'EA'|'MV'|'NAMV', cuota_minima, dia_pago, activa: bool)

pagos_deuda       (id, deuda_id → deudas, fecha, monto, es_abono_extra: bool)

aportes           (id, periodo 'YYYY-MM', ibc, valor_salud, valor_pension, valor_arl,
                   total, estado: 'pendiente'|'pagado', fecha_limite, fecha_pago | null,
                   movimiento_id → movimientos | null)
```

Notas:
- Al marcar un aporte como pagado se crea el movimiento de gasto y se enlaza (`movimiento_id`).
- Al registrar un `pago_deuda` se actualiza `saldo_actual` y opcionalmente se crea el movimiento de gasto correspondiente.
- Dinero como enteros (pesos), nunca float.

## 7. Pantallas

1. **Dashboard** — resumen del mes: ingresos vs gastos, gasto por categoría (torta/barras), evolución de saldos de deuda (línea), estado del aporte del mes, prestaciones causadas a la fecha.
2. **Ingresos** — fuentes de ingreso con su tipo; panel de proyección de prima/cesantías/intereses con fechas esperadas.
3. **Gastos** — registro rápido de movimientos (fecha, monto, categoría→subcategoría, nota), lista filtrable por mes/categoría; gestión de categorías con drag para reordenar.
4. **Presupuesto** — monto mensual por categoría vs ejecutado, con barra de progreso y alerta al superar el 80%/100%.
5. **Deudas** — lista con saldo, tasa y cuota; detalle con simulador: slider/campo de abono extra → fecha de saldado, intereses ahorrados, tabla y gráfica de amortización.
6. **Aportes** — historial mensual, valor calculado del periodo, botón "marcar pagado", banner de recordatorio mientras esté pendiente.
7. **Configuración** — perfil (esquema de aportes, día límite), valores legales del año, respaldo/exportación de datos.

## 8. Roadmap por fases

### Fase 0 — Fundaciones (0,5–1 día)
Proyecto Next.js + TypeScript + Tailwind + shadcn/ui, Drizzle + SQLite con esquema completo y seed (`config_legal` del año, categorías por defecto). Layout con navegación.
✅ *Criterio: la app corre, la DB migra, se navega entre secciones vacías.*

### Fase 1 — Motor de cálculo (1–2 días)
`lib/engine/` completo con tests unitarios: prestaciones, conversión de tasas y amortización, PILA. **Se hace primero porque no depende de nada y es el corazón del valor.**
✅ *Criterio: tests verdes con casos conocidos (ej. salario 3M → prima semestral 1,5M; tasa 24% EA → 1,809% mensual).*

### Fase 2 — Ingresos y perfil (1–2 días)
CRUD de fuentes de ingreso, perfil con esquema de aportes, panel de proyección de prestaciones conectado al engine.
✅ *Criterio: con salario 3M + bonos 2M registrados, la app muestra prestaciones proyectadas correctas y el total mensual disponible.*

### Fase 3 — Gastos, categorías y presupuesto (2–3 días)
CRUD de categorías/subcategorías, registro y listado de movimientos, presupuestos mensuales con ejecutado.
✅ *Criterio: registrar un gasto toma <10 segundos; el presupuesto refleja el gasto al instante.*

### Fase 4 — Deudas y simulador (2–3 días)
CRUD de deudas, registro de pagos, simulador de escenarios con gráfica de amortización.
✅ *Criterio: para una deuda dada, "¿en qué fecha la saldo si abono X extra al mes?" se responde en una pantalla.*

### Fase 5 — Aportes y recordatorio (1–2 días)
Generación automática del aporte del periodo, cálculo según esquema, marcar pagado → movimiento, banner de recordatorio global.
✅ *Criterio: el 1° del mes aparece el aporte pendiente con su valor; al pagarlo queda en el historial y en gastos.*

### Fase 6 — Dashboard y pulido (2 días)
Gráficas del dashboard, estados vacíos, formato COP consistente, exportación CSV de movimientos, respaldo del archivo SQLite.
✅ *Criterio: en una sola pantalla se entiende el estado financiero del mes.*

**Total estimado: ~2 semanas de trabajo efectivo.**

## 9. Riesgos y decisiones abiertas

- **Esquema laboral real:** el enunciado mezcla contrato indefinido (prestaciones) con pagar planilla propia (independiente). Se resuelve con el esquema configurable de §3.2 — verificar con el uso real cuál aplica.
- **Valores legales cambian cada año** (SMMLV, auxilio): mitigado con `config_legal` editable; la app avisa en enero si no se han actualizado.
- **Recordatorios:** en una app web local solo son visibles al abrirla. Si se necesita notificación real, el camino es PWA + Notification API o un cron externo (backlog).
- **Tasas de deuda:** los bancos publican tasas en formatos distintos (EA, MV, NAMV) — el formulario debe aceptar el tipo explícitamente para no inducir errores.

## 10. Backlog futuro

- Calendario PILA real (fecha límite por dígitos del documento).
- Importación CSV de extractos bancarios con mapeo de categorías.
- PWA instalable con notificaciones.
- Metas de ahorro y fondo de emergencia.
- Estrategias de pago de deudas (avalancha vs bola de nieve) comparadas automáticamente.
- Multiusuario + despliegue en la nube (migración a Postgres).
