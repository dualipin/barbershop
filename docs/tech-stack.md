# Stack Tecnológico

Resumen breve de las tecnologías principales utilizadas en el proyecto.

## Arquitectura

- **SPA con Inertia.js** (SSR deshabilitado en `vite.config.ts` y `config/inertia.php`): Laravel gestiona el enrutamiento y los datos, y React renderiza la interfaz en el cliente sin necesidad de una API REST tradicional ni Node.js en producción.

## Backend

- **PHP ^8.3** y **Laravel 13**: Framework principal del servidor.
- **Inertia.js (`inertiajs/inertia-laravel`)**: Conector entre controladores Laravel y vistas React.
- **Laravel Fortify**: Autenticación, registro, verificación y autenticación de dos factores (2FA).
- **Laravel Passkeys**: Soporte para inicio de sesión con passkeys (WebAuthn).
- **Laravel Wayfinder**: Genera helpers TypeScript tipados a partir de las rutas y controladores de Laravel.
- **SQLite**: Base de datos configurada en desarrollo (`database/database.sqlite`).

## Frontend

- **React 19 + React Compiler**: Biblioteca de interfaz de usuario con optimización automática de renderizado.
- **TypeScript**: Tipado estático en páginas, componentes, hooks y rutas generadas.
- **Vite / Vite+ (`vite-plus` + `laravel-vite-plugin`)**: Compilación de assets, servidor de desarrollo y carga de Google Fonts (_Space Grotesk_, _JetBrains Mono_, _Instrument Sans_).
- **Tailwind CSS v4 + `tw-animate-css`**: Estilos utility-first, tema claro/oscuro y animaciones CSS.
- **shadcn/ui + Radix UI**: Componentes de UI accesibles y personalizables en `resources/js/components/ui`.
- **Lucide React**: Librería de íconos.
- **Sonner**: Notificaciones tipo _toast_.
- **Input OTP**: Campo especializado para códigos de verificación (2FA).

## Calidad y Pruebas

- **Pest 5**: Suite de pruebas para el backend.
- **Larastan (PHPStan)**: Análisis estático de código PHP.
- **Laravel Pint**: Formateador de código PHP.
- **Vite+ (`vp check`)** y **tsc**: Linting, formateo y verificación de tipos en el frontend.
