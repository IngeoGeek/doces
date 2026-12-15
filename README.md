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

En **Simulacro → Mis simulacros → Importar mis PDF** seleccione las copias originales. Los documentos se procesan en el navegador. La web pública contiene índices de lectura y comentarios de estudio propios. El texto de las preguntas, las opciones, las claves, las justificaciones y la caricatura se obtienen del PDF local.

| Cuadernillo | Situaciones | Preguntas | Tiempo |
|---|---:|---:|---:|
| 13 · Ciencias Naturales y Educación Ambiental | 41 | 140 | 5 horas |
| 8 · Ciencias Naturales y Educación Ambiental | 10 | 46 | 2 horas |
| 8 · Matemáticas | 10 | 46 | 2 horas |

Las 232 preguntas son adicionales al banco. Los PDF 8 y 13 se pueden importar juntos. Están probadas las versiones legibles de 27 y 126 páginas respectivamente. Se conservan en IndexedDB en este dispositivo hasta que se use «Quitar PDF» o se borren los datos del sitio. Copias impresas de nuevo, con contraseña, escaneadas o de otra edición pueden no reconocerse. En otros dispositivos se deben elegir de nuevo. Las marcas y los archivos de estos cuadernillos quedan fuera del JSON del banco.

En práctica cada respuesta se fija y se explica en el momento. En simulacro se puede cambiar antes de entregar y la prueba se califica al agotar el tiempo. Se guarda el último intento por documento. La calificación es aciertos sobre el total, sin penalización adicional. La edición 13 presenta resultados por componente y clasifica los distractores elegidos según las justificaciones. Las ediciones 8 presentan resultados por situación. Se pueden revisar solo fallos y omitidas o preguntas marcadas.

En la pregunta 6 de la edición 13 la explicación de C queda cortada en el archivo. Se señala con puntos suspensivos y se añade una orientación separada. Las fórmulas gráficas de las justificaciones 68 a 72 se muestran en formato de texto. En las pruebas 14 se conserva la hoja con clave y enlaces al PDF de cada área. Ábralas de una en una.

Se consultaron como referentes el material del curso, los simulacros 8, 13 y 14, los DBA, la Guía 49, el Manual de Funciones de 2022 y los estándares del MEN. Las referencias enlazadas están en Estudiar. Los cuadernillos y el contenido privado del curso no se redistribuyen.

Los dos pódcast se prepararon con Gemini y Gemini Notebook a partir de ejemplos originales. Las guías de lectura sintetizan el contenido. Guarde cada episodio desde Pódcast para oírlo sin conexión.

## Funcionamiento

Abra la aplicación con conexión la primera vez. En Chrome para Android use el menú de instalación. Las sesiones se pueden pausar. Los errores y los aciertos marcados como adivinados reaparecen en la práctica. La exportación JSON conserva el avance y las últimas 30 sesiones del banco. No hay cuentas ni sincronización entre dispositivos.

El sitio estático se sirve desde la raíz de main. Para desarrollo, ejecute `python -m http.server 8080` en la carpeta del proyecto y acceda a localhost en ese puerto. Ejecute `node validate.cjs` para comprobar el banco. Al editar los archivos de la aplicación actualice la versión de la caché en sw.js. Mantenga estables los identificadores de preguntas para preservar el avance.

