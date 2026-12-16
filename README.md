# Doces · Concurso docente de Colombia

[Estudiar en Doces](https://ingeogeek.github.io/doces/)

Aplicación web instalable para aspirantes a docentes de Ciencias Naturales y Educación Ambiental o Matemáticas. Elija el área arriba a la derecha. Las dos rutas comparten los resultados de pedagogía, lectura crítica, razonamiento cuantitativo y juicio situacional. Las dos especialidades registran su propio avance.

## Contenidos

| Componente | Situaciones | Preguntas | Nivel 3 | Simulacro de referencia |
|---|---:|---:|---:|---:|
| Conocimientos pedagógicos | 125 | 500 | 350 | 48 |
| Lectura crítica | 125 | 500 | 350 | 12 |
| Razonamiento cuantitativo | 125 | 500 | 350 | 12 |
| Ciencias Naturales y Educación Ambiental | 125 | 500 | 350 | 42 si se selecciona |
| Matemáticas | 125 | 500 | 350 | 42 si se selecciona |
| Prueba psicotécnica | 125 | 500 | 350 | 26 |

Cada ruta ofrece 2.500 preguntas. Las 3.000 del banco se construyen de forma determinista a partir de familias de casos, variantes de contexto y datos, con cuatro preguntas por situación. Se comparten estructuras y algunos distractores. Las claves y los enunciados requieren revisión docente antes de utilizarlos para calificar a terceros. El nivel 1 se centra en identificación, el 2 en aplicación y el 3 en análisis de restricciones, transferencia o cálculos encadenados. Son estimaciones editoriales sin calibración psicométrica.

El simulacro de referencia toma como modelo los cuadernillos 14 del Profe Curioso. Las 140 preguntas, la duración de cinco horas y las tres opciones son parámetros de práctica. Consulte [la CNSC](https://cnsc.gov.co/node/70320) para las condiciones del proceso.

## Material propio y de consulta

Los cinco simulacros se presentan como preguntas interactivas con tres opciones, explicación y calificación automática. Las ediciones 14 de Ciencias y Matemáticas tienen 140 preguntas cada una, igual que la edición 13 de Ciencias. Las pruebas 8 tienen 46 cada una. Las 512 posiciones incluyen las 98 preguntas comunes a las dos especialidades del 14.

La copia personal autónoma incluye los cinco simulacros y los audios. En una instalación web nueva, active el banco una vez con el JSON personal desde Simulacro. Las preguntas se guardan en el navegador y se conservan los intentos de las versiones anteriores. El JSON de contenido es distinto de la copia de progreso de Más. No se necesitan PDF. El repositorio público no incluye los materiales privados.

Las pruebas de 140 preguntas se califican por componente y analizan los tipos de distractores elegidos. Las de 46 preguntas se califican por situación. Las omitidas cuentan en el denominador. Se puede revisar una respuesta o solo los errores. En la pregunta 6 de la edición 13 el texto de origen termina de forma incompleta y se ofrece un comentario adicional.

Se consultaron como referentes el material del curso, los simulacros 8, 13 y 14, los DBA, la Guía 49, el Manual de Funciones de 2022 y los estándares del MEN. Las referencias enlazadas están en Estudiar. Los cuadernillos y el contenido privado del curso no se redistribuyen.

Los dos pódcast se prepararon con Gemini y Gemini Notebook a partir de ejemplos originales. Las guías de lectura sintetizan el contenido. Guarde cada episodio desde Pódcast para oírlo sin conexión.

## Funcionamiento

Abra la aplicación con conexión la primera vez. En Chrome para Android use el menú de instalación. Las sesiones se pueden pausar. Los errores y los aciertos marcados como adivinados reaparecen en la práctica. La exportación JSON conserva el avance y las últimas 30 sesiones del banco. No hay cuentas ni sincronización entre dispositivos.

El sitio estático se sirve desde la raíz de main. Para desarrollo, ejecute `python -m http.server 8080` en la carpeta del proyecto y acceda a localhost en ese puerto. Ejecute `node validate.cjs` para comprobar el banco. Al editar los archivos de la aplicación actualice la versión de la caché en sw.js. Mantenga estables los identificadores de preguntas para preservar el avance.

