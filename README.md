# NIQ STUDIO AI — Doble N Records

Estudio musical web para grabar, preparar y mezclar audio desde el navegador.

## Funciones disponibles
- Interfaz adaptable a celular y computadora.
- Importar audio y escuchar vista previa.
- Grabar voz desde el micrófono (requiere permiso y HTTPS).
- Selección de estilo musical como referencia.
- Procesador vocal local: perfiles iniciales de voz (natural, cálido, brillante, cumbia, huayno y voz suave/cristiana), ecualización, presencia, compresión, ganancia y limitador final de picos.
- Puerta de ruido ajustable: detecta niveles por debajo del umbral y atenúa el fondo durante pausas con ataque y liberación suaves.
- Analizador vocal mejorado: detector YIN simplificado con ajuste parabólico de frecuencia, estimación de confianza media y nota de referencia; analiza hasta 60 segundos localmente.
- Afinación automática vocal básica: intensidad ajustable de 0 a 100%, selección de tonalidad y escala mayor, menor natural o cromática; procesamiento local.
- Comparación A/B entre original y procesado.
- Exportación de voz procesada en WAV.
- Secuenciador de batería tipo Channel Rack: patrón de 16 pasos con bombo, caja, hi-hat y platillo; tempo ajustable (40–240 BPM), swing, reproducción de un compás y renderizado del patrón a una pista WAV que se incorpora al multipista. Los patrones y el tempo se conservan en las sesiones guardadas.
- Editor multipista: añadir pistas y visualizar ondas; cada canal tiene volumen, panorama estéreo izquierda/derecha, silencio, escucha Solo, compresión independiente y envíos ajustables a buses compartidos de reverb y delay. Incluye control de volumen maestro para toda la mezcla, reproducción sincronizada y exportación WAV que respeta el Solo y el nivel maestro. Guardado y apertura de sesiones multipista en IndexedDB del mismo navegador/dispositivo, conservando audio y ajustes de mezcla.
- Detector de tonalidad para pistas instrumentales: análisis espectral local de hasta 2 minutos, estimación de tonalidad mayor/menor y notas predominantes; permite enviar la tonalidad estimada a los controles del Auto-Tune.

## Alcance y límites del audio
La puerta de ruido es un expansor/gate sencillo. Ayuda a bajar el ruido en pausas, pero **no elimina ruido continuo que se escucha debajo de la voz** y no es reducción espectral ni IA. Si el umbral se ajusta demasiado alto puede cortar finales de palabras; conviene probarlo con cuidado.
La ecualización utiliza filtros Web Audio, la compresión y el limitador final utilizan DynamicsCompressorNode y el render se realiza con OfflineAudioContext. Los perfiles son puntos de partida, no presets universales: deben ajustarse según micrófono, voz y mezcla. El analizador de tono usa un detector YIN simplificado. La afinación automática incluida es una primera versión monofónica basada en detección por ventanas y ajuste hacia la nota permitida más cercana; el control de intensidad mezcla entre corrección nula y completa. Puede producir artefactos en transiciones, vibrato, notas rápidas, acordes o acompañamiento fuerte. No equivale todavía a un Auto-Tune comercial con seguimiento avanzado de tono y preservación de formantes; debe probarse con voces reales antes de considerarse calidad de estudio. El detector de tonalidad de instrumental es orientativo: mezcla, bajo, percusión, acordes, afinaciones alternativas y cambios de tonalidad pueden confundir la estimación; el porcentaje es una similitud estadística, no una probabilidad garantizada. Los envíos de reverb y delay usan un impulso sintético y una línea de delay con realimentación; son efectos iniciales de mezcla, no emulaciones de hardware o plugins comerciales. La compresión por canal y el limitador del bus se procesan con Web Audio. Deben probarse con sesiones reales y el nivel de salida puede depender de la suma de pistas. La separación de stems, generación de segundas voces/coros/ad-libs mediante IA, arreglos automáticos, instrumentales generados y mastering automático aún no están implementados; requerirán un motor de IA compatible y una integración de servicio.

## Proyectos locales
Las sesiones multipista se guardan en IndexedDB del navegador e incluyen el audio de cada pista y sus ajustes de mezcla. Los proyectos permanecen en el mismo navegador y dispositivo: no se sincronizan entre teléfonos o computadoras ni se suben a la nube. Si se borran los datos del sitio o se cambia de navegador/dispositivo, los proyectos locales pueden perderse. Conviene conservar también los archivos originales de audio.

## Privacidad y compatibilidad
El audio se procesa localmente en el navegador; no se carga a un servidor desde estos módulos. La grabación requiere un navegador compatible con MediaRecorder y permiso del micrófono. El procesamiento depende del soporte de Web Audio API, AudioBuffer y OfflineAudioContext, además de la memoria disponible en el dispositivo.

## Publicación
En GitHub: **Settings → Pages → Deploy from a branch → main → /(root)**. Guarda y espera la publicación.

## Evolución hacia DAW
La interfaz y el flujo empiezan a adoptar una organización inspirada en estaciones de trabajo como FL Studio: Channel Rack/Step Sequencer, tempo y swing, creación de patrones de batería y conversión a pistas de audio, además de mezclador multipista con Solo/Mute, panorama, envíos, compresión y salida maestra. Es una implementación inicial y no una copia de FL Studio ni un DAW profesional completo. Faltan Piano Roll/MIDI, Playlist de patrones y clips, edición temporal, automatización, grabación multipista y más instrumentos virtuales.

## Próximas etapas
1. Mejorar el afinador y la corrección automática con pruebas de voces reales.
2. Añadir reducción de ruido más avanzada para ambientes y ruido constante.
3. Incorporar creación y edición de segundas voces, armonías y coros; distinguir claramente las funciones locales de las que requieran IA externa.
4. Ampliar el multipista con edición por regiones y automatización.
5. Explorar instrumentales y herramientas avanzadas de mezcla/masterización sin activar servicios de pago.
