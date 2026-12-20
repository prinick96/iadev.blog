---
title: "Dale hambre a un array: un organismo artificial en JS"
description: "El Juego de la Vida pero ahora vamos a poner energía a un cuadrado y ver cuánto dura vivo."
published_at: 2026-12-17
author: prinick96
categories:
  - a-life
---

En [el post anterior](/posts/el-juego-de-la-vida/) no había edad, hambre, energía ni un pequeño cerebro dentro de cada cuadrado, con cuatro reglas conseguimos que un glider cruzara el tablero, pero si buscas en el código dónde guarda su posición o dónde decide ir a la derecha, no habíamos hecho nada de eso.

En este post vamos a darle hambre a un array, que dicho así suena más interesante que lo que vamos a hacer en realidad, restarle `1` a un número cada vez que se mueve, básicamente, le damos cuatro direcciones, ponemos comida y veneno en el tablero y vemos cuánto dura vivo.

Luego le daremos "inteligencia", pero antes de hacer que algo sobreviva mejor, quiero que podamos mirar un paso y decir por qué sobrevivió o por qué se murió.

## Esta vez sí hay alguien que cambia de posición

Antes cada casilla se quedaba donde estaba, lo que cambiaba era si estaba viva o muerta, aquí guardamos unas coordenadas, si el organismo está en `(4, 7)` y quiere ir a la derecha, intentamos ponerlo en `(5, 7)`, es simple, parece una diferencia pequeña, pero ahora sí hay una posición que podemos cambiar directamente en el código.

Vamos a separar tres cosas, que luego es fácil mezclar lo que decide el organismo con lo que le permitimos hacer:

- **El mundo:** dónde está la comida, dónde hay veneno y qué ocurre al moverse.
- **El organismo:** su posición, la energía que le queda y si sigue vivo.
- **La política:** la función que elige el movimiento (por ahora se elige la dirección de forma random)

## Un mundo pequeño y hostil

Empezamos con un tablero de 20 por 20, un organismo y una pieza de comida, si se la come, ponemos otra en una casilla libre, el veneno se queda quieto y si lo pisas se acaba la partida, salir del tablero también la termina, llegar al borde no te matará, lo que te matará es intentar salir.

Y ya está, por ahora no hay depredadores ni reproducción, lo de comida y veneno son nombres que les ponemos nosotros, en el código una cosa suma energía y la otra termina el ciclo.

Hay un detalle para cuando tengamos más de un organismo, **cada uno jugará en su propia copia del mundo**, si quiero comparar dos formas de moverse, prefiero ponerlas a prueba en el mismo mapa, no enterarme de que una duró menos porque la otra se comió la comida primero.

## El azar también tiene que poder repetirse

En el juego de la vida podíamos guardar el tablero inicial y listo, después de eso ya no hacía falta hacer más nada "aleatorio", aquí será un poco distinto.

Podríamos tirar de `Math.random()`, pero no le podemos pedir que vuelva a empezar desde la semilla `42` por ejemplo asi que vamos a usar un generador al que sí le podamos dar ese número y que nos devuelva la misma secuencia al volver a empezar.

Usaremos dos, uno para el mundo y otro para los movimientos, imagina que cambiamos la política y ahora pide un número aleatorio más para decidir, si ambos usan el mismo generador, el siguiente número que iba a servir para colocar la comida ya no es el que era, queríamos probar otra forma de moverse y de paso le hemos cambiado dónde aparece la comida.

El generador se llama Mulberry32 (googlealo), su estado avanza la misma cantidad en cada tirada, así que para saber dónde está en la tercera podemos sumar ese incremento tres veces de golpe, esta es la cuenta, sin la validación de la semilla ni de la tirada:

```javascript
function randomAt(seed, draw) {
  const state = (seed + Math.imul(draw, 0x6d2b79f5)) >>> 0;
  const mixed = Math.imul(state ^ (state >>> 15), 1 | state);
  const scrambled =
    mixed ^ (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed));
  return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
}
```

PD: `0x6d2b79f5` viene de Mulberry32, no es algo que hayamos elegido para el juego, lo conservamos del generador original para que las mismas semillas sigan produciendo las misams partidas, es el incremento del estado.

No hace falta memorizar esas operaciones con bits, quédate con que le damos una semilla y un número de tirada (empezamos en `1`), y nos devuelve un número entre cero, incluido, y uno, excluido, no tiene que acordarse de lo que le pedimos antes.

Pega esto en la consola de esta página, ahí tienes `LifeLab`:

```javascript
const first = LifeLab.randomAt(42, 1);
console.log(LifeLab.randomAt(42, 2));
console.log(LifeLab.randomAt(42, 1) === first); // true
```

Hemos pedido la segunda tirada en medio y la primera sigue dando exactamente lo mismo y esto para repetir una partida nos sirve mucho.

Y ojo, **misma semilla no significa misma partida si cambias las reglas o la política**, si mañana cambiamos cómo se coloca la comida, no hay motivo para esperar que la semilla `42` siga dando lo mismo.

## Qué guardamos en el mundo

Vamos a empezar por los números que podemos tocar:

```javascript
const DEFAULT_CONFIG = Object.freeze({
  width: 20,
  height: 20,
  poisonCount: 12,
  initialEnergy: 60,
  maxEnergy: 100,
  foodEnergy: 40,
  maxSteps: 400,
});
```

Empezamos con 60 de energía, cada paso gasta una unidad, comer devuelve 40 y no vamos a pasar de 100, también paramos a los 400 pasos, si el organismo llega hasta ahí se detiene todo porque simplemente hemos dejado de contar.

`createWorld()` pondrá al organismo en el centro y va a preparar el mapa con las 12 casillas de veneno, el mapa nos dice qué tirada toca para poner la primera comida, así que podemos devolver el mundo ya montado:

```javascript
const map = createMap(config, seed, agent);
const food = placeFood({ ...map, agent }, randomAt(seed, map.foodDraw));

return {
  ...map,
  seed,
  agent,
  food,
  ticks: 0,
  energy: config.initialEnergy,
  foodsEaten: 0,
  endReason: null,
};
```

`agent` y `food` son coordenadas, `ticks` cuenta los pasos y `endReason` nos dice cómo acabó la partida, si vale `null`, todavía podemos dar otro paso, lo del veneno está guardado dos veces, en una lista de coordenadas para dibujar las cruces y en `hazardMask`, un `Uint8Array` para mirar si una casilla tiene veneno sin recorrer la lista.

Por ejemplo, la casilla `(3, 2)` está en la tercera fila, tenemos dos filas de 20 antes de llegar y nos movemos tres posiciones a la derecha, `2 * 20 + 3 = 43`. Si `hazardMask[43]` vale `1`, hay veneno, si vale `0`, no.

Con esto ya podemos preguntar si es peligroso ir a una casilla:

```javascript
function getDanger({ config, hazardMask }, { x, y }) {
  const { width, height } = config;

  if (x < 0 || y < 0 || x >= width || y >= height) {
    return "borde";
  }

  return hazardMask[y * width + x] === 1 ? "veneno" : null;
}
```

Primero miramos si nos salimos, porque si estamos fuera ni siquiera hay una casilla que consultar, si no hay peligro, devolvemos `null`.

También comprobamos en `connected()` que las casillas libres sigan comunicadas al poner el veneno, no quiero que una partida empiece con la comida en un sitio al que sea imposible llegar, **eso no le da el camino al organismo**, solo nos asegura que hay uno, la comida va en una casilla libre que no sea la suya y la elegimos con el generador del mundo.

Prueba **Reiniciar** sin tocar la semilla, fíjate en la comida y en las cruces, luego cambia la semilla y repite, todavía no hay botones para moverse, primero quiero que veas qué estamos repitiendo.

<survival-world data-stage="map">Activa JavaScript para explorar cómo se construye el mapa.</survival-world>

## Cuatro acciones, ninguna especialmente sofisticada

No hace falta guardar nada más que cuánto cambia `x` y cuánto cambia `y`:

```javascript
const ACTIONS = Object.freeze([
  Object.freeze({ dx: 0, dy: -1, name: "arriba" }),
  Object.freeze({ dx: 1, dy: 0, name: "derecha" }),
  Object.freeze({ dx: 0, dy: 1, name: "abajo" }),
  Object.freeze({ dx: -1, dy: 0, name: "izquierda" }),
]);
```

Son los índices `0`, `1`, `2` y `3`, en ese orden, fíjate que bajar suma `1` a `y`, estamos usando las coordenadas de la pantalla como en el anterior.

Y cómo decide a dónde ir? Pues por ahora esto es todo lo que hay:

```javascript
const action = Math.floor(randomAt(policySeed, policyDraw) * ACTIONS.length);
```

Usamos una semilla distinta para la política y llevamos su propia cuenta de tiradas, multiplicamos por cuatro y redondeamos hacia abajo, así sale uno de los cuatro índices, no quitamos los movimientos peligrosos de la lista, si los quitamos nosotros y luego resulta que el organismo nunca pisa veneno, tampoco tiene mucho mérito que siga vivo.

## Un paso no es solo cambiar dos coordenadas

Hasta aquí hemos elegido una dirección, ahora viene la parte que dice qué pasa cuando intentamos movernos:

```javascript
function step(world, action) {
  if (world.endReason !== null) {
    return world;
  }

  const { dx, dy } = ACTIONS[action];
  const ticks = world.ticks + 1;
  const energy = world.energy - 1;
  const agent = { x: world.agent.x + dx, y: world.agent.y + dy };
  const danger = getDanger(world, agent);
  if (danger) {
    return { ...world, ticks, energy, endReason: danger };
  }

  const moved = { ...world, agent, ticks, energy };
  const ate = agent.x === world.food.x && agent.y === world.food.y;
  const next = ate ? eat(moved) : moved;
  if (next.energy <= 0) {
    return { ...next, endReason: "hambre" };
  }
  if (ticks >= world.config.maxSteps) {
    return { ...next, endReason: "limite" };
  }
  return next;
}
```

He dejado fuera la validación del índice de la acción, mira el orden, primero sumamos el paso y gastamos energía, luego miramos adónde va.

Si pisa veneno o intenta salir, guardamos el motivo sin cambiar su última posición segura.

Si llega a comida, `eat()` le devuelve energía y usa la siguiente tirada del mapa para recolocarla, solo después miramos si se quedó sin energía o llegó al límite.

Vamos a hacer la cuenta a mano como en el otro post, tenemos al organismo en `(4, 4)` con una unidad de energía, a la derecha hay comida en `(5, 4)`:

1. Gastamos una unidad, queda en cero.
2. El destino es seguro, avanzamos a `(5, 4)`.
3. Hay comida, sumamos 40 y aparece otra pieza.
4. Como la energía ahora es 40, sigue vivo.

Si revisamos el hambre en cuanto la energía llega a cero, lo matamos justo antes de comer, parece que solo hemos movido un `if`, pero acabamos de cambiar la regla y si venía con 90 de energía, hacemos `90 - 1 + 40`, pero le dejamos 100, no 129.

También guardamos el resultado aparte, si tienes `world` y haces `const next = step(world, 1)`, la posición y la energía de antes siguen en `world`, puedes volver a darle ese mismo mundo a `step()` y sale lo mismo, incluso si al comer tiene que aparecer otra pieza.

Ahora pulsa **Derecha** en el tablero de abajo, también empieza con una unidad y la comida al lado, mira cuánto le queda después del paso, después pulsa **Reiniciar** y prueba **Izquierda**, a ver qué motivo aparece esta vez.

<survival-world data-stage="step">Activa JavaScript para probar un movimiento a mano.</survival-world>

## Qué podrá ver el organismo

Hasta ahora le basta con un número al azar para moverse, pero si más adelante queremos que decida algo con un poco más de sentido, qué le podemos dar para decidir? Vamos a empezar por esto:

```javascript
function observe(world) {
  const { agent, food, config } = world;
  return [
    (food.x - agent.x) / (config.width - 1),
    (food.y - agent.y) / (config.height - 1),
    ...ACTIONS.map((a) =>
      Number(
        getDanger(world, { x: agent.x + a.dx, y: agent.y + a.dy }) !== null,
      ),
    ),
    world.energy / config.maxEnergy,
  ];
}
```

Salen siete números, dos para saber cuánto falta en `x` y en `y` hasta la comida, cuatro para saber si hay peligro en cada dirección y uno para la energía que queda.

Volvamos a `(4, 4)` con la comida en `(5, 4)`, la diferencia en horizontal es `1` y en vertical es `0`, dividimos por 19 porque en 20 casillas la mayor separación es de un extremo al otro, de `0` a `19`. Los primeros dos valores quedan en `0.0526` aproximadamente y `0`, los peligros ya son `0` o `1` y la energía la dividimos por su máximo.

**Esos datos se los damos nosotros**, el cuadrado no está mirando píxeles ni buscando un camino. Le decimos dónde está la comida respecto a él y si se puede pisar cada casilla vecina, ni siquiera le pasamos todo el mapa de veneno, por ahora el azar ignora los siete números, justo eso nos va a servir para comparar después.

Prueba a moverlo una casilla a la derecha y mira **Comida dx**, si no comes en ese paso, la diferencia horizontal baja en `1 / 19`, no porque haya entendido nada, simplemente hemos cambiado su `x` y vuelto a hacer la resta.

<survival-world data-stage="sensors">Activa JavaScript para ver qué percibe el organismo al moverse.</survival-world>

## Ejecutar una vida completa

Con esto podemos ejecutar la partida entera sin dibujar un solo píxel, la simulación es el mismo paso que ya vimos, repetido hasta que se acabe:

```javascript
function simulate(seed, config) {
  const initial = createEpisode(seed, config);
  const steps = Array.from({ length: initial.world.config.maxSteps });
  const { world } = steps.reduce((episode) => advanceEpisode(episode), initial);
  const { ticks, foodsEaten, energy, endReason } = world;
  return {
    ticks,
    foodsEaten,
    energy,
    endReason,
    survived: endReason === "limite",
  };
}
```

`createEpisode()` prepara el mundo y pone a cero la cuenta de tiradas de la política, luego `advanceEpisode()` toma una partida y devuelve la siguiente, si no le das una dirección la elige al azar, como **Un paso** en la última demo, si la partida ya terminó, devuelve la misma y no vuelve a tirar por eso podemos recorrer hasta 400 turnos sin mover nada después de que se muera.

Abre la consola de esta página y prueba:

```javascript
LifeLab.simulate(42);
```

Ejecuta la misma llamada otra vez y fíjate en los pasos y en el motivo del final, deberían salir iguales.

Ahora qué pasa si cambiamos solo la energía de partida? Hagámoslo con la semilla `1`:

```javascript
console.table(LifeLab.simulate(1, { initialEnergy: 20 }));
console.table(LifeLab.simulate(1, { initialEnergy: 80 }));
```

Con 20 se queda sin energía en el paso 20. Con 80 dura 56 y acaba saliéndose del tablero, darle más energía le ha dado más tiempo para equivocarse, no le ha enseñado a frenar y con una semilla que lo mande contra el veneno en el primer paso, te da igual que tenga 20 o tenga 80.

## Verlo en el browser

Canvas dibuja lo que ya hemos calculado, el organismo es un cuadrado con `fillRect()`, la comida un círculo y el veneno son las cruces, el motor no tiene que saber de qué color pintamos nada de esto.

Para que avance solo usamos `requestAnimationFrame()`, pero hacemos los pasos según el tiempo que ha pasado, no uno por cada vez que se repinta la pantalla por el tema de los hz del monitor.

<survival-world data-stage="full">Activa JavaScript para usar el simulador completo.</survival-world>

Ahora sí, pulsa **Un paso** y mira la posición, la energía y el contador, pulsa **Reiniciar** y haz lo mismo sin cambiar la semilla, debería tomar el mismo camino y con **Iniciar** puedes dejarlo correr, si va demasiado rápido dale a **Pausar** y baja la velocidad.

Si quieres ver la diferencia entre morir de hambre y pisar veneno sin ponerte a probar números, usa la semilla `2`: se queda sin energía en el paso 60 y luego pon `0`, reinicia y dale a **Un paso**, dura exactamente eso.

Y prueba la `5`, con esa sí llega a comer, ha aprendido algo? Reinicia y mira qué hace, sus decisiones no han cambiado, lo único que hemos encontrado es una partida donde el azar lo lleva hasta la comida.

Recuerda que puedes ver todo el código em [Github](https://github.com/prinick96/iadev.blog/tree/main/src/ui/assets/posts/le-dimos-hambre-a-un-array/).

La idea de esto es darle inteligencia de verdad (haremos un modelo neuronal pequeño que se entrene y ejecute en el browser), paso a paso, primero entendamos esto y luego vamos mezclando conceptos.

Hasta el siguiente post!
