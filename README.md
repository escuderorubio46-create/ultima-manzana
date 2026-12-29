# Última Manzana

Cooperativo de zombis por turnos para 1 a 6 jugadores, pensado para jugar hablando por llamada. Siempre juegan seis supervivientes, repartidos entre quienes haya.

Con la opción **Objetos y armas extra** (activada por defecto) se suman al mazo pala, lanza, martillo, revólver, clavadora, ballesta, pistola de bengalas (daño 3), botiquín, bebida energética, petardo, chaleco, jeringuilla, silbato, zapatillas, bote de humo, prismáticos, vendas, aceite, ganzúa, 2 cócteles incendiarios y 2 cartas de comida. Desmarcada, se juega con el mazo de 45 cartas.

Tras el turno de los zombis, el botón **Repetir turno** lo vuelve a enseñar paso a paso sobre el mapa. Los disparos, los golpes y las bajas se animan.

## Jugar

1. El anfitrión abre la web, escribe su nombre y pulsa **Crear sala**.
2. Los demás abren la misma web, escriben nombre y código y pulsan **Unirse**.
3. En la sala, cada jugador elige sus personajes (los seis se reparten por igual) y en la partida solo controla esos. Actúan de uno en uno, alternando entre jugadores, en el orden numerado de la izquierda (en solitario, en el orden que quieras).
4. El anfitrión elige dificultad y misión y empieza.

Si alguien se cae, vuelve a entrar con el mismo nombre. El anfitrión puede retomar la partida desde su navegador.

## Reglas en corto

- 3 acciones por superviviente (4 desde nivel amarillo). Salir de una zona cuesta 1 más por cada zombi.
- Cada dado que iguala la precisión del arma acierta. A distancia: primero gordo o coloso, luego caminante, luego corredor. Los fallos hieren a compañeros y el tirador reparte a quién.
- Los zombis van hacia quien ven y hace más ruido.
- El superviviente con más puntos fija cuántos zombis salen (amarillo 7, naranja 19, rojo 43).
- Tres heridas eliminan a un superviviente y se pierde la partida.

## Colosos
Solo hay uno en mesa. Se derriban con un arma de daño 3 (algunas de las cajas, o con la habilidad de +1 daño) o con un cóctel. Al aparecer se sortea cuál: **coloso** (sin efecto), **blindado** (un cóctel en su zona solo lo mata a él), **aullador** (primero en la prioridad de blancos) y **tóxico** (en su zona no se puede combatir).

## Equipo
- 45 cartas con las proporciones del original. Munición infinita: **balas** y **cartuchos de sobra** sirven para repetir la tirada.
- La recortada se descarga al disparar: 1 acción para recargar, gratis al final de la ronda.
- Las cajas de armas dan un arma especial (o un ¡Aaahh!).

## El mapa
- **Coches** (máximo 4 ocupantes). Subir (sin zombis en la zona), bajar y conducir cuestan 1 acción. Solo conduce quien subió primero. Se puede cambiar de asiento (1 acción). Conducir 1 zona no ataca; 2 zonas atropella en cada zona con zombis (3 dados, 4+, daño 2), sin dar media vuelta, y los fallos hieren a compañeros y acompañantes a pie (si hay varios, decidís a quién).
- **Coche de policía:** se puede registrar; se roban cartas hasta que sale un arma.
- **Deportivo:** lleva un arma especial.
- **Objetivos azul y verde:** activan la zona de aparición de su color. El verde abre la puerta verde.
- **Edificios:** de una a tres puertas a la calle; dentro cada casilla es una sala, con paredes y pasos entre ellas. Al abrirlo aparecen zombis en sus salas oscuras.

## Misiones

Salida, Apagón, Antena, Rescate, Nidos, Purga, Evacuación, Fumigación y Aguantar, sueltas o en campaña de tres capítulos, en mapas fáciles, medios o difíciles generados al azar.

## Publicar

Hace falta `vendor/peerjs.min.js` (biblioteca PeerJS). Después se sube la carpeta tal cual a GitHub Pages o Netlify.

## Desarrollo

- Pruebas: `node --test`
- Servidor local: `node serve.js` y abrir `http://localhost:8137/?local=1` en 4 pestañas.

## Contenido opcional

- Niños (Gael y Luna): 2 heridas; se escabullen una vez por turno.
- Misiones Limpieza (cerrar todas las entradas de zombis), Arsenal (4 cajas de armas y salir) y Leyenda (llegar al nivel rojo).
- En la sala: cartas de zombis suaves, duras o todas; zonas oscuras más difíciles (a distancia solo con 6, desactivado por defecto); Ultrarrojo; festival de colosos.
- En Rescate los vecinos se convierten en acompañantes: siguen a su líder, le dan su habilidad azul, hacen ruido, ocupan sitio en el coche y se pasan con un intercambio.
- 46 habilidades; al pasar el ratón por una se explica qué hace.
- Misiones Barricadas (tapiar las dos puertas rotas del refugio; cada una gasta una herramienta que lleve quien tapia, y se pueden intercambiar), Cortar la calle (aparcar dos coches en la zona marcada) y Alarma (hace ruido y no pueden alcanzarla).
- En la sala se eligen qué colosos pueden salir.
- En las decisiones de grupo (heridas, rezagados, fuego amigo) los demás pueden sugerir.
- Cada arma muestra dados, acierto, media y daño antes de atacar.
- Atajos: M mover, A atacar, B buscar, P puerta, espacio terminar, Esc cancelar.
- Quien llega con la partida empezada no juega hasta que el anfitrión le pasa un superviviente; con seis jugadores, mira.
- Enlace de invitación desde la sala (`?sala=CÓDIGO`).
- Consejos para la primera partida, con botón para quitarlos.
- «Deshacer movimiento» (tecla Z), solo justo después de mover y si el turno no ha pasado.
- Resumen del último turno zombi, y en el mapa quién juega y qué acaba de hacer.
- En «Ayuda y ajustes»: tamaño de letra y volumen.
- Marcador por jugador al terminar la partida.
