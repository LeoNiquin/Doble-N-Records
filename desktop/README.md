# Estudio de Grabaciones Doble N Records — Windows

## Integración VST3

- La aplicación Windows incluye un escáner VST3 x64 basado en el SDK oficial de Steinberg.
- En cada pista, la sección **Efectos** permite buscar plugins instalados, añadir varios insertos, cambiar su orden, quitarlos y aplicar la cadena al audio de esa pista.
- El procesamiento actual es **offline por render de pista**; todavía no es procesamiento VST3 en tiempo real ni aloja la ventana gráfica del plugin.
- Al insertar un Auto-Tune externo reconocido, se desactiva la afinación interna para evitar doble corrección.
- La versión web usa `vst-bridge.js` y necesita que el EXE actualizado esté abierto en la misma PC Windows. El navegador por sí solo no puede cargar módulos VST3.
- Los plugins comerciales permanecen instalados en el equipo del usuario; no se incluyen ni redistribuyen.

## Instalación y pruebas

La compilación de CI genera instalador NSIS y EXE portable x64. Aunque la compilación nativa pasa, la compatibilidad y el sonido de cada plugin (incluidos Antares y Waves) deben probarse en Windows con esos plugins instalados.

## Marca

LeoNiquin Producciones
