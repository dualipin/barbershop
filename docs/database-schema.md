# Esquema de Base de Datos y Modelos — Barbería Jadhi

**Versión del esquema:** 1.0 (Diseño inicial alineado a `docs/requerimientos.md` v3.3)  
**Última actualización:** 2026-12-11  
**Stack:** Laravel 13 · PHP 8.3+ · SQLite (dev) / MySQL 8+ o PostgreSQL 15+ (prod)

---

## 1. Reglas de Gobernanza y Trazabilidad

Este documento es la **fuente de verdad** del modelo de datos del proyecto.

1. **Sincronización obligatoria:** Toda nueva migración en `database/migrations/` debe reflejarse en este archivo en el mismo commit/PR (actualizando la tabla correspondiente, el bloque DBML y el **Registro de Migraciones** en la sección 8).
2. **Convención de nombres:** Tablas, columnas, llaves foráneas y modelos Eloquent en **inglés estándar de Laravel** (`snake_case` plural para tablas, `PascalCase` singular para modelos). Documentación y comentarios de negocio en español.
3. **Portabilidad de motor:**
   - **Estados y tipos cerrados:** Se almacenan como `string` (`VARCHAR`) validados en aplicación mediante **PHP 8.3 Backed Enums** (`app/Enums/`). No se usan `ENUM` nativos de SQL para mantener 100% de compatibilidad entre SQLite, MySQL y PostgreSQL.
   - **Montos de dinero:** `DECIMAL(10, 2)` en todas las columnas monetarias.
   - **Metadatos y configuraciones estructuradas:** `JSON`.
4. **Integridad histórica:**
   - Entidades maestras (`users`, `barbers`, `clients`, `services`, `products`) usan **`SoftDeletes`** (`deleted_at`) para no romper historiales de citas, ventas, reseñas ni liquidaciones.
   - Tablas de auditoría y libros mayores (`audit_logs`, `cash_movements`, `inventory_movements`) son **estrictamente inmutables (append-only)**: solo se insertan registros; las correcciones se registran como movimientos de ajuste o reversión.
   - **Snapshots de precio y comisión:** Las citas, pedidos y ventas guardan el precio/tasa vigente al momento de la operación; cambios posteriores en el catálogo nunca alteran el historial.

---

## 2. Depuración respecto al borrador inicial

| Cambio | Acción | Motivo (según `docs/requerimientos.md` v3.3) |
|---|---|---|
| `atenciones` | **Eliminada** | Unificada en `sales` + `sale_items`. Un cobro rápido del barbero puede mezclar servicio + productos o ser solo productos en mostrador; mantener `atenciones` duplicaba precios, estados y rompía cobros mixtos. |
| `gastos` | **Eliminada** | Unificada dentro de `cash_movements` (`type = 'expense'`), evitando dispersar egresos entre múltiples tablas al hacer el corte de caja. |
| `empleados.tipo_pago` | **Omitida (Fase 2)** | Los sueldos fijos están fuera de alcance en Fase 1 (sección 8 y 10). Se agregará cuando se definan sus reglas de liquidación y caja. |
| `ventas_caja.metodo_pago` (`tarjeta`, `link_pago`) | **Depurada** | Fase 1 acepta únicamente `cash` y `transfer`. Se separa en `sale_payments` para soportar **pagos divididos** del administrador. |
| `notificaciones` custom (`canal = whatsapp`) | **Reemplazada** | Se usa la tabla nativa `notifications` de Laravel (`uuid`, `notifiable`, `data` JSON) con canales desacoplados (`database`, `mail` Gmail), lista para sumar WhatsApp/SMS en Fase 2 sin migraciones. |
| `fotos_trabajo.tipo` (`perfil` / `trabajo`) | **Simplificada** | La foto de perfil vive en `users.avatar_path`. `portfolio_photos` queda exclusiva para trabajos realizados con `barber_id` y `service_id` obligatorios (`NOT NULL`). |
| `cash_registers` + `cash_movements` | **Agregadas** | Requeridas para apertura con fondo inicial, cobros previos a apertura que se enlazan después, egresos por adelantos/gastos/liquidaciones y corte de caja auditable. |
| `sale_discounts` | **Agregada** | Requerida para trazabilidad inmutable de descuentos rápidos del barbero, motivos, cupones, topes con autorización pendiente y alertas diarias. |
| `client_guests` | **Agregada** | Soporta *"¿Para quién es la cita?"* (*"Para: Mateo"*) recordando personas frecuentes sin contaminar el directorio de clientes. |
| `barber_schedules` + `schedule_blocks` | **Agregadas** | Separan el horario general del negocio (`business_schedules`) del turno individual de cada barbero y de bloqueos/avisos de ausencia por fechas. |
| `package_services` + `promotion_items` | **Agregadas** | Soportan paquetes de servicios dentro del catálogo único y promociones ligadas a servicios/productos específicos. |

---

## 3. Mapa General de Tablas (27 tablas de negocio + infraestructura Laravel)

| Dominio | Tablas |
|---|---|
| **Infraestructura Laravel (existentes)** | `users` (extendida), `password_reset_tokens`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `passkeys`, `notifications` |
| **Equipo y Clientes** | `barbers`, `clients`, `client_guests` |
| **Catálogo y Promociones** | `services`, `package_services`, `barber_service`, `promotions`, `promotion_items` |
| **Agenda y Asistencia** | `business_schedules`, `barber_schedules`, `schedule_blocks`, `appointments`, `attendances` |
| **Inventario y Tienda** | `products`, `inventory_movements`, `shipping_zones`, `orders`, `order_items` |
| **Ventas, Caja y Liquidaciones** | `cash_registers`, `sales`, `sale_items`, `sale_payments`, `sale_discounts`, `barber_advances`, `barber_settlements`, `cash_movements` |
| **Contenido y Sistema** | `portfolio_photos`, `reviews`, `settings`, `audit_logs` |

---

## 4. Diagrama Entidad-Relación (Resumen)

```mermaid
erDiagram
    users ||--o| barbers : "perfil barbero"
    users ||--o| clients : "cuenta Google"
    clients ||--o{ client_guests : "terceros frecuentes"
    clients ||--o{ appointments : "reserva"
    barbers ||--o{ appointments : "atiende"
    services ||--o{ appointments : "corte/paquete"

    barbers }o--o{ services : "barber_service"
    services ||--o{ package_services : "paquete"
    barbers ||--o{ barber_schedules : "turno semanal"
    barbers ||--o{ schedule_blocks : "ausencias/bloqueos"
    barbers ||--o{ attendances : "asistencia"

    clients ||--o{ orders : "compra web"
    shipping_zones ||--o{ orders : "envio"
    orders ||--|{ order_items : "productos"
    products ||--o{ order_items : "sku"
    products ||--o{ inventory_movements : "kardex"

    cash_registers ||--o{ sales : "cobros del dia"
    cash_registers ||--o{ cash_movements : "libro mayor"
    appointments ||--o| sales : "cobro cita"
    orders ||--o| sales : "cobro pedido"
    sales ||--|{ sale_items : "servicios/productos"
    sales ||--|{ sale_payments : "efectivo/transferencia"
    sales ||--o{ sale_discounts : "auditoria descuentos"
    promotions ||--o{ sale_discounts : "cupon/promo"

    barbers ||--o{ barber_advances : "adelantos"
    barbers ||--o{ barber_settlements : "liquidaciones"
    barber_settlements ||--o{ barber_advances : "descuenta"

    sale_items ||--o| reviews : "1 resena por servicio"
    barbers ||--o{ portfolio_photos : "trabajos"
    services ||--o{ portfolio_photos : "corte"
```

---

## 5. Especificación Detallada por Dominio

### 5.1 Acceso, Usuarios y Equipo

#### `users` *(tabla existente de Laravel 13 + columnas de extensión)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `name` | `string` | NOT NULL | Nombre completo (o tomado de Google) |
| `role` | `string(20)` | NOT NULL, INDEX | Enum `UserRole`: `admin`, `barber`, `client` |
| `username` | `string(60)` | NULL, UNIQUE | Solo `admin` y `barber` (ej. `ADMIN`) |
| `email` | `string` | NULL, UNIQUE | Obligatorio para Google/clientes; opcional o único para personal |
| `phone` | `string(20)` | NULL, UNIQUE | Login alternativo del personal y teléfono único de contacto |
| `google_id` | `string` | NULL, UNIQUE | ID OAuth de Google (clientes) |
| `avatar_path` | `string` | NULL | Foto de perfil (URL de Google o ruta en storage) |
| `email_verified_at` | `timestamp` | NULL | |
| `password` | `string` | NULL | NULL para clientes (solo Google); mínimo 8 chars para personal |
| `must_change_password` | `boolean` | DEFAULT `false` | `true` en el usuario `ADMIN` inicial |
| `is_active` | `boolean` | DEFAULT `true`, INDEX | Control de acceso general |
| `two_factor_*` | *(Fortify)* | NULL | Columnas nativas de Fortify ya migradas |
| `remember_token` | `string(100)` | NULL | |
| `timestamps` / `softDeletes` | `timestamp` | NULL | `created_at`, `updated_at`, `deleted_at` |

#### `barbers` *(Modelo: `Barber`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `user_id` | `foreignId` | UNIQUE, FK → `users.id` | Relación 1:1 con cuenta de usuario |
| `specialty` | `string(120)` | NULL | Especialidad visible en tarjetas públicas |
| `bio` | `text` | NULL | Descripción breve para "Nuestros barberos" |
| `commission_rate` | `decimal(5,2)` | DEFAULT `0.00` | Porcentaje de comisión sobre servicios cobrados (ej. `50.00`) |
| `can_operate_cash_register` | `boolean` | DEFAULT `false` | Permiso especial "Puede operar caja" |
| `hire_date` | `date` | NULL | Fecha de ingreso |
| `status` | `string(20)` | DEFAULT `'active'`, INDEX | Enum `BarberStatus`: `active`, `on_leave`, `inactive` |
| `availability_status` | `string(20)` | DEFAULT `'offline'` | Enum `BarberAvailability`: `available`, `busy`, `offline` |
| `display_order` | `unsignedSmallInteger` | DEFAULT `0` | Orden en la página pública |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

---

### 5.2 Clientes y Terceros

#### `clients` *(Modelo: `Client`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `user_id` | `foreignId` | NULL, UNIQUE, FK → `users.id` | NULL cuando es cliente provisional creado en servicio sin cita |
| `name` | `string` | NOT NULL | Nombre del cliente (editable si es provisional) |
| `phone` | `string(20)` | NULL, INDEX | Usado para vincular automáticamente provisional + Google |
| `email` | `string` | NULL, INDEX | Sincronizado con `users.email` si tiene cuenta |
| `is_provisional` | `boolean` | DEFAULT `false`, INDEX | `true` = creado al vuelo en walk-in |
| `notes` | `text` | NULL | Preferencias de corte (ej. "navaja baja en patillas") |
| `booking_suspended_at` | `timestamp` | NULL | Fecha en que se suspendió por 3 inasistencias |
| `booking_suspended_reason` | `string` | NULL | Motivo visible para cliente y admin |
| `notification_preferences` | `json` | NULL | Interruptores del perfil (recordatorios cita, regreso, etc.) |
| `merged_into_client_id` | `foreignId` | NULL, FK → `clients.id` | Trazabilidad cuando se fusionan duplicados |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

#### `client_guests` *(Modelo: `ClientGuest`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `client_id` | `foreignId` | NOT NULL, FK → `clients.id` | Dueño de la cuenta que reserva |
| `name` | `string(120)` | NOT NULL | Nombre recordado (ej. "Mateo") |
| `timestamps` | `timestamp` | NULL | UNIQUE (`client_id`, `name`) |

---

### 5.3 Catálogo de Servicios, Paquetes y Promociones

#### `services` *(Modelo: `Service`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `name` | `string(120)` | NOT NULL | Nombre del corte o paquete |
| `description` | `text` | NULL | |
| `category` | `string(60)` | NULL, INDEX | Categoría visual |
| `photo_path` | `string` | NULL | Fotografía representativa |
| `duration_minutes` | `unsignedSmallInteger` | NOT NULL | Duración para cálculo de agenda |
| `appointment_price` | `decimal(10,2)` | NOT NULL | Tarifa principal (con cita) |
| `walk_in_price` | `decimal(10,2)` | NOT NULL | Tarifa sin cita |
| `suggested_return_days` | `unsignedSmallInteger` | NULL | Días sugeridos para recordatorio de regreso (ej. 21, 14) |
| `is_package` | `boolean` | DEFAULT `false`, INDEX | `true` si es paquete compuesto (ej. "Corte + barba") |
| `is_active` | `boolean` | DEFAULT `true`, INDEX | |
| `display_order` | `unsignedSmallInteger` | DEFAULT `0` | |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

#### `package_services` *(Tabla pivote)*
| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `package_id` | `foreignId` | PK, FK → `services.id` | Servicio con `is_package = true` |
| `service_id` | `foreignId` | PK, FK → `services.id` | Servicio individual incluido |

#### `barber_service` *(Tabla pivote)*
| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `barber_id` | `foreignId` | PK, FK → `barbers.id` | |
| `service_id` | `foreignId` | PK, FK → `services.id` | |

#### `promotions` *(Modelo: `Promotion`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `name` | `string(120)` | NOT NULL | |
| `description` | `text` | NULL | |
| `type` | `string(20)` | NOT NULL | Enum `PromotionType`: `percentage`, `fixed_amount`, `two_for_one`, `bundle` |
| `value` | `decimal(10,2)` | NOT NULL | Porcentaje o monto según `type` |
| `coupon_code` | `string(40)` | NULL, UNIQUE | Opcional; si es NULL se aplica automáticamente si coincide |
| `starts_at` | `date` | NOT NULL, INDEX | |
| `ends_at` | `date` | NOT NULL, INDEX | |
| `max_uses` | `unsignedInteger` | NULL | Límite total de usos (NULL = ilimitado) |
| `uses_count` | `unsignedInteger` | DEFAULT `0` | Contador actualizado al aplicar |
| `image_path` | `string` | NULL | Imagen promocional para portada/app |
| `applies_to_all` | `boolean` | DEFAULT `false` | Si `false`, aplica solo a `promotion_items` |
| `is_active` | `boolean` | DEFAULT `true`, INDEX | |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

#### `promotion_items` *(Modelo: `PromotionItem`)*
| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `promotion_id` | `foreignId` | NOT NULL, FK → `promotions.id` | |
| `promotable_type` | `string` | NOT NULL | Polimórfico: `Service` o `Product` |
| `promotable_id` | `unsignedBigInteger` | NOT NULL | INDEX (`promotable_type`, `promotable_id`) |

---

### 5.4 Horarios, Bloqueos, Agenda y Asistencia

#### `business_schedules` *(Modelo: `BusinessSchedule`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `day_of_week` | `unsignedTinyInteger` | UNIQUE | `1` = lunes … `7` = domingo |
| `day_type` | `string(20)` | NOT NULL | Enum `BusinessDayType`: `closed`, `walk_in_only`, `appointments` |
| `open_time` | `time` | NULL | NULL si `day_type = 'closed'` |
| `close_time` | `time` | NULL | NULL si `day_type = 'closed'` |
| `timestamps` | `timestamp` | NULL | |

#### `barber_schedules` *(Modelo: `BarberSchedule`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | |
| `day_of_week` | `unsignedTinyInteger` | NOT NULL | `1` = lunes … `7` = domingo. UNIQUE (`barber_id`, `day_of_week`) |
| `is_working` | `boolean` | DEFAULT `true` | |
| `start_time` | `time` | NULL | |
| `end_time` | `time` | NULL | |
| `timestamps` | `timestamp` | NULL | |

#### `schedule_blocks` *(Modelo: `ScheduleBlock`)*
Cubre avisos de ausencia de barberos, vacaciones, bloqueos manuales de horarios y días festivos del negocio.
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `barber_id` | `foreignId` | NULL, FK → `barbers.id` | NULL = bloqueo global de la barbería |
| `type` | `string(25)` | NOT NULL | Enum `ScheduleBlockType`: `absence_notice`, `vacation`, `manual_block`, `holiday` |
| `status` | `string(20)` | DEFAULT `'approved'`, INDEX | Enum `ScheduleBlockStatus`: `pending`, `approved`, `rejected` |
| `starts_at` | `datetime` | NOT NULL, INDEX | Inicio del bloqueo |
| `ends_at` | `datetime` | NULL, INDEX | NULL = indefinido hasta reactivación manual |
| `reason` | `text` | NULL | Motivo (visible para admin; fecha de regreso visible en público) |
| `reported_by_user_id` | `foreignId` | NOT NULL, FK → `users.id` | Quién lo registró (barbero o admin) |
| `approved_by_user_id` | `foreignId` | NULL, FK → `users.id` | Admin que aprobó/rechazó |
| `timestamps` | `timestamp` | NULL | |

#### `appointments` *(Modelo: `Appointment`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `client_id` | `foreignId` | NOT NULL, FK → `clients.id` | Quién reservó |
| `guest_name` | `string(120)` | NULL | Si es para otra persona (ej. "Mateo") |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | Barbero asignado actual |
| `original_barber_id` | `foreignId` | NULL, FK → `barbers.id` | Si fue reasignada por ausencia del barbero original |
| `service_id` | `foreignId` | NOT NULL, FK → `services.id` | Servicio o paquete reservado |
| `starts_at` | `datetime` | NOT NULL, INDEX | Inicio agendado |
| `ends_at` | `datetime` | NOT NULL | Calculado con `duration_minutes` al reservar |
| `status` | `string(20)` | NOT NULL, INDEX | Enum `AppointmentStatus`: `pending`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show` |
| `quoted_price` | `decimal(10,2)` | NOT NULL | Snapshot del `appointment_price` al momento de reservar |
| `notes` | `text` | NULL | Notas puntuales de la cita |
| `started_at` | `timestamp` | NULL | Momento en que el barbero tocó "Iniciar" |
| `completed_at` | `timestamp` | NULL | Momento en que se completó |
| `cancelled_at` | `timestamp` | NULL | |
| `cancelled_by_user_id` | `foreignId` | NULL, FK → `users.id` | |
| `cancellation_reason` | `string` | NULL | |
| `no_show_marked_at` | `timestamp` | NULL | Cuando se marcó inasistencia (tras 15 min de tolerancia) |
| `no_show_waived_at` | `timestamp` | NULL | Si el admin anuló la falta marcada por error |
| `no_show_waived_by` | `foreignId` | NULL, FK → `users.id` | |
| `no_show_waived_reason` | `string` | NULL | |
| `reminder_sent_at` | `timestamp` | NULL | Evita duplicar recordatorio de 24h |
| `timestamps` | `timestamp` | NULL | INDEX compuesto (`barber_id`, `starts_at`, `status`) |

> **Concurrencia de reserva:** Al confirmar una cita, se valida en transacción (lock por barbero/fecha) que no exista otra cita en estado `pending`, `confirmed` o `in_progress` que traslape `[starts_at, ends_at)`.

#### `attendances` *(Modelo: `Attendance`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | |
| `work_date` | `date` | NOT NULL | UNIQUE (`barber_id`, `work_date`) |
| `check_in_at` | `datetime` | NULL | |
| `check_out_at` | `datetime` | NULL | |
| `status` | `string(20)` | NOT NULL | Enum `AttendanceStatus`: `present`, `late`, `absent`, `excused_absence` |
| `notes` | `string` | NULL | Motivo de corrección manual del admin |
| `adjusted_by_user_id` | `foreignId` | NULL, FK → `users.id` | Si el admin corrigió el registro |
| `timestamps` | `timestamp` | NULL | |

---

### 5.5 Inventario, Productos y Tienda en Línea

#### `products` *(Modelo: `Product`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `name` | `string(120)` | NOT NULL | |
| `type` | `string(20)` | NOT NULL, INDEX | Enum `ProductType`: `supply` (insumo interno), `retail` (venta pública) |
| `description` | `text` | NULL | |
| `photo_path` | `string` | NULL | |
| `category` | `string(60)` | NULL, INDEX | |
| `price` | `decimal(10,2)` | NULL | Obligatorio si `type = 'retail'`, NULL si `supply` |
| `stock` | `integer` | DEFAULT `0` | Existencia física total |
| `stock_reserved` | `integer` | DEFAULT `0` | Unidades apartadas por pedidos web pendientes/pagados |
| `min_stock` | `integer` | DEFAULT `0` | Umbral de alerta de stock bajo |
| `unit` | `string(30)` | DEFAULT `'pz'` | Unidad de medida (`pz`, `ml`, `caja`, etc.) |
| `supplier_name` | `string(120)` | NULL | Dato informativo (sin módulo de proveedores) |
| `is_active` | `boolean` | DEFAULT `true`, INDEX | |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

> **Stock disponible para venta:** `stock - stock_reserved`.

#### `inventory_movements` *(Modelo: `InventoryMovement` — inmutable)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `product_id` | `foreignId` | NOT NULL, FK → `products.id` | |
| `user_id` | `foreignId` | NOT NULL, FK → `users.id` | Quién ejecutó el movimiento |
| `type` | `string(25)` | NOT NULL, INDEX | Enum `InventoryMovementType`: `in`, `out`, `adjustment`, `reservation`, `release`, `sale_deduction`, `order_delivery` |
| `quantity` | `integer` | NOT NULL | Positivo o negativo según tipo |
| `stock_after` | `integer` | NOT NULL | Saldo físico resultante (trazabilidad rápida) |
| `reference_type` | `string` | NULL | Polimórfico: `Sale`, `Order` |
| `reference_id` | `unsignedBigInteger` | NULL | INDEX (`reference_type`, `reference_id`) |
| `detail` | `string` | NULL | Motivo o nota del movimiento |
| `created_at` | `timestamp` | NOT NULL, INDEX | Sin `updated_at` (append-only) |

#### `shipping_zones` *(Modelo: `ShippingZone`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `name` | `string(120)` | NOT NULL | Nombre de colonia o zona |
| `cost` | `decimal(10,2)` | NOT NULL | Tarifa de envío |
| `is_active` | `boolean` | DEFAULT `true` | |
| `timestamps` | `timestamp` | NULL | |

#### `orders` *(Modelo: `Order` — Tienda en línea)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `order_number` | `string(30)` | UNIQUE | Folio legible (ej. `PED-2026-0001`) |
| `client_id` | `foreignId` | NOT NULL, FK → `clients.id` | |
| `shipping_zone_id` | `foreignId` | NULL, FK → `shipping_zones.id` | Solo cuando `delivery_type = 'delivery'` por zona |
| `status` | `string(20)` | NOT NULL, INDEX | Enum `OrderStatus`: `pending`, `paid`, `in_transit`, `delivered`, `cancelled` |
| `delivery_type` | `string(20)` | NOT NULL | Enum `DeliveryType`: `pickup`, `delivery` |
| `shipping_address` | `string` | NULL | Dirección capturada solo para este pedido |
| `payment_option` | `string(25)` | NOT NULL | Enum `OrderPaymentOption`: `on_delivery`, `transfer_upfront` |
| `transfer_receipt_path` | `string` | NULL | Comprobante de transferencia subido por el cliente |
| `receipt_validated_by` | `foreignId` | NULL, FK → `users.id` | Admin que validó el comprobante |
| `receipt_validated_at` | `timestamp` | NULL | |
| `subtotal` | `decimal(10,2)` | NOT NULL | |
| `shipping_cost` | `decimal(10,2)` | DEFAULT `0.00` | |
| `discount_total` | `decimal(10,2)` | DEFAULT `0.00` | |
| `total` | `decimal(10,2)` | NOT NULL | |
| `expires_at` | `timestamp` | NULL, INDEX | Plazo de vencimiento automático (48h por defecto) para liberar apartado |
| `paid_at` | `timestamp` | NULL | |
| `delivered_at` | `timestamp` | NULL | |
| `cancelled_at` | `timestamp` | NULL | |
| `cancelled_by_user_id` | `foreignId` | NULL, FK → `users.id` | NULL si fue cancelado por job automático de vencimiento |
| `cancellation_reason` | `string` | NULL | |
| `timestamps` | `timestamp` | NULL | |

#### `order_items` *(Modelo: `OrderItem`)*
| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `order_id` | `foreignId` | NOT NULL, FK → `orders.id` | `cascadeOnDelete` |
| `product_id` | `foreignId` | NOT NULL, FK → `products.id` | |
| `product_name` | `string(120)` | NOT NULL | Snapshot del nombre |
| `quantity` | `unsignedInteger` | NOT NULL | |
| `unit_price` | `decimal(10,2)` | NOT NULL | Snapshot del precio |
| `subtotal` | `decimal(10,2)` | NOT NULL | |

---

### 5.6 Ventas, Cobros, Descuentos, Caja y Liquidaciones

#### `cash_registers` *(Modelo: `CashRegister`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `opened_by_user_id` | `foreignId` | NOT NULL, FK → `users.id` | Admin o barbero con `can_operate_cash_register` |
| `closed_by_user_id` | `foreignId` | NULL, FK → `users.id` | |
| `opened_at` | `timestamp` | NOT NULL, INDEX | |
| `closed_at` | `timestamp` | NULL, INDEX | |
| `opening_balance` | `decimal(10,2)` | NOT NULL | Fondo inicial |
| `expected_cash_balance` | `decimal(10,2)` | NULL | Calculado al cierre desde `cash_movements` |
| `actual_cash_balance` | `decimal(10,2)` | NULL | Conteo físico reportado al cierre |
| `difference` | `decimal(10,2)` | NULL | `actual - expected` |
| `status` | `string(20)` | DEFAULT `'open'`, INDEX | Enum `CashRegisterStatus`: `open`, `closed` |
| `notes` | `text` | NULL | Observaciones del corte |
| `timestamps` | `timestamp` | NULL | |

#### `sales` *(Modelo: `Sale` — Ticket unificado de cobro)*
Registra toda venta cobrada o pendiente de cobro: citas completadas, servicios sin cita, cobros mixtos (corte + productos), ventas de solo productos en mostrador y cobros de pedidos web.
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `receipt_number` | `string(30)` | UNIQUE | Folio del comprobante (ej. `VTA-2026-0001`) |
| `cash_register_id` | `foreignId` | NULL, FK → `cash_registers.id` | NULL si el barbero cobró antes de abrir caja; se vincula al abrirla |
| `appointment_id` | `foreignId` | NULL, UNIQUE, FK → `appointments.id` | Si proviene de una cita agendada |
| `order_id` | `foreignId` | NULL, UNIQUE, FK → `orders.id` | Si corresponde al cobro de un pedido de tienda web |
| `client_id` | `foreignId` | NULL, FK → `clients.id` | NULL = "Cliente de paso" anónimo |
| `barber_id` | `foreignId` | NULL, FK → `barbers.id` | Barbero responsable principal del cobro/servicio |
| `created_by_user_id` | `foreignId` | NOT NULL, FK → `users.id` | Usuario que registró el cobro |
| `status` | `string(25)` | NOT NULL, INDEX | Enum `SaleStatus`: `paid`, `pending_payment`, `pending_discount_approval`, `cancelled` |
| `subtotal` | `decimal(10,2)` | NOT NULL | Suma de `sale_items` antes de descuentos |
| `discount_total` | `decimal(10,2)` | DEFAULT `0.00` | Suma de descuentos aplicados |
| `tip_amount` | `decimal(10,2)` | DEFAULT `0.00` | Propina para el barbero |
| `total` | `decimal(10,2)` | NOT NULL | `subtotal - discount_total` (la propina se reporta separada de ingresos del local) |
| `paid_at` | `timestamp` | NULL, INDEX | Fecha efectiva de cobro (base para ventana "Deshacer" de 5 min) |
| `cancelled_at` | `timestamp` | NULL | |
| `cancelled_by_user_id` | `foreignId` | NULL, FK → `users.id` | |
| `cancellation_reason` | `string` | NULL | |
| `timestamps` | `timestamp` | NULL | |

#### `sale_items` *(Modelo: `SaleItem`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `sale_id` | `foreignId` | NOT NULL, FK → `sales.id` | `cascadeOnDelete` |
| `item_type` | `string(20)` | NOT NULL, INDEX | Enum `SaleItemType`: `service`, `product` |
| `service_id` | `foreignId` | NULL, FK → `services.id` | Presente si `item_type = 'service'` |
| `product_id` | `foreignId` | NULL, FK → `products.id` | Presente si `item_type = 'product'` |
| `barber_id` | `foreignId` | NULL, FK → `barbers.id` | Barbero al que se atribuye el servicio o la venta del producto |
| `pricing_tier` | `string(20)` | NULL | `appointment`, `walk_in`, `retail` |
| `item_name` | `string(120)` | NOT NULL | Snapshot del nombre |
| `quantity` | `unsignedInteger` | DEFAULT `1` | |
| `unit_price` | `decimal(10,2)` | NOT NULL | Precio catálogo antes de descuento |
| `discount_amount` | `decimal(10,2)` | DEFAULT `0.00` | Descuento aplicado a este renglón |
| `line_total` | `decimal(10,2)` | NOT NULL | `(unit_price * quantity) - discount_amount` (precio realmente cobrado) |
| `commission_rate` | `decimal(5,2)` | DEFAULT `0.00` | Snapshot de comisión (`0.00` para productos en Fase 1; listo para Fase 2) |
| `commission_amount` | `decimal(10,2)` | DEFAULT `0.00` | Calculado sobre `line_total` (después de descuento) |
| `settlement_id` | `foreignId` | NULL, FK → `barber_settlements.id` | Vincula exactamente en qué liquidación se pagó esta comisión |
| `timestamps` | `timestamp` | NULL | |

#### `sale_payments` *(Modelo: `SalePayment`)*
Soporta 1 pago normal o **pagos divididos** (efectivo + transferencia) registrados por el administrador.
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `sale_id` | `foreignId` | NOT NULL, FK → `sales.id` | `cascadeOnDelete` |
| `method` | `string(20)` | NOT NULL, INDEX | Enum `PaymentMethod`: `cash`, `transfer` (Fase 1) |
| `amount` | `decimal(10,2)` | NOT NULL | Monto pagado con este método |
| `reference` | `string(100)` | NULL | Referencia opcional de transferencia |
| `paid_at` | `timestamp` | NOT NULL | |
| `timestamps` | `timestamp` | NULL | |

#### `sale_discounts` *(Modelo: `SaleDiscount` — Auditoría de descuentos)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `sale_id` | `foreignId` | NOT NULL, FK → `sales.id` | |
| `sale_item_id` | `foreignId` | NULL, FK → `sale_items.id` | NULL si el descuento aplica al ticket completo |
| `promotion_id` | `foreignId` | NULL, FK → `promotions.id` | Si proviene de promoción o cupón |
| `coupon_code` | `string(40)` | NULL | Snapshot del cupón usado |
| `applied_by_user_id` | `foreignId` | NOT NULL, FK → `users.id` | Barbero o admin que aplicó el descuento |
| `approved_by_user_id` | `foreignId` | NULL, FK → `users.id` | Admin que autorizó si superó el tope |
| `original_amount` | `decimal(10,2)` | NOT NULL | Precio antes del descuento |
| `discount_amount` | `decimal(10,2)` | NOT NULL | Monto descontado |
| `reason_type` | `string(30)` | NOT NULL | Enum `DiscountReason`: `promotion`, `frequent_client`, `price_correction`, `other` |
| `reason_note` | `string` | NULL | Nota breve obligatoria si `reason_type = 'other'` |
| `status` | `string(25)` | DEFAULT `'applied'`, INDEX | Enum `DiscountStatus`: `applied`, `pending_approval`, `rejected` |
| `created_at` | `timestamp` | NOT NULL, INDEX | |
| `updated_at` | `timestamp` | NULL | |

#### `barber_settlements` *(Modelo: `BarberSettlement`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | |
| `settlement_date` | `date` | NOT NULL, INDEX | Fecha operativa de la liquidación |
| `commissions_total` | `decimal(10,2)` | DEFAULT `0.00` | Suma de `sale_items.commission_amount` |
| `tips_total` | `decimal(10,2)` | DEFAULT `0.00` | Suma de propinas del periodo |
| `advances_deducted` | `decimal(10,2)` | DEFAULT `0.00` | Suma de `barber_advances` descontados |
| `calculated_amount` | `decimal(10,2)` | NOT NULL | `commissions_total + tips_total - advances_deducted` |
| `final_amount` | `decimal(10,2)` | NOT NULL | Monto real pagado (editable por el admin) |
| `adjustment_note` | `string` | NULL | Motivo si `final_amount != calculated_amount` |
| `status` | `string(20)` | DEFAULT `'pending'`, INDEX | Enum `SettlementStatus`: `pending`, `paid` |
| `paid_by_user_id` | `foreignId` | NULL, FK → `users.id` | Admin que marcó como pagada |
| `paid_at` | `timestamp` | NULL | |
| `timestamps` | `timestamp` | NULL | |

#### `barber_advances` *(Modelo: `BarberAdvance`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | |
| `recorded_by_user_id` | `foreignId` | NOT NULL, FK → `users.id` | Admin que entregó el adelanto |
| `settlement_id` | `foreignId` | NULL, FK → `barber_settlements.id` | Liquidación donde se descontó |
| `amount` | `decimal(10,2)` | NOT NULL | |
| `advance_date` | `date` | NOT NULL, INDEX | |
| `notes` | `string` | NULL | Comentario del adelanto |
| `status` | `string(20)` | DEFAULT `'pending'`, INDEX | Enum `AdvanceStatus`: `pending`, `deducted`, `cancelled` |
| `timestamps` | `timestamp` | NULL | |

#### `cash_movements` *(Modelo: `CashMovement` — Libro mayor inmutable)*
Unifica todos los flujos de dinero de la caja diaria (ingresos por venta, gastos operativos, adelantos a barberos, pagos de liquidaciones y ajustes).
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `cash_register_id` | `foreignId` | NULL, FK → `cash_registers.id` | NULL si ocurrió antes de abrir caja; se enlaza al abrirla |
| `user_id` | `foreignId` | NOT NULL, FK → `users.id` | Usuario que registró el movimiento |
| `type` | `string(25)` | NOT NULL, INDEX | Enum `CashMovementType`: `opening`, `sale_income`, `tip_in`, `expense`, `barber_advance`, `barber_settlement`, `refund`, `adjustment` |
| `direction` | `string(10)` | NOT NULL | `in` o `out` |
| `payment_method` | `string(20)` | NOT NULL, INDEX | `cash` o `transfer` |
| `amount` | `decimal(10,2)` | NOT NULL | Siempre positivo; el signo lo determina `direction` |
| `category` | `string(60)` | NULL | Para gastos (ej. "Insumos", "Servicios", "Mantenimiento") |
| `description` | `string` | NOT NULL | Concepto legible en el corte de caja |
| `reference_type` | `string` | NULL | Polimórfico: `SalePayment`, `BarberAdvance`, `BarberSettlement` |
| `reference_id` | `unsignedBigInteger` | NULL | INDEX (`reference_type`, `reference_id`) |
| `occurred_at` | `timestamp` | NOT NULL, INDEX | Fecha/hora real del movimiento |
| `created_at` | `timestamp` | NOT NULL | Sin `updated_at` (append-only) |

---

### 5.7 Contenido, Reseñas, Configuración y Auditoría

#### `portfolio_photos` *(Modelo: `PortfolioPhoto`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | Autor del corte |
| `service_id` | `foreignId` | NOT NULL, FK → `services.id` | Corte del catálogo al que corresponde (obligatorio) |
| `uploaded_by_user_id` | `foreignId` | NOT NULL, FK → `users.id` | Barbero o admin |
| `photo_path` | `string` | NOT NULL | |
| `title` | `string(120)` | NULL | Nombre descriptivo del corte |
| `is_visible` | `boolean` | DEFAULT `true`, INDEX | Moderación por admin |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

#### `reviews` *(Modelo: `Review`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `client_id` | `foreignId` | NOT NULL, FK → `clients.id` | |
| `barber_id` | `foreignId` | NOT NULL, FK → `barbers.id` | |
| `sale_item_id` | `foreignId` | NOT NULL, UNIQUE, FK → `sale_items.id` | Garantiza máximo 1 reseña por servicio realizado |
| `appointment_id` | `foreignId` | NULL, FK → `appointments.id` | Referencia directa si provino de cita |
| `rating` | `unsignedTinyInteger` | NOT NULL | `1` a `5` estrellas |
| `comment` | `text` | NULL | Opcional (calificación en 1 toque) |
| `admin_reply` | `text` | NULL | Respuesta pública del admin |
| `admin_replied_at` | `timestamp` | NULL | |
| `is_visible` | `boolean` | DEFAULT `true`, INDEX | Moderación por admin |
| `timestamps` / `softDeletes` | `timestamp` | NULL | |

#### `settings` *(Modelo: `Setting`)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `key` | `string(100)` | UNIQUE | Ej: `business.name`, `booking.min_advance_hours`, `booking.tolerance_minutes`, `booking.no_show_limit`, `booking.no_show_window_days`, `discounts.quick_options`, `discounts.barber_max_percent`, `discounts.daily_alert_threshold`, `shipping.mode`, `shipping.fixed_cost`, `orders.expiration_hours`, `finance.monthly_goal`, `bank.clabe`, `bank.qr_path`, `mail.gmail_address`, `mail.gmail_app_password` (encriptado) |
| `value` | `text` | NULL | Valor serializado (o cifrado con `Crypt` si `is_encrypted = true`) |
| `type` | `string(20)` | DEFAULT `'string'` | `string`, `integer`, `decimal`, `boolean`, `json` |
| `group` | `string(40)` | NOT NULL, INDEX | `business`, `booking`, `discounts`, `shipping`, `finance`, `mail`, `landing` |
| `is_encrypted` | `boolean` | DEFAULT `false` | `true` para credenciales SMTP |
| `timestamps` | `timestamp` | NULL | |

#### `notifications` *(Tabla nativa de Laravel — `php artisan make:notifications-table`)*
| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | `uuid` | PK | |
| `type` | `string` | NOT NULL | Clase de notificación Laravel |
| `notifiable_type` / `notifiable_id` | `morphs` | INDEX | `User` |
| `data` | `text` (JSON) | NOT NULL | Título, mensaje, enlace, metadatos |
| `read_at` | `timestamp` | NULL | |
| `timestamps` | `timestamp` | NULL | |

#### `audit_logs` *(Modelo: `AuditLog` — Bitácora inmutable)*
| Columna | Tipo | Restricciones / Default | Notas |
|---|---|---|---|
| `id` | `bigIncrements` | PK | |
| `user_id` | `foreignId` | NULL, FK → `users.id` | NULL para acciones automáticas del sistema (jobs) |
| `action` | `string(80)` | NOT NULL, INDEX | Ej: `appointment.reassigned`, `discount.applied`, `client.merged`, `cash_register.closed` |
| `auditable_type` | `string` | NULL | Modelo afectado |
| `auditable_id` | `unsignedBigInteger` | NULL | INDEX (`auditable_type`, `auditable_id`) |
| `description` | `text` | NOT NULL | Resumen legible en español para el módulo de Bitácora |
| `old_values` | `json` | NULL | Estado anterior |
| `new_values` | `json` | NULL | Estado nuevo |
| `ip_address` | `string(45)` | NULL | |
| `user_agent` | `string` | NULL | |
| `created_at` | `timestamp` | NOT NULL, INDEX | Sin `updated_at` ni `deleted_at` (solo lectura) |

---

## 6. Esquema Completo en DBML

Listo para visualizar en [dbdiagram.io](https://dbdiagram.io):

```dbml
Table users {
  id bigint [pk, increment]
  name varchar [not null]
  role varchar(20) [not null] // admin, barber, client
  username varchar(60) [unique]
  email varchar [unique]
  phone varchar(20) [unique]
  google_id varchar [unique]
  avatar_path varchar
  email_verified_at timestamp
  password varchar // nullable para clientes (Google OAuth)
  must_change_password boolean [default: false]
  is_active boolean [default: true]
  remember_token varchar(100)
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table barbers {
  id bigint [pk, increment]
  user_id bigint [unique, not null, ref: - users.id]
  specialty varchar(120)
  bio text
  commission_rate decimal(5,2) [default: 0]
  can_operate_cash_register boolean [default: false]
  hire_date date
  status varchar(20) [default: 'active'] // active, on_leave, inactive
  availability_status varchar(20) [default: 'offline'] // available, busy, offline
  display_order smallint [default: 0]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table clients {
  id bigint [pk, increment]
  user_id bigint [unique, ref: - users.id] // nullable si provisional
  name varchar [not null]
  phone varchar(20)
  email varchar
  is_provisional boolean [default: false]
  notes text
  booking_suspended_at timestamp
  booking_suspended_reason varchar
  notification_preferences json
  merged_into_client_id bigint [ref: > clients.id]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table client_guests {
  id bigint [pk, increment]
  client_id bigint [not null, ref: > clients.id]
  name varchar(120) [not null]
  created_at timestamp
  updated_at timestamp

  Indexes {
    (client_id, name) [unique]
  }
}

Table services {
  id bigint [pk, increment]
  name varchar(120) [not null]
  description text
  category varchar(60)
  photo_path varchar
  duration_minutes smallint [not null]
  appointment_price decimal(10,2) [not null]
  walk_in_price decimal(10,2) [not null]
  suggested_return_days smallint
  is_package boolean [default: false]
  is_active boolean [default: true]
  display_order smallint [default: 0]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table package_services {
  package_id bigint [not null, ref: > services.id]
  service_id bigint [not null, ref: > services.id]

  Indexes {
    (package_id, service_id) [pk]
  }
}

Table barber_service {
  barber_id bigint [not null, ref: > barbers.id]
  service_id bigint [not null, ref: > services.id]

  Indexes {
    (barber_id, service_id) [pk]
  }
}

Table promotions {
  id bigint [pk, increment]
  name varchar(120) [not null]
  description text
  type varchar(20) [not null] // percentage, fixed_amount, two_for_one, bundle
  value decimal(10,2) [not null]
  coupon_code varchar(40) [unique]
  starts_at date [not null]
  ends_at date [not null]
  max_uses int
  uses_count int [default: 0]
  image_path varchar
  applies_to_all boolean [default: false]
  is_active boolean [default: true]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table promotion_items {
  id bigint [pk, increment]
  promotion_id bigint [not null, ref: > promotions.id]
  promotable_type varchar [not null] // Service, Product
  promotable_id bigint [not null]
}

Table business_schedules {
  id bigint [pk, increment]
  day_of_week tinyint [unique, not null] // 1=lunes ... 7=domingo
  day_type varchar(20) [not null] // closed, walk_in_only, appointments
  open_time time
  close_time time
  created_at timestamp
  updated_at timestamp
}

Table barber_schedules {
  id bigint [pk, increment]
  barber_id bigint [not null, ref: > barbers.id]
  day_of_week tinyint [not null]
  is_working boolean [default: true]
  start_time time
  end_time time
  created_at timestamp
  updated_at timestamp

  Indexes {
    (barber_id, day_of_week) [unique]
  }
}

Table schedule_blocks {
  id bigint [pk, increment]
  barber_id bigint [ref: > barbers.id] // null = negocio completo
  type varchar(25) [not null] // absence_notice, vacation, manual_block, holiday
  status varchar(20) [default: 'approved'] // pending, approved, rejected
  starts_at datetime [not null]
  ends_at datetime
  reason text
  reported_by_user_id bigint [not null, ref: > users.id]
  approved_by_user_id bigint [ref: > users.id]
  created_at timestamp
  updated_at timestamp
}

Table appointments {
  id bigint [pk, increment]
  client_id bigint [not null, ref: > clients.id]
  guest_name varchar(120)
  barber_id bigint [not null, ref: > barbers.id]
  original_barber_id bigint [ref: > barbers.id]
  service_id bigint [not null, ref: > services.id]
  starts_at datetime [not null]
  ends_at datetime [not null]
  status varchar(20) [not null] // pending, confirmed, in_progress, completed, cancelled, no_show
  quoted_price decimal(10,2) [not null]
  notes text
  started_at timestamp
  completed_at timestamp
  cancelled_at timestamp
  cancelled_by_user_id bigint [ref: > users.id]
  cancellation_reason varchar
  no_show_marked_at timestamp
  no_show_waived_at timestamp
  no_show_waived_by bigint [ref: > users.id]
  no_show_waived_reason varchar
  reminder_sent_at timestamp
  created_at timestamp
  updated_at timestamp
}

Table attendances {
  id bigint [pk, increment]
  barber_id bigint [not null, ref: > barbers.id]
  work_date date [not null]
  check_in_at datetime
  check_out_at datetime
  status varchar(20) [not null] // present, late, absent, excused_absence
  notes varchar
  adjusted_by_user_id bigint [ref: > users.id]
  created_at timestamp
  updated_at timestamp

  Indexes {
    (barber_id, work_date) [unique]
  }
}

Table products {
  id bigint [pk, increment]
  name varchar(120) [not null]
  type varchar(20) [not null] // supply, retail
  description text
  photo_path varchar
  category varchar(60)
  price decimal(10,2)
  stock int [default: 0]
  stock_reserved int [default: 0]
  min_stock int [default: 0]
  unit varchar(30) [default: 'pz']
  supplier_name varchar(120)
  is_active boolean [default: true]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table inventory_movements {
  id bigint [pk, increment]
  product_id bigint [not null, ref: > products.id]
  user_id bigint [not null, ref: > users.id]
  type varchar(25) [not null] // in, out, adjustment, reservation, release, sale_deduction, order_delivery
  quantity int [not null]
  stock_after int [not null]
  reference_type varchar
  reference_id bigint
  detail varchar
  created_at timestamp [not null]
}

Table shipping_zones {
  id bigint [pk, increment]
  name varchar(120) [not null]
  cost decimal(10,2) [not null]
  is_active boolean [default: true]
  created_at timestamp
  updated_at timestamp
}

Table orders {
  id bigint [pk, increment]
  order_number varchar(30) [unique, not null]
  client_id bigint [not null, ref: > clients.id]
  shipping_zone_id bigint [ref: > shipping_zones.id]
  status varchar(20) [not null] // pending, paid, in_transit, delivered, cancelled
  delivery_type varchar(20) [not null] // pickup, delivery
  shipping_address varchar
  payment_option varchar(25) [not null] // on_delivery, transfer_upfront
  transfer_receipt_path varchar
  receipt_validated_by bigint [ref: > users.id]
  receipt_validated_at timestamp
  subtotal decimal(10,2) [not null]
  shipping_cost decimal(10,2) [default: 0]
  discount_total decimal(10,2) [default: 0]
  total decimal(10,2) [not null]
  expires_at timestamp
  paid_at timestamp
  delivered_at timestamp
  cancelled_at timestamp
  cancelled_by_user_id bigint [ref: > users.id]
  cancellation_reason varchar
  created_at timestamp
  updated_at timestamp
}

Table order_items {
  id bigint [pk, increment]
  order_id bigint [not null, ref: > orders.id]
  product_id bigint [not null, ref: > products.id]
  product_name varchar(120) [not null]
  quantity int [not null]
  unit_price decimal(10,2) [not null]
  subtotal decimal(10,2) [not null]
}

Table cash_registers {
  id bigint [pk, increment]
  opened_by_user_id bigint [not null, ref: > users.id]
  closed_by_user_id bigint [ref: > users.id]
  opened_at timestamp [not null]
  closed_at timestamp
  opening_balance decimal(10,2) [not null]
  expected_cash_balance decimal(10,2)
  actual_cash_balance decimal(10,2)
  difference decimal(10,2)
  status varchar(20) [default: 'open'] // open, closed
  notes text
  created_at timestamp
  updated_at timestamp
}

Table barber_settlements {
  id bigint [pk, increment]
  barber_id bigint [not null, ref: > barbers.id]
  settlement_date date [not null]
  commissions_total decimal(10,2) [default: 0]
  tips_total decimal(10,2) [default: 0]
  advances_deducted decimal(10,2) [default: 0]
  calculated_amount decimal(10,2) [not null]
  final_amount decimal(10,2) [not null]
  adjustment_note varchar
  status varchar(20) [default: 'pending'] // pending, paid
  paid_by_user_id bigint [ref: > users.id]
  paid_at timestamp
  created_at timestamp
  updated_at timestamp
}

Table barber_advances {
  id bigint [pk, increment]
  barber_id bigint [not null, ref: > barbers.id]
  recorded_by_user_id bigint [not null, ref: > users.id]
  settlement_id bigint [ref: > barber_settlements.id]
  amount decimal(10,2) [not null]
  advance_date date [not null]
  notes varchar
  status varchar(20) [default: 'pending'] // pending, deducted, cancelled
  created_at timestamp
  updated_at timestamp
}

Table sales {
  id bigint [pk, increment]
  receipt_number varchar(30) [unique, not null]
  cash_register_id bigint [ref: > cash_registers.id]
  appointment_id bigint [unique, ref: - appointments.id]
  order_id bigint [unique, ref: - orders.id]
  client_id bigint [ref: > clients.id]
  barber_id bigint [ref: > barbers.id]
  created_by_user_id bigint [not null, ref: > users.id]
  status varchar(25) [not null] // paid, pending_payment, pending_discount_approval, cancelled
  subtotal decimal(10,2) [not null]
  discount_total decimal(10,2) [default: 0]
  tip_amount decimal(10,2) [default: 0]
  total decimal(10,2) [not null]
  paid_at timestamp
  cancelled_at timestamp
  cancelled_by_user_id bigint [ref: > users.id]
  cancellation_reason varchar
  created_at timestamp
  updated_at timestamp
}

Table sale_items {
  id bigint [pk, increment]
  sale_id bigint [not null, ref: > sales.id]
  item_type varchar(20) [not null] // service, product
  service_id bigint [ref: > services.id]
  product_id bigint [ref: > products.id]
  barber_id bigint [ref: > barbers.id]
  pricing_tier varchar(20) // appointment, walk_in, retail
  item_name varchar(120) [not null]
  quantity int [default: 1]
  unit_price decimal(10,2) [not null]
  discount_amount decimal(10,2) [default: 0]
  line_total decimal(10,2) [not null]
  commission_rate decimal(5,2) [default: 0]
  commission_amount decimal(10,2) [default: 0]
  settlement_id bigint [ref: > barber_settlements.id]
  created_at timestamp
  updated_at timestamp
}

Table sale_payments {
  id bigint [pk, increment]
  sale_id bigint [not null, ref: > sales.id]
  method varchar(20) [not null] // cash, transfer
  amount decimal(10,2) [not null]
  reference varchar(100)
  paid_at timestamp [not null]
  created_at timestamp
  updated_at timestamp
}

Table sale_discounts {
  id bigint [pk, increment]
  sale_id bigint [not null, ref: > sales.id]
  sale_item_id bigint [ref: > sale_items.id]
  promotion_id bigint [ref: > promotions.id]
  coupon_code varchar(40)
  applied_by_user_id bigint [not null, ref: > users.id]
  approved_by_user_id bigint [ref: > users.id]
  original_amount decimal(10,2) [not null]
  discount_amount decimal(10,2) [not null]
  reason_type varchar(30) [not null] // promotion, frequent_client, price_correction, other
  reason_note varchar
  status varchar(25) [default: 'applied'] // applied, pending_approval, rejected
  created_at timestamp [not null]
  updated_at timestamp
}

Table cash_movements {
  id bigint [pk, increment]
  cash_register_id bigint [ref: > cash_registers.id]
  user_id bigint [not null, ref: > users.id]
  type varchar(25) [not null] // opening, sale_income, tip_in, expense, barber_advance, barber_settlement, refund, adjustment
  direction varchar(10) [not null] // in, out
  payment_method varchar(20) [not null] // cash, transfer
  amount decimal(10,2) [not null]
  category varchar(60)
  description varchar [not null]
  reference_type varchar
  reference_id bigint
  occurred_at timestamp [not null]
  created_at timestamp [not null]
}

Table portfolio_photos {
  id bigint [pk, increment]
  barber_id bigint [not null, ref: > barbers.id]
  service_id bigint [not null, ref: > services.id]
  uploaded_by_user_id bigint [not null, ref: > users.id]
  photo_path varchar [not null]
  title varchar(120)
  is_visible boolean [default: true]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table reviews {
  id bigint [pk, increment]
  client_id bigint [not null, ref: > clients.id]
  barber_id bigint [not null, ref: > barbers.id]
  sale_item_id bigint [unique, not null, ref: - sale_items.id]
  appointment_id bigint [ref: > appointments.id]
  rating tinyint [not null]
  comment text
  admin_reply text
  admin_replied_at timestamp
  is_visible boolean [default: true]
  created_at timestamp
  updated_at timestamp
  deleted_at timestamp
}

Table settings {
  id bigint [pk, increment]
  key varchar(100) [unique, not null]
  value text
  type varchar(20) [default: 'string']
  group varchar(40) [not null]
  is_encrypted boolean [default: false]
  created_at timestamp
  updated_at timestamp
}

Table notifications {
  id uuid [pk]
  type varchar [not null]
  notifiable_type varchar [not null]
  notifiable_id bigint [not null]
  data text [not null]
  read_at timestamp
  created_at timestamp
  updated_at timestamp
}

Table audit_logs {
  id bigint [pk, increment]
  user_id bigint [ref: > users.id]
  action varchar(80) [not null]
  auditable_type varchar
  auditable_id bigint
  description text [not null]
  old_values json
  new_values json
  ip_address varchar(45)
  user_agent varchar
  created_at timestamp [not null]
}
```

---

## 7. Orden Recomendado de Migraciones (Fase 1)

Para evitar errores de llaves foráneas al crear el esquema, las migraciones deben ejecutarse en este orden:

1. `alter_users_table_for_barbershop` (extender `users` existente)
2. `create_barbers_table`
3. `create_clients_and_client_guests_tables`
4. `create_services_tables` (`services`, `package_services`, `barber_service`)
5. `create_promotions_tables` (`promotions`, `promotion_items`)
6. `create_schedules_and_blocks_tables` (`business_schedules`, `barber_schedules`, `schedule_blocks`, `attendances`)
7. `create_appointments_table`
8. `create_inventory_tables` (`products`, `inventory_movements`)
9. `create_orders_tables` (`shipping_zones`, `orders`, `order_items`)
10. `create_cash_and_settlements_tables` (`cash_registers`, `barber_settlements`, `barber_advances`)
11. `create_sales_tables` (`sales`, `sale_items`, `sale_payments`, `sale_discounts`, `cash_movements`)
12. `create_content_and_system_tables` (`portfolio_photos`, `reviews`, `settings`, `notifications`, `audit_logs`)

---

## 8. Registro de Migraciones (Trazabilidad)

> **Instrucción:** Cada vez que se cree o modifique una migración en `database/migrations/`, agregar una fila aquí con fecha, archivo, tablas afectadas y resumen del cambio.

| Fecha | Archivo de migración | Estado | Tablas afectadas | Resumen |
|---|---|---|---|---|
| 2026-11-04 | `0001_01_01_000000_create_users_table.php` | Aplicada | `users`, `password_reset_tokens`, `sessions` | Tablas base de Laravel |
| 2026-11-04 | `0001_01_01_000001_create_cache_table.php` | Aplicada | `cache`, `cache_locks` | Caché en BD |
| 2026-11-04 | `0001_01_01_000002_create_jobs_table.php` | Aplicada | `jobs`, `job_batches`, `failed_jobs` | Colas de trabajo (envío de Gmail) |
| 2026-11-04 | `2024_01_01_000000_create_passkeys_table.php` | Aplicada | `passkeys` | Soporte WebAuthn / Passkeys |
| 2026-11-04 | `2025_08_14_170933_add_two_factor_columns_to_users_table.php` | Aplicada | `users` | Columnas 2FA de Fortify |
| *Pendiente* | *Migraciones de dominio (Fase 1, pasos 1–12)* | Diseñada | Todas las tablas de dominio | Esquema v1.0 definido en este documento |
