# Estudio de Grabaciones Doble N Records — Windows

## Estado de la aplicación de escritorio

La aplicación Windows sigue usando Electron y el motor Web Audio de la interfaz para reproducir y procesar las pistas. La prueba C++ de audio nativo es independiente y todavía no sustituye al motor de audio del DAW.

## Hito nativo VST3 en desarrollo

- Se incorpora el SDK oficial VST 3.8.1 y se compila un escáner nativo x64.
- El escáner usa la API de hosting de Steinberg para abrir módulos VST3 y enumerar sus clases de efectos de audio.
- La compilación de Windows valida que el SDK y la API de hosting se integren en el proyecto.

## Lo que todavía falta antes de afirmar que Waves o Antares funcionan dentro del DAW

- Conectar el escáner con la interfaz Electron.
- Instanciar y mantener plugins cargados mediante un host VST3.
- Configurar buses, parámetros y procesamiento de audio en bloques.
- Integrar el motor nativo con el canal vocal sin duplicar el motor Web Audio.
- Alojar las ventanas gráficas nativas de los plugins y probar compatibilidad con cada plugin.

**Importante:** esta fase todavía no carga ni procesa audio a través de Waves o Antares. No se debe presentar el escáner como un host VST3 terminado.

## Optimización de memoria

Se mantiene el objetivo de no duplicar buffers de audio ni ejecutar dos motores de audio para la misma pista. La integración del host debe procesar bloques reutilizables y liberar las instancias al retirar un efecto.

## Licencia

El SDK VST 3.8.1 se distribuye bajo MIT. La distribución debe conservar el aviso de copyright y el texto de licencia de Steinberg.
