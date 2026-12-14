# Requerimientos del sitio web: Barbería Jadhi

**Versión 3.5 — Final** (13 de diciembre de 2026)
Documento basado en la definición inicial del 23 de noviembre de 2026, la actualización del 4 de diciembre de 2026, la revisión de experiencia de usuario del 9 de diciembre de 2026 y las correcciones finales acordadas el 13 de diciembre de 2026 (sesión permanente para todos los roles y recarga con horarios cercanos sugeridos cuando otro cliente gana el espacio al confirmar).
El sistema contempla tres interfaces: **Administrador**, **Empleado (barbero)** y **Cliente**.

---

## 0. Principios de experiencia de usuario

1. **Cero fricción para el cliente.** El cliente busca rapidez y cualquier paso extra le genera pereza. Si el sistema puede resolver una decisión por su cuenta, la resuelve automáticamente; el cliente solo interviene si desea cambiar algo. Cada pantalla debe pedir una sola decisión a la vez.
2. **Uso con una sola mano y en pocos segundos para el barbero.** Las tareas frecuentes (iniciar cita, completar servicio, cobrar y registrar cortes sin cita) deben resolverse entre uno y tres toques desde el celular.
3. **El administrador opera primero y analiza después.** La información urgente del día aparece al frente; las métricas y comparativas por periodo viven en una pestaña separada.
4. **Nada desaparece sin explicación.** Cuando un barbero o un horario no está disponible, el sistema explica el motivo de forma amigable, indica cuándo vuelve a estar libre y sugiere una alternativa.

---

## 1. Generalidades

- El sistema cuenta con tres interfaces diferenciadas: Administrador (el dueño), Empleado (barbero) y Cliente.
- Existe una sola pantalla de inicio de sesión para los tres roles (detallada en la sección 2).
- Los servicios de barbería se pagan directamente en el local; la reserva en línea únicamente aparta el horario.
- **Tienda de productos y carrito de compras:** la página principal muestra productos a la venta que el cliente puede agregar al carrito. El cliente elige entre recoger en la barbería o recibir a domicilio. El administrador configura la modalidad de envío: por zonas o colonias, con tarifa fija o deshabilitando el servicio a domicilio. Toda venta impacta en el módulo de Ventas y caja y descuenta existencias del inventario.
- **Pago de pedidos de productos (Fase 1):** el cliente puede pagar al recoger o recibir su pedido (en efectivo o transferencia) o pagar por adelantado mediante transferencia subiendo su comprobante. La integración con pasarela de pagos en línea queda reservada para una segunda fase.
- **Métodos de pago aceptados en esta versión: solo efectivo y transferencia.** No se manejan pagos con tarjeta.
- No existe programa de lealtad ni acumulación de puntos.
- Los avisos automáticos se envían dentro de la aplicación y por **correo electrónico (Gmail)** en esta primera etapa, limitados estrictamente a mensajes transaccionales (detallados en la sección 7). La automatización de mensajes por WhatsApp o SMS queda planteada como mejora opcional para una segunda etapa tras conversarlo con el dueño del negocio.

---

## 2. Acceso e inicio de sesión

### 2.1 Pantalla única de acceso (estilo Mercado Libre)

Es **una sola pantalla tanto para registrarse como para iniciar sesión**: el cliente nunca tiene que elegir entre "Crear cuenta" o "Iniciar sesión", ni inventar nombre de usuario ni recordar contraseñas.

- **Clientes — acceso sin contraseña:**
    - **Continuar con Google:** entra directo sin código de confirmación, ya que Google valida su identidad.
    - **Con correo electrónico (activo en Fase 1):** escribe su correo y el sistema le envía un **código de confirmación de un solo uso (OTP)** a ese correo para verificar que sea él.
    - **Con número de teléfono (Fase 2, pendiente de acordar con el dueño):** escribe su teléfono y recibe el código de confirmación por WhatsApp; si no llega o no tiene WhatsApp, se envía por SMS como respaldo. Esta opción permanece oculta hasta que se platiquen costos y condiciones con el dueño.
- **Administrador y empleados:** usan la misma pantalla ingresando su usuario, correo o teléfono. Cuando el sistema detecta que pertenece al equipo (administrador o barbero), en lugar de enviar un código OTP muestra el campo de **contraseña** y lo redirige a su panel correspondiente.
- Ni el administrador ni los barberos pueden registrarse desde la página pública; el administrador es quien da de alta las cuentas de su equipo.
- **Primera cuenta de administrador:** se entrega creada de fábrica con el usuario `ADMIN` y la contraseña `admin`. Al iniciar sesión por primera vez, el sistema exige definir una contraseña nueva antes de continuar.
- Las contraseñas del personal deben tener al menos 8 caracteres.
- El administrador y los empleados pueden recuperar su contraseña por correo electrónico.
- La barra superior incluye siempre el botón "Cerrar sesión".
- **Sesión permanente para todos los usuarios:** una vez que un usuario (administrador, barbero o cliente) inicia sesión, su sesión queda abierta de forma permanente en ese dispositivo hasta que decida cerrarla manualmente. Al recargar la página o regresar días después, continúa dentro de su cuenta sin que se le pida código ni contraseña nuevamente.
- El empleado puede actualizar su contraseña desde "Mi perfil y horario", y el administrador desde "Configuración".

### 2.2 Completar perfil la primera vez y pantalla "Todo está listo"

Cada vez que un cliente se registra con una cuenta nueva (ya sea con Google o verificando un correo nuevo), el sistema le muestra una pantalla breve para confirmar únicamente los datos necesarios, explicando con claridad debajo o arriba de cada campo **para qué se pide**:

1. **Nombre completo:** si entró con Google aparece precargado para confirmar; si entró con correo, lo escribe una sola vez.
    - _Texto de ayuda:_ "Para que el barbero sepa cómo te llamas."
2. **Teléfono / WhatsApp:** como Google y el registro por correo no incluyen el número telefónico, el cliente lo llena esta única vez.
    - _Texto de ayuda (Fase 1):_ "Para contactarte ante cualquier cambio en tu cita o pedido." (Cuando se activen avisos por WhatsApp/SMS en Fase 2, se actualizará a: "Para enviarte la confirmación, los recordatorios de tu cita y avisos importantes.")
3. **Pantalla "Todo está listo":** al guardar, el cliente ve una confirmación amigable con el mensaje **"Todo está listo"** y el botón **Continuar** (o **"Continuar con mi reserva"** si venía agendando un corte).
    - Si entró directo desde la portada, pasa a su panel de cliente.
    - **Si venía reservando un corte desde la galería o confirmando su carrito**, regresa automáticamente al resumen donde iba para terminar su cita o pedido sin perder nada de su selección.

Si en la base de datos ya existía un registro provisional con ese mismo número telefónico (creado durante un servicio sin cita en el local), ambas cuentas **se unen automáticamente** para conservar todo su historial de visitas.

---

## 3. Página pública (Index)

Se toma como plantilla base el diseño de Barbería Jadhi elaborado por Smith (ubicada en Cd. Pemex, Calle del Cendi, teléfono 9361033091, horario de 9:00 a.m. a 6:00 p.m.), conectando todas sus secciones a la base de datos para que el contenido sea completamente dinámico.

### 3.1 Estructura de la página

- **Encabezado:** logotipo, menú de navegación (Inicio, Galería, Nuestros barberos, Productos y Promociones), botón resaltado de **Reservar** y enlace de **Iniciar sesión**. Incluye la portada principal, el lema del negocio y los datos de contacto.
- **Bloque de bienvenida.**
- **Galería de cortes:** muestra fotografías reales de trabajos subidas por el administrador y los barberos. Cada foto está vinculada a un servicio del catálogo e indica el nombre del corte y el barbero que lo realizó. Al tocar "Ver detalles", se muestra la información del corte, su precio y los barberos que lo realizan.
- **Nuestros barberos:** tarjetas con fotografía, nombre, especialidad, descripción breve y el botón "Ver perfil". Dentro del perfil aparecen su calificación promedio, reseñas de clientes, catálogo de cortes que domina y el botón **"Reservar con [nombre]"**.
- **Productos:** catálogo con fotografía, precio y botón "Agregar al carrito".
- **Eventos y promociones:** muestra únicamente las promociones vigentes cargadas en el sistema.
- **Pie de página:** nombre de la barbería, enlaces a redes sociales y mapa interactivo de Google Maps.
- **Accesos rápidos:** botón flotante de WhatsApp en toda la página y, en dispositivos móviles, botón "Cómo llegar" que abre la ruta directa en Google Maps.

### 3.2 Reglas de visualización

- Toda la información proviene de los módulos internos: Servicios, Barberos, Galería, Inventario y productos, Promociones, Reseñas y Configuración.
- Si alguna sección no tiene registros activos (por ejemplo, si no hay promociones vigentes), el bloque completo se oculta para no mostrar datos de relleno en producción.
- **Barbero temporalmente ausente:** cuando un barbero tiene días bloqueados por descanso o permiso, su tarjeta y su perfil permanecen visibles con un mensaje amigable (por ejemplo, "Carlos está de descanso y regresa el jueves"). Esas fechas aparecen sin horarios libres y el sistema sugiere a otros barberos del equipo que realizan el mismo corte. Si un barbero es dado de baja definitiva (inactivo), deja de aparecer en el sitio público.
- **Precios:** se destaca como precio principal el **precio con cita**, mostrando debajo el precio sin cita como referencia secundaria.

### 3.3 Flujo de reserva para el cliente

El proceso sigue cinco pasos lineales sin interrupciones intermedias:

1. **Elegir corte o paquete** (por ejemplo, "Corte + barba").
2. **Elegir barbero** (incluyendo la opción "Cualquier barbero disponible" para ver más horarios).
3. **Elegir fecha y hora** entre los espacios realmente libres.
4. **Identificarse en la pantalla de acceso** (únicamente si aún no ha iniciado sesión: con Google en un toque o con correo y código OTP; si es nuevo completa su nombre y teléfono, toca Continuar en "Todo está listo" y regresa automáticamente aquí sin perder su selección).
5. **Revisar resumen y tocar Confirmar**, quedando la cita agendada al instante.

Reglas del flujo de reserva:

- Existen tres puntos de entrada al mismo flujo: desde una foto de la galería, desde el perfil de un barbero o desde el botón principal "Reservar".
- El calendario calcula la disponibilidad real combinando la duración del servicio, el turno del barbero, los bloqueos manuales, las citas ya ocupadas y los días laborales del negocio.
- Los días configurados para trabajar exclusivamente por orden de llegada se muestran deshabilitados en el calendario con la leyenda: "Este día solo atendemos sin cita, ven directo".
- Existe **una sola pantalla de confirmación** al final, con el resumen completo: corte, barbero, fecha, hora, precio, dirección del local, margen de **15 minutos de tolerancia** y fecha límite para cancelar sin contratiempos.
- **¿Para quién es la cita?** En el resumen aparece la línea "Para: Juan (tú)" con un botón **Cambiar**. Al tocarlo se muestran como botones los nombres de personas para las que ya reservó antes (por ejemplo, "Mateo") y la opción "Otra persona", que solo pide escribir el nombre. Los nombres quedan guardados para la próxima vez. El barbero ve la cita como "Mateo (reservó Juan)" y los avisos le llegan a quien reservó.

Reglas de disponibilidad para reservar:

- **Anticipación mínima de 2 horas:** solo se muestran horarios que empiecen al menos 2 horas después del momento de la reserva, siempre que estén libres.
- **Hasta dónde se puede reservar:** mientras existan horarios abiertos en la agenda (el administrador define cuántos días hacia adelante se abren; por defecto 30).
- **Varias citas permitidas:** un cliente puede tener varias citas activas, pero **no dos citas del mismo servicio el mismo día para la misma persona**. Si la cita es para otra persona (por ejemplo, su hijo), sí se permite el mismo servicio ese mismo día.
- Si el cliente intenta reservar algo que rompe esta regla, el sistema se lo explica en una frase ("Ya tienes un corte reservado este día") y le ofrece ver su cita o reservar para otra persona.
- **Dos clientes no pueden confirmar el mismo horario con el mismo barbero:** el primero en confirmar se queda el horario. Al segundo, la página se recarga, esa fecha u hora ya ganada se inhabilita y se le muestran los horarios libres más cercanos para que elija otro.
- **Tolerancia y suspensión por inasistencias repetidas:** el cliente dispone de un margen de tolerancia de **15 minutos** alrededor de su hora agendada. Si acumula **3 inasistencias** ("no asistió") en un periodo corto configurable (por defecto 60 días), el sistema suspende automáticamente su posibilidad de agendar citas en línea y le explica con claridad el motivo, las fechas de esas faltas y cómo seguir atendiéndose sin cita o pedir su reactivación por WhatsApp.
- La cita nace **confirmada automáticamente** en cuanto el cliente finaliza este paso.
- En la pantalla de resumen hay una opción para cambiar cualquiera de los datos elegidos sin perder el resto del avance.

---

## 4. Interfaz del Administrador

Cuenta con una barra superior (buscador global, campana de avisos, foto de perfil y cierre de sesión) y un menú lateral organizado en cinco grupos:

| Grupo     | Módulos que incluye                                                   |
| --------- | --------------------------------------------------------------------- |
| Operación | Panel principal (Dashboard), Agenda, Servicio sin cita, Ventas y caja |
| Equipo    | Barberos, Asistencia, Liquidación                                     |
| Negocio   | Clientes, Servicios, Inventario y productos, Promociones              |
| Contenido | Galería, Reseñas                                                      |
| Sistema   | Reportes, Bitácora, Configuración                                     |

**Asistente de configuración inicial:** la primera vez que el administrador entra (después de actualizar su contraseña inicial), el sistema le presenta una guía paso a paso con barra de progreso para cargar datos del negocio, horarios, servicios, barberos, productos, costos de envío y cuenta de correo remitente (Gmail). Puede omitir pasos y retomarlos después desde el panel principal.

### 4.1 Panel principal (Dashboard)

Dividido en dos pestañas para no mezclar tareas del momento con estadísticas históricas.

**Pestaña "Hoy" (vista predeterminada):**

- Si la caja del día aún no se ha abierto, el primer recuadro en pantalla es el botón **Abrir caja**.
- **Panel de alertas con acción directa:** insumos o productos con existencias bajas, reseñas nuevas, pedidos recién llegados de la tienda, avisos de ausencia de barberos, comprobantes de transferencia pendientes de validar y alerta si ocurre un fallo en el envío de correos.
- Conteo de citas del día clasificadas por estado (pendientes, confirmadas, en curso, completadas, canceladas y ausencias del cliente).
- **Mini agenda:** lista de las siguientes citas del día con hora, cliente, barbero y estado, más el botón "Ver agenda".
- **Barberos en turno:** indica en tiempo real quién está disponible, quién está atendiendo un corte y quién no asistió.
- Total de servicios realizados en el día (sumando citas y cortes sin cita).
- **Resumen de caja del día:** ingresos acumulados, gastos, propinas e ingreso neto.

**Pestaña "Rendimiento" (con selector por día, semana o mes que actualiza todos los indicadores):**

- Ingresos totales del periodo, porcentaje comparativo frente al periodo anterior y barra de avance hacia la meta mensual.
- Proporción de clientes nuevos frente a clientes frecuentes.
- Lista de los 5 servicios más solicitados.
- Rendimiento por barbero (cantidad de servicios e ingresos generados, destacando al barbero con mayor recaudación).
- Resumen de liquidaciones pendientes de pago.
- Tocar cualquier gráfica abre el módulo correspondiente con ese filtro aplicado. Incluye el botón "Ver reporte completo".

El registro detallado de movimientos del sistema vive únicamente en el módulo de Bitácora.

### 4.2 Citas y Agenda

- Vistas de calendario por día, semana y mes, además de vista en lista.
- Estados posibles: pendiente, confirmada, en curso, completada, cancelada y no asistió.
- Todas las reservas hechas por clientes en horarios libres quedan **confirmadas automáticamente**; el estado "pendiente" solo se utiliza cuando el administrador agenda manualmente un registro que requiere revisión posterior.
- Acciones disponibles: Nueva cita, Editar, Reprogramar, Cancelar, Marcar completada, Marcar que no asistió y Bloquear horarios.
- Para crear una cita nueva se selecciona cliente, servicio, barbero, fecha y una hora libre, y opcionalmente el nombre de la persona que será atendida.
- Filtros por barbero, servicio, estado y rango de fechas, junto con los botones Nueva cita, Buscar, Filtrar, Exportar e Ir a hoy.

### 4.3 Servicio sin cita

- Pantalla de captura rápida con botones grandes para los cortes más pedidos y asignación automática del precio sin cita.
- Utiliza la misma tarjeta de cobro rápido de un toque descrita para el barbero (sección 5.3).
- Identificar al cliente es opcional: por defecto se registra como "Cliente de paso", con opción de buscar un cliente existente por nombre o teléfono, o darlo de alta al vuelo como "Nombre (nuevo cliente)" agregando su teléfono si desea compartirlo. Ese nombre provisional puede editarse más adelante.
- Suma exactamente igual que una cita completada para comisiones, caja y reportes.

### 4.4 Barberos (empleados)

- Listado general con foto, nombre, especialidad y estado (activo, de descanso temporal o dado de baja).
- Ficha completa: datos personales, teléfono y correo, especialidades, horario laboral, porcentaje de comisión, servicios del catálogo que realiza, fecha de ingreso, fotografía de perfil y galería de trabajos.
- Casilla opcional **"Puede operar caja"**, pensada para habilitar a un barbero de confianza en la apertura, registro de gastos y cierre de caja cuando el administrador no se encuentra en el local.
- Acciones: Nuevo empleado, Editar, Activar o desactivar, Eliminar, Ver desempeño, Ver agenda, Ver liquidación y Ver asistencia.
- **Manejo de ausencias e inhabilitación por fechas:**
    1. Cuando un barbero envía un aviso de ausencia (o el administrador bloquea sus fechas directamente por un día, varios días o tiempo indefinido), se abre una vista con todas las citas comprometidas en ese periodo.
    2. Junto a cada cita afectada, el sistema sugiere automáticamente a otro barbero del equipo que esté libre a esa misma hora y realice ese corte.
    3. El administrador puede aplicar "Reasignar todas" en un clic o ajustar caso por caso.
    4. El cliente recibe un aviso tranquilo sin tener que confirmar nada: _"Tu cita del jueves a las 11:00 sigue en pie, ahora te atenderá Luis"_, acompañado de un enlace opcional por si prefiere cambiar el horario.
    5. Si ningún otro barbero está libre a esa hora exacta, el sistema propone moverla al horario disponible más cercano del mismo día y notifica al cliente de igual manera. Únicamente si el día entero está saturado se cancela la cita, enviando un enlace directo para elegir otro día con su corte ya preseleccionado.

### 4.5 Liquidación diaria

- El sistema calcula lo que corresponde pagar a cada barbero sumando sus comisiones por citas completadas y cortes sin cita del día, agregando sus propinas registradas y restando los adelantos pendientes.
- **Registro de adelantos:** permite anotar monto, fecha y comentario de un adelanto entregado al barbero; ese dinero se registra como salida en la caja del día y se descuenta automáticamente en su liquidación.
- Antes de cerrar el pago, el administrador puede modificar el monto manualmente; el sistema conserva tanto la cifra calculada originalmente como el monto real pagado.
- Consultas acumuladas por día, semana y mes, estado (pendiente o pagado) e historial individual por barbero.
- Al marcar una liquidación como pagada, se actualiza el historial del barbero y se registra el movimiento en el corte de caja.
- Botones: Calcular, Editar monto, Registrar adelanto, Marcar pagado, Ver historial y Exportar.
- **Nota sobre sueldos base:** el manejo de sueldos fijos queda fuera de esta versión (ver sección 10).

### 4.6 Asistencia

- Cada barbero registra su hora de entrada y de salida desde su propio panel.
- El administrador consulta un calendario general con asistencias, retardos y faltas, con facultad para corregir cualquier registro olvidado o erróneo.

### 4.7 Clientes

- Directorio con buscador rápido por nombre o número telefónico, incluyendo los registros provisionales creados en servicios sin cita y un indicador visible cuando un cliente tiene las reservas suspendidas por inasistencias.
- Ficha del cliente: datos de contacto, historial de visitas, conteo de inasistencias recientes, cortes habituales, gasto acumulado, notas de preferencias y fecha de última visita.
- Acciones: Nuevo cliente, Editar, Eliminar, Ver historial, **Reactivar reservas** (o anular una falta marcada por error), Enviar WhatsApp (abre conversación directa) y **Fusionar clientes** (para unificar perfiles duplicados).
- Botones principales: Nuevo cliente, Buscar y Exportar lista.

### 4.8 Servicios

- Catálogo oficial con nombre, descripción, duración en minutos, fotografía representativa, categoría y barberos habilitados para realizarlo.
- Manejo de dos tarifas dinámicas: **precio con cita** y **precio sin cita**.
- **Paquetes:** combinaciones fijas de servicios (por ejemplo, "Corte + barba") con su propio precio con cita, precio sin cita y duración. Para el cliente aparecen como una opción más del catálogo, así reserva en una sola decisión.
- Si cambia un precio, las citas ya reservadas conservan el precio vigente al momento de reservar.
- **Tiempo sugerido de regreso** por servicio (por ejemplo, 21 días para corte de cabello o 14 días para arreglo de barba) para enviar recordatorios oportunos al cliente.
- Acciones: Nuevo servicio, Editar, Activar o desactivar y Eliminar.

### 4.9 Inventario y productos

Se divide en dos apartados:

- **Insumos de trabajo interno** (gel, talco, champú, navajas): nombre, cantidad disponible, existencia mínima para alerta, unidad de medida y nombre del proveedor.
- **Productos a la venta** (visibles en la tienda pública): nombre, fotografía, descripción, precio de venta, categoría, existencia actual, existencia mínima, nombre del proveedor y estado activo o inactivo.

Reglas de inventario:

- Acciones: Nuevo insumo, Nuevo producto, Editar, Registrar entrada, Registrar salida, Ajustar inventario, Activar o desactivar producto y Ver historial de movimientos.
- Cuando cualquier artículo baja a su nivel mínimo, aparece una alerta en la pestaña "Hoy" del administrador.
- **Control de apartado en pedidos:** al confirmarse un pedido desde el carrito web, las unidades quedan apartadas; cuando el pedido se marca como entregado, se descuentan definitivamente; si se cancela, vuelven a quedar libres. **Los pedidos pendientes sin pago ni recolección vencen automáticamente tras un plazo configurable** (48 horas por defecto), liberando la mercancía y avisando al cliente. En ventas directas de mostrador el descuento es inmediato al cobrar.

### 4.10 Ventas y caja

- Punto de venta para cobrar servicios y productos en efectivo o transferencia bancaria.
- **Integración con cobros de barberos:** los cobros rápidos que realiza cada barbero desde su celular ingresan a la caja del día identificados con su nombre. Si el administrador todavía no ha hecho la apertura de caja, el cobro se guarda sin bloquear al barbero y se incorpora automáticamente en cuanto la caja se abra.
- Gestión de pedidos recibidos desde la tienda en línea con cinco estados: pendiente, pagado, en camino (exclusivo para envíos a domicilio), entregado y cancelado.
- Validación de transferencias: cuando un cliente sube foto o captura de su transferencia, el administrador la revisa desde aquí y marca el pedido como pagado.
- Funciones de caja: apertura con fondo inicial, registro de gastos del local, registro de propinas, cancelación o reimpresión de comprobantes, historial de ventas y corte de caja diario detallado por método de pago, por rubro (servicios frente a productos), por barbero y **descuentos aplicados por cada barbero**.
- Acciones: Nueva venta, Ver pedidos web, Marcar pagado, Marcar en camino, Marcar entregado, Cancelar pedido, Aplicar descuento, Enviar o imprimir recibo, Apertura de caja, Registrar gasto, Registrar propina y Corte de caja.

### 4.11 Promociones y descuentos

- Creación de promociones por porcentaje de descuento, dinámicas dos por uno o paquetes combinados, definiendo fechas de vigencia, servicios o productos incluidos, código de cupón opcional, límite de usos e imagen promocional.
- Se publican en la página principal y dentro de la sesión del cliente. **No se envían campañas publicitarias masivas por correo.**
- **Aplicación automática al cobrar:** las promociones vigentes que corresponden al servicio o producto aparecen ya aplicadas en la pantalla de cobro del barbero; si llevan cupón, el barbero solo lo escribe.
- **Descuentos rápidos permitidos al barbero:** el administrador define una lista corta de descuentos (por ejemplo 10 %, 20 %, \$20, \$50) y el **tope máximo** que un barbero puede aplicar sin autorización (por ejemplo, 20 %). Lo que supere el tope queda pendiente para el administrador.
- **Trazabilidad de descuentos:** cada descuento guarda barbero, fecha y hora, cliente, servicio o producto, precio original, monto descontado, motivo y, si aplica, promoción o cupón usado. Queda en la Bitácora (sin poder borrarse), en el corte de caja y en un reporte de descuentos por barbero. El administrador recibe una alerta si un barbero supera un número de descuentos al día que él define.
- La comisión del barbero se calcula sobre el **precio realmente cobrado** (después del descuento).
- Acciones: Nueva promoción, Editar, Activar o desactivar y Eliminar.

### 4.12 Galería

- Administra tanto las fotos de perfil del equipo (que alimentan "Nuestros barberos") como el portafolio de cortes realizados (que alimenta la galería pública indicando corte y autor).
- El administrador puede subir fotos propias y también ocultar o eliminar cualquier fotografía subida por los empleados.
- Botones: Subir foto, Eliminar y Ocultar o mostrar.

### 4.13 Reportes

- Consultas por día, semana, mes o rango personalizado sobre: ingresos totales, ingresos por barbero, por servicio y por venta de productos; comparativa de citas completadas frente a canceladas e inasistencias; clientes nuevos frente a recurrentes; propinas acumuladas; puntualidad y asistencia del equipo; movimientos de inventario; y descuentos aplicados por barbero (con motivo y detalle de cada uno).
- Botones: Generar reporte, Filtrar por fechas, Exportar a PDF y Exportar a Excel.

### 4.14 Reseñas

- Panel para leer las calificaciones y comentarios dejados por los clientes, responderles públicamente, ocultarlos o eliminarlos en caso de contenido inapropiado. Incluye filtro por barbero y promedio general.

### 4.15 Bitácora

- Registro cronológico e inalterable de seguridad que guarda fecha, hora, usuario, acción realizada y detalle del cambio. Incluye filtros por usuario, fecha y tipo de acción. Es estrictamente de solo lectura: nadie, ni siquiera el administrador, puede borrar entradas.

### 4.16 Configuración

- Datos generales de la barbería (nombre comercial, logotipo, dirección escrita, teléfono de contacto y coordenadas del mapa).
- Horario de apertura y cierre por cada día de la semana, definiendo manualmente si cada día es no laborable, de atención exclusiva sin cita o de atención con citas.
- Tiempo mínimo de anticipación permitido para que un cliente cancele o reprograme por su cuenta.
- Reglas de reserva: anticipación mínima para reservar (2 horas por defecto) y número de días hacia adelante con agenda abierta (30 por defecto).
- Tolerancia e inasistencias: minutos de tolerancia para llegar a la cita (15 minutos por defecto), número de faltas que activan la suspensión automática (3 por defecto) y ventana de días en que se contabilizan (60 días por defecto).
- Descuentos del barbero: lista de descuentos rápidos, tope máximo sin autorización y número de descuentos diarios que genera alerta.
- Permisos especiales: activación de la opción "Puede operar caja" por barbero.
- **Correo remitente (Gmail):** configuración de la cuenta de Gmail del negocio (mediante contraseña de aplicación SMTP) para el despacho automático de avisos y botón para enviar un correo de prueba.
- Datos bancarios (CLABE) o código QR para mostrar en pagos por transferencia.
- Configuración de entregas a domicilio: lista de colonias o zonas con su tarifa correspondiente, tarifa única fija o desactivación del envío a domicilio.
- Horas de tolerancia antes de cancelar pedidos pendientes de pago.
- Meta mensual de ingresos para el indicador del panel principal.
- Textos editables e imágenes de portada de la página principal.

### Resumen de flujos del administrador

1. **Apertura del día:** abre la caja registrando el fondo inicial y revisa la pestaña "Hoy" para atender alertas pendientes.
2. **Atención con cita:** el cliente agenda en línea (quedando confirmada al momento) o el administrador la anota; al llegar el cliente, el barbero inicia el servicio, lo termina y registra el cobro, reflejándose en caja y en su liquidación.
3. **Atención sin cita:** se elige el corte, se toca el método de pago y opcionalmente se anota el nombre del cliente; cuenta igual que una cita para caja y comisiones.
4. **Gastos operativos:** cualquier compra de insumos o gasto del día se anota en caja para descontarse en el cierre.
5. **Cierre de jornada:** revisa las liquidaciones calculadas para cada barbero, hace ajustes si corresponde, las marca como pagadas y ejecuta el corte de caja diario.
6. **Ausencia imprevista:** aprueba el aviso del barbero y reasigna sus citas desde una sola pantalla; los clientes reciben el aviso del cambio sin tener que hacer trámites adicionales.
7. **Pedidos de tienda:** recibe la alerta de pedido nuevo, valida el comprobante si fue transferencia, prepara los productos y actualiza el estado hasta su entrega.
8. **Control periódico:** registra entradas de mercancía, supervisa el calendario de asistencia y descarga reportes contables.

---

## 5. Interfaz del Empleado (barbero)

Diseñada específicamente para pantallas verticales de teléfono celular. En la cabecera muestra el nombre del barbero, su foto, su estado actual (que cambia solo) y la campana de avisos.

**Barra de navegación inferior de cinco accesos:**

- **Hoy**
- **Agenda**
- **Botón central destacado: Sin cita**
- **Ganancias**
- **Más** (agrupa Mis clientes, Mis trabajos, Mis reseñas, Avisar ausencia y Mi perfil y horario)

### 5.1 Hoy

- Botón superior grande para **Registrar entrada** al llegar a la barbería, que luego cambia a **Registrar salida** al terminar su jornada.
- Tarjeta con su próxima cita inmediata, mostrando las notas de preferencia del cliente y el botón **Iniciar**.
- Contadores claros con la cantidad de servicios realizados en el día y su ganancia estimada hasta el momento según su comisión.

### 5.2 Agenda

- Lista ordenada de sus citas del día con gesto para deslizar hacia otros días, acompañada de una vista semanal opcional.
- Al abrir cualquier cita puede leer las **notas sobre los gustos del cliente** (por ejemplo, "prefiere navaja baja en patillas") y un resumen de sus cortes anteriores.
- Botones de acción: Iniciar servicio, Completar (que abre directo el cobro), **Marcar que no asistió** (habilitado una vez cumplidos los 15 minutos de tolerancia después de la hora agendada) y Solicitar reprogramación al administrador. Incluye filtro por estado.
- En los días configurados por el negocio para trabajar sin citas, la pantalla muestra el aviso "Hoy trabajamos solo por orden de llegada (sin cita)".
- Si el administrador bloquea su día por ausencia, las citas reasignadas a otros compañeros salen de su lista mostrando una nota informativa.
- **Cambio de estado automático:** al tocar "Iniciar servicio" el barbero pasa automáticamente a figurar como **Ocupado**, y al terminar el cobro vuelve a **Disponible**.

### 5.3 Pantalla de cobro rápido (para citas y servicios sin cita)

Cada vez que el barbero toca "Completar" en una cita, o inmediatamente después de elegir el corte en un servicio sin cita, se despliega una sola tarjeta muy simple:

1. **Encabezado con corte y precio:** muestra el nombre del servicio y su tarifa correspondiente ya calculada (con cita o sin cita), con la promoción vigente ya aplicada si corresponde.
2. **Agregar producto (opcional):** botón **"+ Producto"** que abre una cuadrícula con fotos de los productos, primero los más vendidos. Cada toque suma una unidad (se ve el contador sobre la foto) y el total se actualiza. Solo aparecen productos con existencia.
3. **Descuento (opcional):** botón **"Descuento"** con los descuentos rápidos configurados por el administrador y un motivo de un toque (Promoción, Cliente frecuente, Corrección de precio u Otro con nota breve). Si el descuento supera el tope permitido, el cobro queda pendiente para el administrador.
4. **Selector opcional de propina:** botones rápidos para dejar sin propina, sumar 20 pesos, sumar 50 pesos o escribir otra cantidad.
5. **Cobro en un solo toque:** dos botones grandes para **Efectivo** o **Transferencia**, más un enlace discreto abajo para **Dejar pendiente**. Basta tocar el método de pago elegido para que el servicio (y los productos agregados) queden cobrados.

En el caso normal, sin productos ni descuento, sigue siendo **un solo toque**.

Reglas del cobro rápido:

- Si toca **Transferencia**, se muestra en pantalla la cuenta CLABE o código QR de la barbería para que el cliente pueda copiarlo o escanearlo ahí mismo.
- Al cobrar aparece un aviso temporal en pantalla con la opción **"Deshacer"** disponible durante 5 minutos por si presionó el método equivocado; transcurrido ese tiempo, solo el administrador puede editar el movimiento.
- El barbero no puede cambiar precios del catálogo. Solo puede aplicar los descuentos rápidos permitidos, y cada uno queda registrado con su nombre, hora y motivo para cualquier aclaración posterior. Descuentos mayores al tope o pagos divididos se dejan pendientes para el administrador.
- Los productos vendidos se descuentan del inventario al cobrar y se registran en caja como venta de productos atribuida al barbero.

### 5.3.1 Venta de solo productos

Si un cliente solo quiere comprar un producto (sin corte), el barbero toca el botón central **"Sin cita"** y elige la pestaña **"Solo producto"**: toca los productos, ve el total y toca Efectivo o Transferencia. Tres toques en el caso normal.

### 5.4 Registro de servicio sin cita

Se resuelve en segundos: primero toca el botón grande del corte realizado, luego registra el pago en la pantalla de cobro rápido y, de manera opcional, asocia al cliente (por defecto queda como "Cliente de paso", aunque puede buscarlo por nombre o teléfono o anotarlo como nuevo cliente). El servicio se suma de inmediato a su cuenta personal del día.

### 5.5 Ganancias

- Resumen claro de cuánto ha ganado hoy, en la semana y en el mes, detallando comisiones por servicio, propinas sumadas y adelantos descontados.
- Incluye debajo el listado completo de todos sus servicios realizados (con cita y sin cita) con fecha, nombre del cliente, corte y monto, filtrable por fechas.
- Muestra si la liquidación de cada día está pendiente o ya fue pagada por el administrador, junto con su historial de pagos recibidos.

### 5.6 Mis trabajos (portafolio de fotos)

- Permite tomar una fotografía directamente con la cámara del celular o elegirla de su galería y **seleccionar obligatoriamente a qué corte del catálogo corresponde** (dentro de los servicios que él realiza).
- Al guardarla se publica de inmediato en la galería pública de la barbería con su autoría, quedando sujeta a moderación del administrador.

### 5.7 Mis reseñas

- Consulta de todas las calificaciones con estrellas y opiniones escritas por los clientes que ha atendido, junto con su promedio personal (vista de solo lectura).

### 5.8 Mis clientes

- Lista de las personas que ha atendido con espacio para guardar notas útiles sobre su estilo de corte, ver su historial y registrar clientes nuevos rápidamente con nombre y teléfono.
- Permite corregir o completar el nombre de los registros provisionales creados durante cortes rápidos sin cita.

### 5.9 Avisar ausencia

- Formulario directo para elegir qué día o rango de días no podrá presentarse a trabajar y agregar un motivo opcional. Antes de enviarlo le indica cuántas citas agendadas tiene en esas fechas, y notifica de inmediato al administrador en la aplicación y por correo electrónico.

### 5.10 Mi perfil y horario

- Consulta y edición de su fotografía, datos personales, especialidades, lista de cortes del catálogo que domina, consulta de su horario asignado, solicitud de días libres y cambio de contraseña.

### 5.11 Avisos del barbero

- Recibe notificaciones cuando le reservan una cita nueva, cuando una cita cambia de hora, se cancela o se reasigna, y cuando el administrador confirma el pago de su liquidación.

**Privacidad entre empleados:** cada barbero ve estrictamente su propia agenda, sus propios clientes y sus propias ganancias. No tiene acceso a los ingresos de sus compañeros, ni a los reportes del negocio, ni al total de la caja general (salvo las funciones operativas de caja si el dueño le activó el permiso especial de encargado).

---

## 6. Interfaz del Cliente

Cuenta con una navegación limpia de cuatro apartados: **Inicio**, **Mis citas**, **Tienda** y **Perfil** (con la campana de avisos en la barra superior).

### 6.1 Inicio

- **Tarjeta de próxima cita:** si tiene una reserva activa, aparece al frente con la fecha, hora, barbero, precio y los botones para Reprogramar o Cancelar (indicando con claridad hasta qué día y hora tiene permitido hacerlo).
- **Reserva rápida en dos toques:** cuando no tiene cita activa, destaca un botón grande de **"Reservar lo mismo"** que precarga su último corte con su último barbero para que solo elija la hora, acompañado del botón para hacer una reserva nueva distinta.
- **Aviso claro en caso de suspensión por faltas:** si el cliente acumuló 3 inasistencias recientes, en lugar de los botones de reserva ve un recuadro respetuoso explicando por qué las citas en línea están pausadas para su cuenta (mostrando las fechas de las 3 citas a las que no acudió), recordándole que sigue siendo bienvenido directamente en el local por orden de llegada (sin cita) e incluyendo un botón de WhatsApp para solicitar al administrador la reactivación.
- Muestra el recordatorio amistoso cuando ya se cumplió el tiempo recomendado desde su último corte.
- Incluye un detalle de fidelidad visual (por ejemplo, "Llevas 8 meses cortándote con Carlos").
- Muestra la dirección de la barbería, el mapa interactivo y el botón para escribir por WhatsApp.

### 6.2 Reservar cita

Utiliza el mismo flujo ágil descrito en la sección 3.3. El sistema deduce automáticamente cuáles son su corte y su barbero favoritos a partir de sus visitas previas y los coloca en primer lugar para ahorrarle búsquedas. La fecha y hora quedan apartadas hasta que el cliente confirma: si otro le gana el lugar, la página se recarga, esa fecha u hora se inhabilita y se le muestran los horarios libres más cercanos.

### 6.3 Mis citas

- **Próximas:** detalle completo de la reserva con opciones para reprogramar o cancelar mientras esté dentro del tiempo límite configurado. Si el plazo ya venció, los botones se reemplazan por un acceso directo para comunicarse por WhatsApp con el local.
- **Pasadas:** historial cronológico con fecha, barbero, servicio recibido y precio pagado. Cada registro incluye el botón **Calificar** (si aún no ha dejado reseña de esa visita) y el botón **Reservar otra vez**.

### 6.4 Tienda y carrito

- Catálogo de productos disponibles con foto, descripción, precio y existencias actuales.
- **Carrito libre sin inicio de sesión previo:** el visitante puede agregar productos y ajustar cantidades libremente (el carrito se conserva en su navegador). Únicamente al tocar "Confirmar pedido" pasa por la pantalla de acceso (Google o correo con código), y al terminar regresa a confirmar su pedido con sus artículos intactos.
- Controles del carrito: botones para sumar o restar unidades (sin rebasar nunca la existencia real disponible; al bajar a cero el artículo se retira), botón para quitar un producto y opción para vaciar el carrito. Cada renglón muestra miniatura, nombre, precio unitario, cantidad y subtotal.
- **Cierre del pedido en una sola pantalla:** el cliente elige si pasa a recogerlo a la barbería o si lo quiere a domicilio (cuando el envío esté habilitado), selecciona su colonia o zona para ver al instante el costo de envío sumado al total, elige cómo pagará (al recibir o mediante transferencia adjuntando comprobante) y confirma la compra.
- **Mis pedidos:** listado con el seguimiento de cada compra (pendiente, pagado, en camino, entregado o cancelado). El cliente puede cancelar por sí mismo cualquier pedido pendiente que aún no haya sido pagado; si ya realizó el pago, la cancelación se gestiona con el administrador.

### 6.5 Perfil

- Muestra su nombre, correo electrónico y foto tomados de Google, teléfono de contacto editable, interruptores para sus preferencias de notificaciones, listado de las reseñas que ha escrito y botón para cerrar sesión.

### 6.6 Calificación en un toque

En cuanto el barbero marca el servicio como completado, el cliente recibe una notificación en la aplicación y por correo electrónico preguntándole qué tal le pareció la atención de su barbero. El enlace abre directamente las cinco estrellas para calificar en un toque, dejando el comentario escrito como opcional. Solo se permite una reseña por servicio efectivamente realizado.

### 6.7 Avisos dentro de la aplicación

Bandeja con confirmaciones de reserva, avisos de cambios de horario o de barbero, recordatorios de cita, seguimiento de pedidos de tienda y promociones vigentes del local.

### Resumen de flujos del cliente

1. **Primera visita:** elige corte, barbero y hora libre, entra con Google o con su correo y código de verificación, confirma su nombre y teléfono, toca "Continuar" en "Todo está listo" y confirma su resumen. Su cita queda lista al instante y recibe el comprobante en su correo.
2. **Repetir corte habitual:** entra a Inicio o Mis citas, toca "Reservar lo mismo", elige hora y confirma.
3. **Ajuste por imprevisto en la barbería:** si su barbero falta, recibe un mensaje avisándole quién lo atenderá en su mismo horario sin que tenga que hacer ningún trámite, salvo que él prefiera elegir otra hora desde el enlace incluido.
4. **Cambiar o cancelar:** entra a Inicio o Mis citas y modifica su reserva dentro del horario permitido.
5. **Dejar reseña:** abre el aviso tras su corte, toca las estrellas y listo.
6. **Comprar un producto:** arma su carrito, entra con Google o con su correo si no lo había hecho, indica entrega y pago en una sola pantalla y confirma.

---

## 7. Sistema de notificaciones y correo electrónico (Gmail)

### 7.1 Tabla de avisos por rol (Fase 1)

| Evento del sistema                                                       | Cliente                  | Barbero      | Administrador |
| ------------------------------------------------------------------------ | ------------------------ | ------------ | ------------- |
| Código de verificación para inicio de sesión del cliente (OTP)           | Correo (Fase 1)          | No aplica    | No aplica     |
| Nueva cita reservada (confirmada al instante)                            | App y correo             | App y correo | App           |
| Recordatorio un día antes de la cita                                     | App y correo             | No aplica    | No aplica     |
| Cita cancelada, reprogramada o reasignada                                | App y correo             | App y correo | App           |
| Suspensión de reservas tras 3 inasistencias (con explicación del motivo) | App y correo             | No aplica    | App           |
| Barbero reporta que no asistirá                                          | No aplica                | No aplica    | App y correo  |
| Nuevo pedido en tienda en línea                                          | No aplica                | No aplica    | App y correo  |
| Cambio de estado en un pedido                                            | App y correo             | No aplica    | No aplica     |
| Pedido cancelado por vencimiento de tiempo                               | App y correo             | No aplica    | App           |
| Solicitud de reseña al terminar un corte                                 | App y correo             | No aplica    | No aplica     |
| Recordatorio por tiempo sugerido de regreso                              | App y correo             | No aplica    | No aplica     |
| Liquidación marcada como pagada                                          | No aplica                | App          | No aplica     |
| Alertas de stock bajo, reseña nueva o comprobante recibido               | No aplica                | No aplica    | App           |
| Fallo en el envío de correos del sistema                                 | No aplica                | No aplica    | App           |
| Promociones y descuentos vigentes                                        | Solo en App y página web | No aplica    | No aplica     |
| Recuperación de contraseña del personal                                  | No aplica                | Correo       | Correo        |

Regla de privacidad: cualquier modificación sobre una cita notifica exclusivamente al cliente dueño de esa reserva y al barbero involucrado.

### 7.2 Envío mediante Gmail y enlaces manuales de WhatsApp

- **Avisos automáticos por Gmail:** en esta primera etapa todos los avisos externos (incluyendo los códigos OTP de acceso por correo) salen mediante una cuenta de Gmail del negocio conectada por SMTP (con contraseña de aplicación de Google) y procesada en segundo plano mediante la cola de trabajos de Laravel, sin costos adicionales de infraestructura.
- **Buenas prácticas de entrega:** los correos utilizan plantillas claras con la identidad de la barbería, incluyen botón para agregar la cita al calendario de Google en un clic, se limitan exclusivamente a avisos transaccionales (respetando el límite diario gratuito de Gmail de hasta 500 correos al día) y permiten al cliente elegir en su Perfil qué recordatorios desea recibir.
- **Enlaces directos de WhatsApp sin automatización:** se conservan todos los botones de contacto manual que abren la conversación directa en WhatsApp (el botón flotante en la página pública, el botón para hablar con el local cuando venció el plazo de cancelación o ante una suspensión, y el botón "Enviar WhatsApp" en la ficha del cliente del administrador). Estos enlaces estándar no requieren servidor adicional, no tienen costo y no conllevan ningún riesgo de bloqueo.
- **Preparado para crecer a WhatsApp o SMS:** el sistema de notificaciones de Laravel se construye con canales desacoplados y ya conserva el teléfono de cada usuario, de modo que si más adelante el dueño decide contratar avisos automáticos por WhatsApp o SMS, solo se conectará el nuevo canal sin rehacer las pantallas ni las reglas del negocio.

---

## 8. Elementos fuera del alcance de esta versión

- Sistema de puntos o programa de lealtad (cualquier beneficio promocional se maneja desde el módulo de Promociones).
- Módulo independiente de administración de proveedores (únicamente se anota el nombre del proveedor como dato informativo en cada producto o insumo).
- Inicio de sesión con Apple ID (descartado temporalmente por el costo anual de membresía; puede añadirse más adelante).
- Registro con usuario y contraseña para clientes (reemplazado por acceso sin contraseña mediante Google o código de verificación al correo).
- Cobro automatizado en línea con pasarela bancaria (previsto para una segunda etapa).
- Cálculo de tarifa de envío por kilometraje o geolocalización.
- Confirmación manual de reservas por parte del barbero.
- Acceso con número de teléfono y códigos OTP por WhatsApp o SMS (pendiente de acordar costos con el dueño para Fase 2).
- Automatización de mensajes por WhatsApp o SMS (en esta primera etapa los avisos automáticos salen por Gmail y dentro de la aplicación; los enlaces manuales para abrir chat de WhatsApp sí se incluyen).
- Difusión de campañas publicitarias masivas.
- Cálculo de sueldos base fijos para empleados.
- Pagos con tarjeta (en caja, en la tienda y en el cobro del barbero).

---

## 9. Carga inicial de datos (guía de puesta en marcha)

Para publicar el sitio con información real desde el primer día, el administrador completará mediante el asistente guiado:

1. Identidad del negocio: nombre, logotipo, dirección, ubicación en el mapa y textos principales de portada.
2. Calendario operativo: días y horarios de trabajo con cita, días exclusivos sin cita, días de descanso y tiempo límite para cancelaciones.
3. Catálogo de servicios: nombre del corte, foto, duración, precio con cita, precio sin cita y días sugeridos para recordar la siguiente visita.
4. Equipo de barberos: nombre, foto, especialidad, reseña biográfica, cortes del catálogo que realiza, horario individual y porcentaje de comisión.
5. Tienda e insumos: catálogo inicial de productos a la venta (con foto, precio, existencias y mínimo de alerta) e insumos de trabajo interno.
6. Reglas de tienda: zonas o tarifa fija de entrega a domicilio (o solo recolección en local) y horas de vigencia para pedidos sin pagar.
7. Correo de notificaciones: conexión de la cuenta Gmail del negocio y envío de correo de prueba.
8. Contenido comercial opcional: meta de ingresos del mes, promociones de apertura y primeras fotos de trabajos para la galería.

---

## 10. Temas pendientes de definir a futuro

- **Mensajería y acceso por WhatsApp o SMS (Fase 2):** presentar más adelante al dueño del negocio las opciones técnicas, costos e implicaciones (API oficial de Meta, servidor con Evolution API o proveedor de SMS) tanto para avisos al teléfono como para activar el inicio de sesión con código por WhatsApp con respaldo de SMS.
- **Comisión por venta de productos:** pendiente de definir si el barbero ganará un porcentaje sobre los productos que venda (mientras tanto se maneja sin comisión).
- **Esquema de sueldos fijos:** definir más adelante las reglas para barberos contratados bajo esquema mixto (sueldo base más comisión) y cómo deberá impactar ese sueldo en las liquidaciones, cortes de caja y reportes financieros.
