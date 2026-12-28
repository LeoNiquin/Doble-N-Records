# NIQ STUDIO AI — Doble N Records

Estudio musical web para grabar, preparar y mezclar audio desde el navegador.

## Funciones disponibles
- Interfaz adaptable a celular y computadora, con identidad visual oscura y dorada.
- Importar audio compatible y escuchar una vista previa.
- Grabar voz desde el micrófono (requiere permiso y HTTPS).
- Seleccionar un estilo musical de referencia.
- **Procesador vocal local:** ecualización de graves, medios y agudos; control de presencia; compresión dinámica y ganancia de salida.
- Comparación A/B entre audio original y procesado.
- Exportación de la voz procesada en WAV.
- Editor multipista: añadir varias pistas, visualizar ondas, ajustar volumen, silenciar, reproducir juntas y exportar mezcla WAV estéreo.

## Procesamiento vocal: alcance actual
Los efectos se ejecutan localmente con Web Audio API. La ecualización utiliza filtros, la compresión utiliza DynamicsCompressorNode y la salida se renderiza con OfflineAudioContext. El módulo **no** realiza todavía corrección automática de afinación, eliminación inteligente de ruido, separación de stems, generación de coros IA ni mastering automático. No se anuncian como funciones terminadas.

## Privacidad y compatibilidad
Los archivos seleccionados para estos procesos permanecen en el navegador y no se cargan a un servidor. La grabación necesita un navegador compatible con MediaRecorder y acceso al micrófono. El procesamiento depende del soporte de Web Audio API y OfflineAudioContext del navegador y de la memoria disponible en el dispositivo.

## Publicación
En GitHub, abre **Settings → Pages**, selecciona **Deploy from a branch**, elige **main** y la carpeta **/(root)**. Guarda y espera a que GitHub Pages publique el sitio.

## Próximas etapas
1. Afinación vocal real y reducción de ruido con algoritmos adecuados.
2. Coros, armonías y ad-libs generados con IA, manteniendo la voz original como protagonista.
3. Mejoras del editor multipista: edición por regiones, paneo, efectos por pista y proyectos guardados.
4. Instrumentales y herramientas de mezcla/masterización.
5. Experiencia instalable como PWA.
