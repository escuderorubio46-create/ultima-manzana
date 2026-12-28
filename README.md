# Última Manzana

Cooperativo de zombis por turnos para 4 a 6 jugadores, pensado para jugar hablando por llamada.

## Jugar

1. El anfitrión abre la web, escribe su nombre y pulsa **Crear sala**.
2. Los demás abren la misma web, escriben nombre y código y pulsan **Unirse**.
3. El anfitrión elige dificultad y misión y empieza.

Si alguien se cae, vuelve a entrar con el mismo nombre. El anfitrión puede retomar la partida desde su navegador.

## Reglas en corto

- 3 acciones por superviviente (4 desde nivel amarillo). Salir de una zona cuesta 1 más por cada zombi.
- Cada dado que iguala la precisión del arma acierta. A distancia: primero robusto o coloso, luego caminante, luego corredor. Los fallos hieren a compañeros.
- Los zombis van hacia quien ven y hace más ruido.
- El superviviente con más puntos fija cuántos zombis salen (amarillo 7, naranja 19, rojo 43).
- Tres heridas eliminan a un superviviente y se pierde la partida.

## El mapa
- **Coches** (máximo 4 ocupantes). Subir (sin zombis en la zona), bajar y conducir cuestan 1 acción. Solo conduce quien subió primero. Conducir 1 zona no ataca; 2 zonas atropella en cada zona con zombis (4 dados, 4+, daño 2) y los fallos hieren a compañeros a pie.
- **Coche de policía:** se puede registrar; se roban cartas hasta que sale un arma.
- **Deportivo:** lleva un arma especial.
- **Objetivos azul y verde:** activan la zona de aparición de su color. El verde abre la puerta verde.
- **Edificios:** una puerta a la calle; las salas se comunican entre sí. Al abrirlo aparecen zombis en sus salas oscuras.

## Misiones

Salida, Apagón y Aguantar, en mapas fáciles, medios o difíciles generados al azar.

## Publicar

Hace falta `vendor/peerjs.min.js` (biblioteca PeerJS). Después se sube la carpeta tal cual a GitHub Pages o Netlify.

## Desarrollo

- Pruebas: `node --test`
- Servidor local: `node serve.js` y abrir `http://localhost:8137/?local=1` en 4 pestañas.
