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
- Editor multipista: añadir pistas y visualizar ondas; cada canal tiene volumen, silencio, compresión independiente y envíos ajustables a buses compartidos de reverb y delay. Reproducción sincronizada y exportación WAV renderizada con efectos.
- Detector de tonalidad para pistas instrumentales: análisis espectral local de hasta 2 minutos, estimación de tonalidad mayor/menor y notas predominantes; permite enviar la tonalidad estimada a los controles del Auto-Tune.

## Alcance y límites del audio
La puerta de ruido es un expansor/gate sencillo. Ayuda a bajar el ruido en pausas, pero **no elimina ruido continuo que se escucha debajo de la voz** y no es reducción espectral ni IA. Si el umbral se ajusta demasiado alto puede cortar finales de palabras; conviene probarlo con cuidado.
La ecualización utiliza filtros Web Audio, la compresión y el limitador final utilizan DynamicsCompressorNode y el render se realiza con OfflineAudioContext. Los perfiles son puntos de partida, no presets universales: deben ajustarse según micrófono, voz y mezcla. El analizador de tono usa un detector YIN simplificado. La afinación automática incluida es una primera versión monofónica basada en detección por ventanas y ajuste hacia la nota permitida más cercana; el control de intensidad mezcla entre corrección nula y completa. Puede producir artefactos en transiciones, vibrato, notas rápidas, acordes o acompañamiento fuerte. No equivale todavía a un Auto-Tune comercial con seguimiento avanzado de tono y preservación de formantes; debe probarse con voces reales antes de considerarse calidad de estudio. El detector de tonalidad de instrumental es orientativo: mezcla, bajo, percusión, acordes, afinaciones alternativas y cambios de tonalidad pueden confundir la estimación; el porcentaje es una similitud estadística, no una probabilidad garantizada. Los envíos de reverb y delay usan un impulso sintético y una línea de delay con realimentación; son efectos iniciales de mezcla, no emulaciones de hardware o plugins comerciales. La compresión por canal y el limitador del bus se procesan con Web Audio. Deben probarse con sesiones reales y el nivel de salida puede depender de la suma de pistas. La separación de stems, generación de segundas voces/coros/ad-libs mediante IA, arreglos automáticos, instrumentales generados y mastering automático aún no están implementados; requerirán un motor de IA compatible y una integración de servicio.

## Conversión vocal IA gratuita (RVC)
El módulo 07 enlaza al Space público [Speech & Vocals RVC](https://huggingface.co/spaces/h8fntsqac/speech-vocals-rvc), que admite conversión de voz hablada y cantada mediante una voz de demostración o un modelo RVC propio. El flujo inicial es manual: exportar la toma, convertirla en el servicio externo, descargar el resultado y añadirlo como pista al editor multipista. No existe todavía una conexión automática entre el navegador y RVC, ni generación autónoma de armonías, segundas voces o ad-libs. Los audios cargados se envían al servicio externo; el usuario debe revisar sus condiciones y evitar subir material privado sin autorización. Hugging Face documenta cuotas ZeroGPU diarias limitadas (5 minutos para cuenta gratuita autenticada y 2 minutos sin autenticar), sujetas a cambios, colas y disponibilidad. No se ha contratado ni activado ningún servicio de pago.

## Privacidad y compatibilidad
El audio se procesa localmente en el navegador; no se carga a un servidor desde estos módulos. La grabación requiere un navegador compatible con MediaRecorder y permiso del micrófono. El procesamiento depende del soporte de Web Audio API, AudioBuffer y OfflineAudioContext, además de la memoria disponible en el dispositivo.

## Publicación
En GitHub: **Settings → Pages → Deploy from a branch → main → /(root)**. Guarda y espera la publicación.

## Próximas etapas
1. Probar y mejorar la afinación automática con voces reales, reduciendo artefactos y mejorando el seguimiento de tono.
2. Reducción de ruido más avanzada para ruido constante y ambientes.
3. Coros, armonías y ad-libs generados con IA, manteniendo la voz original como protagonista.
4. Mejoras multipista: edición por regiones, paneo, automatización y proyectos guardados.
5. Integrar un motor IA para segundas voces, armonías, coros y ad-libs sincronizados.
6. Instrumentales y herramientas avanzadas de mezcla/masterización.
