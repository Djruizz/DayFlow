# Ritmo — Productividad Personal para Vacaciones

Aplicación web **100% local**, *mobile-first* e instalable como PWA para mantener una rutina equilibrada y gamificada durante tus vacaciones, sin cuentas ni servidores.

## Características
- **Tablero Hoy / Mañana / Para después:** organización en franjas flexibles (*Mañana*, *Tarde*, *Noche*), vista previa bloqueada de Hábitos Base para mañana, bandeja sin fecha y acciones rápidas de 1 toque.
- **Gamificación:** XP por dificultad (`+10`, `+25`, `+50 XP`) o sesiones Focus (`+25 XP`), **Escudo de Racha** con Hábitos Esenciales (máx. 3), **Bono de Equilibrio Diario** (`+20 XP`) y **Modo Descanso**.
- **Modo Focus:** temporizador Pomodoro o cronómetro libre con alerta sonora (Web Audio API) y pantalla siempre encendida (Screen Wake Lock API).
- **Tienda de Recompensas, Mapa de Calor y Respaldo JSON:** canje de XP, seguimiento por días de la temporada y exportación/importación local.

## Desarrollo y build
```bash
npm install
npm run dev      # Servidor local
npm run test     # Pruebas unitarias (Vitest)
npm run build    # Build de producción en dist/ (con PWA)
```

## Publicación recomendada
Compatible directamente con **Vercel**, **Cloudflare Pages** o **Netlify**:
- **Build command:** `npm run build`
- **Output directory:** `dist`
