# Estudio de Grabaciones Doble N Records — Windows

## Primera entrega del DAW para Windows 11

Esta aplicación empaqueta la interfaz y el motor de producción vocal web existente en una ventana de escritorio independiente mediante Electron. Incluye la interfaz del estudio, importación, reproducción y procesamiento que ya estén implementados en la web, sin exigir abrir un navegador.

## Qué incluye esta etapa

- Aplicación Windows x64 con instalador y versión portable.
- Ventana de escritorio dedicada, sin barra de direcciones del navegador.
- Carga local de la interfaz del estudio y su AudioWorklet.
- Contexto aislado: la interfaz no recibe acceso directo a Node.js.

## Lo que todavía no incluye

Esta primera EXE de escritorio todavía utiliza el motor Web Audio del DAW actual. **No es aún un host VST3 nativo** y no puede cargar directamente Waves o Antares como plugins de escritorio. El host VST3 nativo será una fase posterior que requiere implementar escaneo, carga, interfaz y procesamiento real de plugins.

## Siguiente fase nativa

1. Motor de audio nativo con selección de entrada/salida, frecuencia y buffer.
2. Host VST3 x64 y escáner de compatibilidad.
3. Canal vocal, cadena de efectos y guardado de sesiones.
4. Instalador firmado y pruebas de compatibilidad en Windows 11.

Los plugins comerciales permanecen instalados en el PC del usuario; no se copian ni se distribuyen con la aplicación.
