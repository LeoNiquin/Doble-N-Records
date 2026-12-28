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
- Estudio multipista enfocado en producción vocal: importar tomas separadas y clasificarlas como voz principal, dobles izquierda/derecha, armonía alta/baja, coro, ad-libs, instrumental o referencia. Cada pista permite volumen, mute, solo, panorama, compresión y envíos de reverb/delay; incluye mezcla sincronizada y exportación WAV.
- Editor multipista vocal con línea de tiempo: carriles por toma, regla de tiempo, forma de onda por clip, mover clips arrastrando, recortar inicio/final de forma no destructiva y dividir clips en la posición del cursor. Los clips pueden quedar separados dentro de una misma pista; reproducción y exportación WAV respetan sus posiciones y recortes. Cada canal tiene volumen, panorama estéreo, mute, solo, compresión y envíos de reverb/delay. Guardado y apertura de sesiones en IndexedDB conservan audio, clips, posiciones y ajustes en el mismo navegador/dispositivo.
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

## Estudio vocal
La interfaz prioriza grabación, organización y mezcla de voces. Puedes importar tomas distintas, asignarles una función vocal y mezclarlas como capas independientes. La duplicación de una pista es solo una copia de referencia: una doble voz natural necesita una segunda interpretación grabada. Las armonías altas/bajas y coros deben importarse como tomas reales; la generación automática de voces y armonías mediante IA todavía no está implementada. El mezclador incluye volumen, mute/solo, panorama estéreo, compresión por canal y envíos compartidos de reverb y delay. La exportación actual es WAV estéreo.

No es una copia de FL Studio ni un DAW profesional completo. Aún faltan automatización, afinación avanzada por pista, ecualizador independiente en cada canal y generación IA de segundas voces.

## Próximas etapas
1. Mejorar el afinador y la corrección automática con pruebas de voces reales.
2. Añadir reducción de ruido más avanzada para ambientes y ruido constante.
3. Incorporar creación y edición de segundas voces, armonías y coros; distinguir claramente las funciones locales de las que requieran IA externa.
4. Ampliar el multipista con automatización y herramientas de edición vocal por pista.
5. Explorar instrumentales y herramientas avanzadas de mezcla/masterización sin activar servicios de pago.

## Dirección del producto: DAW vocal con IA

NIQ STUDIO AI será un único DAW integrado, inspirado en estudios profesionales y especializado exclusivamente en producción vocal. No incluirá Piano Roll, Channel Rack, secuenciador de baterías ni instrumentos virtuales como funciones centrales.

### Funciones objetivo
- Grabación, edición y arreglos multipista: voz principal, dobles L/R, armonías, coros y ad-libs.
- Afinación vocal, edición de tono por pista y mezclador con EQ, compresión, de-esser, reverb, delay, paneo, automatización y master.
- NIQ AI Vocal Producer: mejorar la voz conservando su identidad; limpiar ruido y reverberación; sugerir cadenas de mezcla; separar voz e instrumental; crear dobles y armonías en pistas independientes desde una toma de referencia.

### Integración responsable de IA
Las funciones de generación y restauración con IA son objetivos, no deben aparecer como operativas hasta integrar y probar motores reales. GitHub Pages por sí solo no ejecuta de forma fiable modelos de audio pesados. Antes de integrar cada modelo se comprobarán licencia, hardware, privacidad y coste. No se conectarán servicios de pago ni se enviará audio a terceros sin autorización explícita.

### Etapas
1. Estabilizar el DAW vocal integrado: clips, reproducción, mezcla y sesiones.
2. Mejorar procesamiento local y afinación con comparación A/B.
3. Integrar restauración vocal con un modelo compatible.
4. Integrar dobles y armonías generadas en pistas separadas.
5. Añadir separación de stems y asistente de mezcla tras validar sus motores.
