# Tutorial del dashboard de Veritmo

[English version](TUTORIAL.md)

Guía para quien llega por primera vez y no sabe por dónde empezar. Está escrita para la interfaz web (el *dashboard*); el final explica cómo hacer lo mismo desde la terminal.

En las capturas, los **círculos naranjas numerados** señalan lo que explica el texto de debajo de cada una.

> **El dashboard arranca en inglés**: cambia a español con el interruptor *English / Español* del final del menú lateral (se recuerda en el navegador y la página se recarga en la misma ruta). Esta guía y sus capturas usan las etiquetas en español.

![El selector de idioma, al final del menú lateral](tutorial/es/42-selector-idioma.png)


> Las capturas son de unos proyectos de ejemplo (`live`, `acuarelas`, `cancion-demo`, `chicas-patines`) hechos para esta guía, con el dashboard en español. Tu pantalla tendrá tus propios proyectos y modelos. La versión en inglés de esta guía ([TUTORIAL.md](TUTORIAL.md)) tiene las mismas figuras con las etiquetas en inglés.

> Esta es la mitad de la guía que va pantalla a pantalla. Los conceptos (1 y 2), cuando algo falla (11), la terminal (12), el glosario (13), la pantalla de API y el ejemplo completo con su `scenes.yaml` se quedan con el servidor, en [su TUTORIAL.es.md](../../veritmo/docs/TUTORIAL.es.md), y los enlaces a ellos apuntan allí.

## Índice

- [3. Antes de empezar: arrancar y comprobar el entorno](#3-antes-de-empezar-arrancar-y-comprobar-el-entorno)
    - [Pantalla «Entorno»: lo primero que hay que mirar](#pantalla-entorno-lo-primero-que-hay-que-mirar)
    - [Pantalla «Configuración»: dónde está Ollama](#pantalla-configuración-dónde-está-ollama)
    - [Proveedores y claves de API](#proveedores-y-claves-de-api)
    - [Tareas: elegir dónde se ejecuta cada cosa](#tareas-elegir-dónde-se-ejecuta-cada-cosa)
    - [Costes: lo que suman los modelos](#costes-lo-que-suman-los-modelos)
- [4. Modelos: descargar lo que hace falta](#4-modelos-descargar-lo-que-hace-falta)
    - [Instalado y catálogo](#instalado-y-catálogo)
    - [Descargar por URL, Hugging Face](#descargar-por-url-hugging-face)
- [5. Crear un proyecto](#5-crear-un-proyecto)
    - [Tener el espacio bajo control](#tener-el-espacio-bajo-control)
- [6. El editor, por secciones](#6-el-editor-por-secciones)
    - [Salida](#salida)
    - [Revisar los clips desde el dashboard](#revisar-los-clips-desde-el-dashboard)
    - [Usar un clip que ya tienes](#usar-un-clip-que-ya-tienes)
    - [Estilo y calidad: elegir sin perderse](#estilo-y-calidad-elegir-sin-perderse)
    - [Soy un vago: elígelo todo por mí](#soy-un-vago-elígelo-todo-por-mí)
    - [Defaults: el modelo y los ajustes comunes](#defaults-el-modelo-y-los-ajustes-comunes)
    - [Animación (Wan o AnimateDiff)](#animación-wan-o-animatediff)
    - [Vídeo con audio: MiniMax H3](#vídeo-con-audio-minimax-h3)
    - [Escenas](#escenas)
- [7. Lanzar un run y seguirlo](#7-lanzar-un-run-y-seguirlo)
    - [El monitor de un run](#el-monitor-de-un-run)
    - [Desde el móvil: la pantalla Crear](#desde-el-móvil-la-pantalla-crear)
- [8. Historial y borrado](#8-historial-y-borrado)
- [9. Estadísticas](#9-estadísticas)
- [10. Receta rápida: tu primer vídeo en 10 pasos](#10-receta-rápida-tu-primer-vídeo-en-10-pasos)
- [Vídeos dibujados](#vídeos-dibujados)
- [Móvil y tema claro](#móvil-y-tema-claro)

- [Tus propias imágenes y música de fondo](#tus-propias-imágenes-y-música-de-fondo)
    - [Una escena con tu imagen (vídeo)](#una-escena-con-tu-imagen-vídeo)
    - [Partir de una imagen tuya para generar otra (img2img)](#partir-de-una-imagen-tuya-para-generar-otra-img2img)
    - [Describir una imagen o un vídeo: un prompt a partir de una referencia](#describir-una-imagen-o-un-vídeo-un-prompt-a-partir-de-una-referencia)
    - [Música de fondo bajo la voz](#música-de-fondo-bajo-la-voz)

---

## 3. Antes de empezar: arrancar y comprobar el entorno

Desde la carpeta del proyecto:

```bash
go build -o bin/veritmo ./cmd/veritmo   # una vez
bin/veritmo serve --addr 127.0.0.1:4666 --projects-dir projects
```

Si vas a usarlo desde otra máquina, arráncalo mejor con el script, que crea un token, lo muestra en pantalla y lo reutiliza en cada arranque (se pega en el menú lateral, en «Conexión»):

```bash
./serve.sh                  # el servidor, accesible por la red (0.0.0.0:4666)
./serve.sh --local          # solo 127.0.0.1; accede con un túnel SSH
./serve.sh --stop           # lo para (apagado limpio; interrumpe el run en curso)
MEM_MAX=40G ./serve.sh      # cambia el límite de RAM (por defecto 24G; MEM_MAX=0 lo quita)
```

Abre <http://127.0.0.1:4666> en el navegador. La primera vez, la lista de proyectos estará vacía:

![Proyectos vacío](tutorial/es/01-proyectos-vacio.png)

1. **Crear**: empieza uno desde cero (el recuadro del centro de la pantalla tiene el mismo botón, **Crear proyecto**). A su lado, **Música** empieza un proyecto de canciones y **Gráficos animados** uno de gráficos animados.
2. **Importar dataset**: convierte una lista que ya tengas (JSON o HTML) en un proyecto. Eliges el tipo: **escenas de vídeo**, **gráficos animados** (cada entrada es un gráfico descrito con palabras, con su duración y, si quieres, un rótulo encima) o **canciones**. En [docs/IMPORT.md](../../veritmo/docs/IMPORT.md#worked-examples) hay un fichero de muestra y un ejemplo paso a paso de cada uno (en inglés). Junto a él, **Importar proyecto completo** lee el `.zip` que exportó otra instalación y te dice qué modelos tienes y cuáles faltan.
3. **Menú lateral**: las pantallas: Crear, Proyectos, Runs, Estadísticas, Galería (con un botón **Refrescar** arriba a la derecha que vuelve a leer el proyecto; las imágenes de un proyecto de imágenes, el vídeo final y el clip de cada escena de uno de vídeo, y las canciones de uno de música, cada uno con su reproductor), Biblioteca (las canciones de los proyectos de música), Modelos, Entorno, API y Configuración. También tiene el **interruptor de idioma** (English / Español) y el de tema claro/oscuro.
4. **Estado vacío**: cuando no hay nada, la pantalla te dice qué hacer, no se queda en blanco.

### Pantalla «Entorno»: lo primero que hay que mirar

Aquí ves si tu máquina tiene todo lo necesario **antes** de lanzar nada:

![Entorno](tutorial/es/02-entorno.png)

1. **Binarios**: `piper`, `sd`, `ffmpeg`, `ffprobe` (los cuatro obligatorios) y `nvidia-smi` (opcional, solo para avisar de la VRAM). También `yt-dlp`, opcional, solo para añadir como origen el audio de un vídeo de YouTube (`bash scripts/get-ytdlp.sh`). También aparecen `ace-lm`, `ace-synth` y `ace-server`, el motor de música: son opcionales y solo hacen falta para los proyectos de música y para la música de fondo generada (se instalan con `bash scripts/build-acestep.sh`; `ace-server` solo si eliges el motor de servidor). Si alguno sale como «falta», debajo aparece el comando que lo arregla (por ejemplo `bash scripts/get-piper.sh`).
2. **GPUs**: tus tarjetas, con el índice (0, 1…) que usarás después para elegirlas y la memoria libre ahora mismo. Si el escritorio o Ollama usan una GPU, aquí verás menos memoria libre. Si Ollama tiene un modelo cargado en una GPU (lo retiene unos minutos tras usarlo) o queda poca VRAM libre (menos de 6 GB), la tarjeta lleva un aviso, el mismo que sale en el formulario de lanzar de Runs; el botón **Liberar VRAM de Ollama** descarga los modelos cargados para que el render tenga la memoria. Cada tarjeta tiene un botón **Liberar memoria**: descarga esos modelos, para esos contenedores y dice qué soltó (un contenedor que un run está usando no se para, y la fila dice por qué). El último panel, **RAM**, muestra la memoria disponible y en uso (`ram` en el informe). Debajo, **Disco** muestra el espacio libre del disco que guarda los proyectos y avisa cuando es poco (menos de 20 GB; se cambia con `VERITMO_MIN_FREE_GB`, o `0` para quitar el aviso). El mismo aviso sale bajo la tabla de proyectos y en el formulario de lanzar de Runs; nunca impide un run.
3. **Modelos**: lo que ya hay instalado en `models/`. Los de música (`models/music/`) y los de retoque (FLUX.1 Kontext, Qwen-Image-Edit e Ideogram 4.6, con sus codificadores de texto y VAE; Ideogram 4.6 pide leer y aceptar su licencia antes de descargarse) tienen cada uno su propio recuadro, para no confundirlos con los modelos de imagen.
4. **Actualizar**: vuelve a comprobar (útil tras instalar algo).

> Si algo obligatorio falta, instálalo con los scripts de `scripts/` (ver la [guía de instalación](../../veritmo/docs/INSTALL.md); también puedes ejecutar `bash scripts/install.sh`, que detecta lo que falta y te pregunta si instalarlo) y pulsa **Actualizar**.

### Pantalla «Configuración»: dónde está Ollama

El asistente de prompts, **Describir una referencia** y la revisión de clips usan un Ollama. **Configuración** (la última del menú lateral) muestra la dirección en uso y de dónde sale: la **guardada ahí**, la variable `OLLAMA_HOST` del servidor, o la de por defecto (`http://127.0.0.1:11434`, este equipo). Para usar un Ollama de otra máquina de tu red, escribe su dirección (por ejemplo `192.0.2.50:11434`), pulsa **Probar conexión** (te dice si responde, su versión y sus modelos, marcando los que **leen imágenes**) y **Guardar**: vale al momento, sin reiniciar. **Usar la del entorno** quita lo que guardaste. Una dirección con usuario, ruta u otro esquema se rechaza con el motivo.

![La pantalla Configuración: la dirección de Ollama, probada](tutorial/es/54-configuracion-ollama.png)

1. **En uso**: la dirección en que se alcanza a Ollama y de dónde sale (aquí la de por defecto, este equipo).
2. **La dirección**: escribe otra (una máquina de tu red, por ejemplo `192.0.2.50:11434`).
3. **El aviso**: aparece siempre que la dirección no es este equipo; lo que envían el asistente, Describir una referencia y la revisión de calidad sale de tu máquina.
4. **Probar conexión**: si responde, su versión y sus modelos, marcando los que **leen imágenes**. **Guardar** la deja en uso, sin reiniciar.

**Privacidad.** Cuando la dirección no es este equipo, la pantalla muestra un aviso: las imágenes, los vídeos y los textos que envían el asistente, Describir una referencia y la revisión de calidad **saldrán de tu máquina** hacia esa dirección. Usa solo un Ollama de tu confianza.

### Proveedores y claves de API

Bajo la tarjeta de Ollama, **Proveedores** lista el Ollama integrado (solo lectura) y los que añades: otro **Ollama**, o cualquier servidor **compatible con OpenAI** (OpenAI, OpenRouter, Together, Groq, vLLM, LM Studio…). **Añadir proveedor**: un nombre, el tipo, la dirección (en los compatibles con OpenAI con `https://`, terminando en `/v1` si lleva ruta, como `https://openrouter.ai/api/v1`), el modelo de texto y el de visión, y la clave de API. **Probar** lista los modelos que ofrece y te dice si la clave se rechaza.

![Proveedores: la lista, un resultado de prueba y el formulario de alta](tutorial/es/55-proveedores.png)

1. **Un proveedor**: su tipo, las marcas *otra máquina* y *clave guardada*, su dirección y los modelos de texto y de visión, con **Probar**, **Editar** y **Borrar**.
2. **El resultado de la prueba**: si respondió y los modelos que ofrece (o el motivo si no).
3. **La clave**: de solo escritura; no se vuelve a mostrar.

- **La clave es de solo escritura.** Se guarda en el servidor, en su propio fichero, y no se vuelve a mostrar: al editar un proveedor el campo sale vacío y una marca dice que hay una clave guardada; déjalo vacío para conservarla o usa **Quitar la clave**. Nunca se envía por `http` plano a otra máquina (usa `https`; `http` solo vale hacia este equipo) y nunca aparece en la API, en las exportaciones, en `scenes.yaml` ni en los logs.
- **Otra máquina.** Un proveedor que no es este equipo se marca como «otra máquina».
- Estos proveedores se registran y se prueban aquí; **Tareas**, más abajo, elige cuál ejecuta cada tarea.

### Tareas: elegir dónde se ejecuta cada cosa

Bajo Proveedores, **Tareas** tiene una fila por tarea (el asistente de prompts, describir una imagen, describir un vídeo, la revisión de clips) con un selector de proveedor. Todo empieza en el Ollama integrado. Si eliges un proveedor que **no es este equipo**, un diálogo dice qué envía esa tarea (textos, imágenes y vídeos, o fotogramas de tus clips) y a qué dirección, y la elección solo se guarda si aceptas; si luego cambias la dirección del proveedor hay que volver a aceptar. Aparece entonces una insignia **☁ externo · nombre** junto a los botones que lo usan (Mejorar con IA, Describir una referencia, la revisión de calidad…), y Describir una referencia muestra «hasta N llamadas a nombre» antes de empezar (un trabajo en un proveedor remoto hace como mucho 60 llamadas; se cambia en la tarjeta).

![Tareas: qué proveedor ejecuta cada una](tutorial/es/56-tareas.png)

1. **El proveedor** de una tarea; los que no tienen el modelo que la tarea necesita aparecen deshabilitados, con el motivo. Elegir uno que no es este equipo abre el diálogo de consentimiento.
2. **La insignia** «☁ externo · nombre», que también sale junto a los botones que usan esa tarea.
3. **El tope** de llamadas que un trabajo puede hacer a un proveedor remoto.

Si un modelo de la nube **se niega** a describir algo, el editor ofrece **Probar con** los demás proveedores, el Ollama local entre ellos: un clic, y solo entonces se envía algo. Nada cambia de proveedor por sí solo.

Si no tienes conexión con un modelo, los botones que lo necesitan **no se muestran** (Mejorar con IA, Sugerir movimiento, Escribir con IA en canciones, la IA del plan de videoclip, Describir una referencia). Si Ollama (o el proveedor que elegiste) **responde pero le falta el modelo adecuado**, donde irían los botones aparece un aviso breve que dice qué instalar (por ejemplo `ollama pull gemma4:26b` para un modelo que lea imágenes) con un enlace a **Configuración**. Cuando el modelo está y vuelves a la ventana, los botones reaparecen solos. El botón *Analizar* de la revisión de calidad se muestra siempre: mide color y nitidez sin modelo.

### Costes: lo que suman los modelos

La pestaña **Costes** de **Ajustes** (junto a Asistente) lee el informe al abrirla y enseña cada llamada que Veritmo hizo a un modelo de lenguaje (el Ollama de esta máquina o un proveedor con clave) en los últimos 30 días: cuántas, los tokens de entrada y de salida, el tiempo, los errores y, en las remotas, el dinero. Nunca lo que se le escribió al modelo, solo las cuentas. Se acota por **periodo** (hoy, 7 o 30 días, o dos días tuyos), **proyecto**, **proveedor** (esta máquina, las remotas o uno concreto), **modelo** y **tarea**. Debajo de las cifras la pestaña tiene tres partes que se pliegan, con su título como botón: las **Gráficas** (abiertas: coste y tokens por modelo, proveedor y proyecto, llamadas por día y tiempo por tarea), los **Datos de las gráficas** (las mismas cifras en tablas, plegados) y los **Precios** (plegados).

Un modelo remoto **sin precio** nunca sale como 0: dice **Sin precio**, aparece en su propia caja y *Poner su precio* te lleva a la tabla de **Precios** con su fila lista. Los precios son USD por millón de tokens, con la fecha de la tabla que viene con el programa; los que pongas tú mandan sobre ella y *Guardar precios* envía solo los tuyos. Guardar un precio no reescribe los costes ya registrados: **Recalcular el historial** sí, después de avisarte (el coste que informó el propio proveedor no se toca nunca). Si todas las llamadas fueron a esta máquina, el bloque lo dice y enseña solo tokens, llamadas y tiempo. Los tokens que el proveedor no informó se cuentan como caracteres ÷ 4 y salen marcados como **estimados**.

**Descargar CSV** guarda una fila por llamada con los filtros que hayas elegido; **Olvidar las llamadas anteriores a…** borra las antiguas para siempre, después de preguntar, y empieza sin día elegido para que no se olvide nada por accidente.

## 4. Modelos: descargar lo que hace falta

Todo se hace desde la pantalla **Modelos**, sin tocar la terminal.

![Modelos: guía y claves](tutorial/es/03-modelos-guia-claves.png)

1. **Guía**: un desplegable corto que explica para qué sirve cada tipo de archivo y por cuál empezar.
2. **Claves de descarga**: Hugging Face. Algunas descargas exigen una cuenta (la clave se pega aquí y se guarda en tu máquina). Verás un candado/aviso solo en los modelos que la necesitan.
3. **Pestañas**: separan Imagen, Retoque (los modelos que editan una imagen con una instrucción), LoRA, Vídeo, Música y Voz (la de música se explica [más abajo](#música-crear-canciones)).

### Instalado y catálogo

![Modelos instalados y catálogo](tutorial/es/04-modelos-instalados-catalogo.png)

1. **Instalado**: lo que ya tienes. Puedes borrarlo con la papelera.
2. **Catálogo recomendado**: modelos probados con este proyecto. Los que ya tienes aparecen como «instalado»; los demás tienen un botón **Instalar**, y el progreso se ve ahí mismo.
3. **Ajustes recomendados**: lo que ese modelo necesita para dar buena imagen (por ejemplo, Krea 2: **8 pasos, cfg 1, 1024x576**). Luego el editor puede aplicarlos con un botón.
4. **instalado**: no hay que volver a descargarlo.
5. **pieza de apoyo**: archivos como el codificador de texto o el VAE. Son parte de un conjunto, **no** se eligen como modelo por sí solos.

Las dos listas **se pliegan** y empiezan **plegadas**: pulsa el título de **Instalado** o de **Catálogo recomendado** (el número entre paréntesis dice cuántas entradas tiene) para abrirla o cerrarla. Funciona igual en todas las pestañas (Imagen, LoRA, Vídeo, Música y Voz), el navegador recuerda cómo dejaste cada una y una lista cerrada no pierde nada: solo se oculta.

![Listas plegadas](tutorial/es/34-modelos-plegables.png)

1. **Instalado (3)**: abierta, con sus archivos.
2. **Catálogo recomendado (2)**: plegada; púlsala para abrirla.

### Descargar por URL, Hugging Face

Para algo que no está en el catálogo:


1. Elige el origen: **URL directa**, **Hugging Face**.
2. Pega la dirección de la página del modelo.
3. **Buscar** consulta los archivos disponibles (no necesita clave).
4. Si hay varias versiones, elige una.
5. **Descargar**.

Los modelos se guardan en `models/`, y aparecen solos en el editor.

### Qué lleva un archivo

En **Ajustes > Sistema**, *Qué lleva un archivo* decide qué dicen de sí mismos las imágenes y los vídeos que hagas a partir de entonces: **Todo** (por omisión), **Prompts y entrada de dataset**, **Solo los prompts** o **Nada**. El `metadata:` del `scenes.yaml` de un proyecto manda sobre este ajuste. Para uno ya hecho, **Descargar sin metadatos** guarda una copia sin su receta (en un vídeo largo tarda unos segundos en empezar) y el botón de compartir ofrece **Compartir sin su receta** o **Compartir con su receta**.

## 5. Crear un proyecto

En **Proyectos**, **Crear proyecto**, ponle un identificador (sin espacios) y listo. Si quieres, elige ya un **estilo** y una **calidad** (ver [Estilo y calidad](#estilo-y-calidad-elegir-sin-perderse)); si no, el proyecto nace con los valores de siempre.

![Nuevo proyecto con estilo y calidad](tutorial/es/28-proyecto-nuevo-estilo-calidad.png)

Luego verás la lista:

![Lista de proyectos](tutorial/es/06-proyectos-lista.png)

1. **Crear** (el botón destacado es siempre la acción principal de la pantalla). Junto a él, **Música** crea uno para canciones.
2. La fila del proyecto: identificador, nombre, número de escenas (o de pistas, si es de música) y tamaño. El selector **Modos que se ven** sobre la tabla dice qué tipos de proyecto se listan (solo vídeo la primera vez, así que no hay columna de modo; ver [Buscar y elegir los modos](#8-historial-y-borrado)).
3. Acciones de la fila: **editar** (el editor de escenas, o el estudio de música si el proyecto es de música), **revisar los clips**, **almacenamiento**, **duplicar**, **exportar** y **borrar**.

### Tener el espacio bajo control

La lista tiene una columna **Tamaño** (puedes ordenar por ella) y, bajo la tabla, el **espacio libre** del disco. El botón de **almacenamiento** de una fila abre el desglose de ese proyecto, parte por parte, con lo que es cada una y lo que cuesta limpiarla:

- **Caché de escenas** (`cache/`): suele ser la parte más grande (el 70 % de un proyecto de vídeo). Es lo que evita repetir minutos de GPU; si la vacías, el próximo run rehace todas las escenas.
- **Restos de escenas que ya no existen**: ficheros de escenas que quitaste o renombraste. Tras cada run se borran solos; el botón sirve para proyectos anteriores.
- **Clips de cada escena** y **Animaciones completas** (`out/clips/`): lo que enseña la Galería y lo que otros proyectos pueden copiar.
- **Revisiones** (los fotogramas que enseñan) y **Copias de scenes.yaml** (`scenes.yaml.bak` y similares).
- **Vídeo final y exportaciones** y **Orígenes** son tus resultados y tus entradas: se muestran, pero no se limpian desde aquí.

Cada botón pide confirmación diciendo lo que cuesta, y un proyecto con un run en marcha no se puede limpiar.

![Almacenamiento de un proyecto](tutorial/es/43-almacenamiento.png)

1. El **total** del proyecto y el **espacio libre** del disco.
2. Cada parte dice **qué es y lo que cuesta limpiarla**; la más grande primero.
3. **Limpiar** quita solo esa parte, tras preguntar.
4. **Vídeo final y exportaciones** y **Orígenes** se muestran, pero su botón está desactivado: son tuyos.

### Etiquetas: quién hizo cada elemento

![La lista de proyectos filtrada por una etiqueta de cliente](tutorial/es/63-etiquetas-cliente.png)

Cada elemento lleva una **etiqueta de cliente** que dice quién lo hizo: `dashboard-full` lo que haces aquí, el nombre de otro programa que usa el mismo servidor, `embedded` para un proyecto normal y `unknown` para lo que no pidió ninguna. Las etiquetas son una categoría que se ve y por la que se filtra.

1. Un **chip** por cada etiqueta sobre la tabla, con su **color** y cuántos elementos la llevan, el de uso más reciente primero. Elige uno para dejar en la lista solo lo suyo (puedes elegir varios a la vez, y se combinan con los modos y la búsqueda); **Quitar** los quita todos. La elección se recuerda.
2. La **paleta** de un chip cambia su color (un formulario que acepta `#rrggbb`) o restaura el de por defecto, que el servidor calcula a partir del nombre. El color es el del servidor: todos los paneles que lo usan enseñan el mismo.
3. La **insignia** junto al nombre de un proyecto tiene el color de su etiqueta. Sus **detalles** (el botón de los deslizadores) cambian la etiqueta: las conocidas se ofrecen al escribir, se acepta cualquier otro nombre válido (de una a 32 letras minúsculas, cifras o guiones) y una vacía la quita. Una negativa (un elemento en marcha no puede cambiar de etiqueta) se escribe con las palabras del servidor y no cambia nada.
4. **Animación** es una opción más del selector **Modos que se ven** (el mismo que en Runs): apagada, las animaciones del modo música no salen en la lista; encendida, cada una es una fila con la marca *Animación*. Conserva detalles, historial, almacenamiento, copia y exportación; su etiqueta va por la ruta propia de la animación.

## 6. El editor, por secciones

El editor tiene varias tarjetas apiladas, plegadas al abrirlo: Salida, Estilo y calidad, Defaults, Animación, Música de fondo, Escenas con partes del catálogo (ver [Escenas dibujadas por una parte del catálogo](../apps/dashboard-full/README.md#scenes-drawn-by-a-part-of-the-catalog)) y la lista de Escenas. Todo lo que cambias se guarda en el `scenes.yaml` del proyecto.

### Salida

Elige el **modo**: `video` (todo el pipeline), `images` (solo imágenes, sin narración) o `music` (canciones; ver [Música](#música-crear-canciones)) y el archivo de salida (`out/live.mp4` en el ejemplo).

**Contenido.** Debajo del modo dices si el proyecto es para adultos: **Sin revisar** (por omisión), **Revisado: apto para todos** o **Para mayores de 18**. El servidor arranca *censurado*: los proyectos marcados para mayores de 18 no aparecen en ningún sitio (lista, galería, runs, estadísticas) y no se pueden abrir. Si lo arrancas con `--strict`, también oculta los que no están marcados como revisados. La pantalla Entorno dice en qué modo está el servidor.

### Revisar los clips desde el dashboard

Cuando el vídeo está hecho, abre **Proyectos → Revisar los clips** (o *Revisar los clips* en el run terminado). *Analizar* mide el color y la nitidez de cada clip y, si eliges un modelo de visión de Ollama, busca caras y cuerpos deformados. Cada **hallazgo** muestra el fotograma señalado, lo que se ha visto y **cómo se arreglará**: recortar el clip, rehacerlo con otra semilla, cambiar el prompt de movimiento (el asistente puede proponer uno más tranquilo) o el de la imagen. Puedes cambiar el arreglo, ignorar un hallazgo y lanzar uno, los marcados o todos como tareas por la cola de runs; cada hallazgo sigue a su run. Si has visto algo que el análisis no vio, escríbelo en *Añadir lo que has visto* con la escena y el segundo. Las revisiones antiguas se borran como los runs. Lo mismo está en el terminal con `veritmo check`.



1. **Modelo de visión**: los modelos de Ollama que saben leer imágenes (se recuerda el último que usaste); sin uno solo se miden el color y la nitidez.
2. **Analizar**: revisa cada clip animado del proyecto, con su progreso.
3. **El fotograma** señalado, como prueba. (En esta imagen se difuminó a propósito el clip de `s09_side_tracking` para que el análisis encuentre algo.)
4. **Cómo se arreglará**: el tipo de arreglo y su valor; puedes cambiar los dos (recortar el clip, otra semilla, otro prompt de movimiento, otro prompt de imagen) o ignorar el hallazgo.
5. **Arreglar todos los pendientes** (o solo los marcados, o uno con su propio botón *Arreglar*): cada arreglo se aplica a `scenes.yaml` y la escena se rehace por la cola de runs; el hallazgo sigue a su run.
6. **Añadir lo que has visto**: un hallazgo tuyo, con la escena, el segundo y lo que viste (el segundo hallazgo de la imagen, `s12_wave`, es uno de esos).
7. **Revisiones anteriores**, que se borran de una en una o todas a la vez, como los runs.

### Usar un clip que ya tienes

Si un plano sale mal con el modelo del proyecto, hazlo en otro sitio (otro proyecto con un modelo mejor, otra herramienta) y tráelo: en la escena elige **Mi clip**, junto a *Generar con IA* y *Mi imagen*, y escoge un vídeo, sube uno o toma **un clip que otro proyecto conservó** (cada run conserva el clip de cada escena y, en las generadas, su animación completa, así que puedes reutilizar el bueno y recortarlo de nuevo). La escena dura lo que diga su narración o `silence_seconds`: un vídeo más largo se corta, uno más corto se ralentiza un poco y se repite. El clip tiene los campos **Desde** y **Hasta** (una escena animada también los tiene, para usar solo la parte buena de la animación) y un campo **Velocidad**: 0,5 la reproduce a la mitad, 2 al doble, vacío la deja automática (en segundos) con botones que toman el instante en que has pausado la vista previa, para usar solo la parte buena. Un clip tomado de otro proyecto se **copia**, así que borrar ese proyecto no rompe este. No queda nada suelto: tras un run se quitan los clips de escenas que ya no existen, el vídeo que ninguna escena usa se borra al guardar, y borrar un proyecto o los ficheros de un run borra los clips conservados. En el fichero es `clip: stand-up.mp4` (ver `SCENES_YAML.md`).



1. **Mi clip**, junto a *Generar con IA* y *Mi imagen*.
2. **El vídeo**: uno de los `sources/` del proyecto, uno que **conservó otro proyecto** (el grupo *Clips de otros proyectos*, que se copia al elegirlo) o *Subir vídeo*.
3. **La vista previa** del clip elegido (aquí, la animación completa hecha con el A14B para el plano de levantarse).
4. **Desde** y 5. **Hasta**, en segundos, con el botón dentro de cada campo que toma el instante en que has pausado la vista previa; aquí la parte va de 0 a 1,5 s.
6. **Velocidad**: vacío es automática, 0,5 la reproduce a la mitad y 2 al doble.

### Estilo y calidad: elegir sin perderse

Con tantos modelos y ajustes, esta tarjeta rellena el formulario de una vez a partir de lo que **ya tienes instalado**:

![Estilo y calidad](tutorial/es/29-editor-estilo-calidad.png)

1. **Estilo** (Fotorrealismo, Ilustración y anime, General, **Retoque**): elige el mejor modelo instalado para ese estilo y sus ajustes recomendados. Un estilo sin ningún modelo instalado aparece desactivado. El actual aparece resaltado y una línea bajo los botones dice qué es. **Retoque (editar imágenes)** cambia el proyecto al modelo de edición (FLUX.1 Kontext, Qwen-Image-Edit o Ideogram 4.6, que se instalan desde Modelos; con varios instalados eliges **Rostros y ropa** (Ideogram 4.6, unos 17 s, el que mejor conserva la cara, el pelo y la ropa; su licencia no permite uso comercial y la aceptas al instalarlo, y es el que sale primero cuando está listo), **Rápida**, unos 40 s y con licencia no comercial, o **Precisa**, unos 2 min y de uso comercial libre): cada escena necesita entonces su imagen de partida y su prompt es la instrucción («ponle una gorra roja»). También es una opción en la lista de estilos de **Crear proyecto**, y elegir otro estilo devuelve al proyecto su modelo de imágenes.
2. **Calidad** (Baja, Media, Alta): escribe resolución y pasos (la resolución **nunca pide más de lo que aguanta tu tarjeta** con ese modelo: Alta con un modelo grande en una de 16 GB pide 1216x640, no 1280x704, que se quedó sin memoria en un run real) (Media es el preset del modelo; Baja usa menos resolución y la mitad de pasos; Alta, más resolución y 1,5 veces los pasos). En modo imágenes pone además las **variantes** (1, 2 o 4 semillas distintas por escena) y, si lo defines, un **LoRA**. En modo vídeo elige también el **Wan** instalado: Baja el 5B Q4, Media el 5B Q8 y Alta el A14B (mucho más lento).
3. **Ajustar niveles**: cambia los valores de cada nivel (resolución, pasos, variantes, LoRA, ajustes de Wan). Se guardan en tu navegador; **Restaurar** vuelve a los calculados.
4. Tras aplicar un nivel, una nota dice lo que escribió y ofrece **Deshacer**. Nada se aplica al abrir un proyecto, y el estilo y el nivel no se guardan en el proyecto: solo los valores que escriben, que sigues pudiendo cambiar a mano.

Los factores son una guía, no una medida: Alta puede no caber en tu VRAM y Baja puede dejar corto a un modelo de pocos pasos.

**Calidad por escena.** Lo de arriba fija la calidad común del proyecto.

![Calidad de esta escena](tutorial/es/30-editor-calidad-escena.png)

 Cada escena tiene además su sección plegable **«Calidad de esta escena»** (en el formulario de la escena): ahí le das **Baja, Media o Alta solo a esa escena**, o editas a mano su resolución, pasos y cfg_scale (y, si la escena anima, la resolución, los fotogramas y los pasos de Wan). **«Como el proyecto»** le quita los ajustes propios y **«Deshacer»** devuelve lo que tenía. Así puedes dibujar una escena clave a más resolución y con más pasos (y animarla con más fotogramas) y el resto rápido y barato. Notas: el **modelo** (y el modelo Wan) sigue siendo el del proyecto; el **vídeo final mantiene la resolución del proyecto** (una escena dibujada a otro tamaño se recorta hasta ella, sin estirarla); y cada escena tiene su propia caché, así que cambiar los ajustes de una solo la regenera a ella.

### Soy un vago: elígelo todo por mí

Si no quieres elegir nada, arriba de la tarjeta **Estilo y calidad** está **Soy un vago**. Solo dices **cuánto estás dispuesto a esperar** (de 15 minutos a «toda la noche», o «lo que haga falta», que es la mejor calidad que hay) y él elige lo demás:

![Soy un vago](tutorial/es/49-modo-facil.png)

- Mira **lo que tienes instalado** (modelos de imagen, Wan, AnimateDiff, MiniMax H3, LTX 2.3) y **tu equipo**: la memoria de la tarjeta gráfica y la RAM. Lo que no cabe se deja fuera y te dice por qué («MiniMax H3 está instalado pero no cabe en este equipo»).
- Elige la **mejor animación que cabe en el tiempo** que le diste, de mejor a peor: MiniMax H3, Wan A14B, LTX 2.3, MiniMax H3 en borrador (con el LoRA turbo), Wan 5B Q8, Wan 5B Q4 y AnimateDiff; y el mejor modelo de imagen para el estilo que ya tiene el proyecto. Si la mejor animación no cabe, primero abarata las imágenes antes de bajar a una animación peor.
- **Anima las escenas**: la casilla **Animar las escenas** (marcada por defecto, aparece cuando algo instalado puede animar en tu equipo) activa la animación en todas las escenas que no traen su propio clip, para que el vídeo se mueva; desmárcala para dejar las escenas como están. Una escena que añadas después a un proyecto que ya tiene animación configurada también nace animada.
- **Limita la resolución de las imágenes a lo que aguanta tu tarjeta**: un modelo que usa casi toda la memoria (por ejemplo, uno Krea 2 en 16 GB) no recibe el nivel más alto, porque a 1280x704 se quedó sin memoria en un run real; te avisa con «la resolución se limita a 1216x640» cuando lo hace.
- Te enseña **lo que escribiría** (modelo de imagen, resolución, pasos, animación) y **cuánto tardaría**. No cambia nada hasta que pulsas **Aplicar esto**, y **Deshacer** deja el proyecto exactamente como estaba.
- Si ni lo más rápido cabe en la espera, te lo dice y te propone eso más rápido. Si hay un modelo mejor que no tienes instalado pero cabría en tu equipo, te sugiere instalarlo desde Modelos.
- **Aplicar y generar** lo hace todo de un clic: aplica el plan, guarda el proyecto, lanza el run y te lleva a verlo. El estudio de música tiene lo mismo (**Aplicar y crear las canciones**). Y al crear un proyecto, marca **Soy un vago** en la ventana de proyecto nuevo: el proyecto nace con el mejor modelo de imagen, su nivel más alto y la mejor animación que tu equipo aguanta, sin escenas todavía.

Los tiempos son **una estimación**: cada modelo lleva cuánto tardó en la máquina donde se midió (una RTX 5060 Ti de 16 GB). Hasta que hayas generado unas cuantas imágenes, los escala a tu tarjeta con una tabla por familias (si tu tarjeta no está en la tabla, te avisa de que la cifra es a ojo). **Tras tus primeros runs aprende de ellos**: compara cada imagen y cada animación que hace tu equipo con lo que esperaba y usa la mediana de las últimas, y el panel dice «ajustado a tu equipo con N renders tuyos». Sirve para decidir, no es una promesa.

### Defaults: el modelo y los ajustes comunes

Lo que pones aquí vale para **todas** las escenas (cada una puede sobrescribirlo).

![Defaults](tutorial/es/07-editor-ajustes.png)

1. **Checkpoint único / Conjunto de modelos**: elige cómo vas a configurar el modelo (ver [conceptos](../../veritmo/docs/TUTORIAL.es.md#2-conceptos-mínimos)).
2. **Modelo de difusión** (y, en conjunto, también codificador de texto y VAE). Las listas se llenan con lo que tienes instalado.
3. **Usar ajustes recomendados**: aparece cuando el modelo elegido tiene preset. Escribe de una vez pasos, resolución y cfg_scale. **Nunca se aplica solo**: tú decides.
4. **Resolución, Steps, Sampler, FPS…**: los valores que acaba de rellenar el botón. `Steps` son los pasos de dibujado: más pasos = más tiempo; los modelos «Turbo» están hechos para pocos (8).

Además tienes **Voz (piper)** para la narración y los prompts globales: **sujeto** (se antepone a todas las escenas, útil para que el personaje sea el mismo) y **negativo** (lo que no quieres ver).

### Animación (Wan o AnimateDiff)

Si no marcas nada, cada escena se queda como una imagen con un zoom o un paneo suave (lo decide el campo «movimiento de cámara»). Si quieres que la imagen **se mueva de verdad**, activa la animación (con Wan, o con AnimateDiff si prefieres algo más ligero y sutil):

![Animación con Wan](tutorial/es/08-editor-animacion.png)

1. **Configurar la animación**: activa la sección. Necesita archivos de la pestaña Vídeo de Modelos.
2. **Motor de animación**: Wan (mueve más) o AnimateDiff (más ligero y de movimiento sutil: olas, viento, un retrato que respira). Al elegir AnimateDiff se rellenan solos el módulo de movimiento y el modelo SD 1.5 instalados, con los ajustes recomendados y un «Deshacer». Hay dos más, **MiniMax H3** (vídeo con audio, se explica más abajo) y **LTX 2.3** (vídeo con audio, más rápido, con un paquete de cinco ficheros de Modelos > Vídeo: al elegirlo se rellenan sus ficheros y ajustes, la imagen es el primer fotograma del clip y cabe en una tarjeta de 12 GB).
3. **Modelo Wan**: el modelo de vídeo (el de 5B es el rápido).
4. **Modelo Wan de ruido alto (opcional)**: solo para la versión A14B, de más calidad pero mucho más lenta y con más RAM. Déjalo en «ninguno» si empiezas.

Con AnimateDiff, en lugar de los modelos de Wan ves el **modelo de imagen SD 1.5** (no vale uno SDXL), el **módulo de movimiento** y el campo **strength** (cuánto se aleja de la imagen: más alto, más movimiento). Conviene una resolución con la proporción de tu vídeo, por ejemplo 640x352 para 1280x704.

Los campos vacíos usan sus valores por defecto, y se ven en pequeño debajo («por defecto 832x480», 33 fotogramas, 16 fps…).

> **Vídeo con audio:** MiniMax H3 es un tercer motor, explicado en [su propia sección](#vídeo-con-audio-minimax-h3) justo después de esta.

> Tiempos medidos aquí (GPU 5060 Ti): Wan 5B ≈ 85 s por escena; A14B ≈ 680 s por escena y ~21 GiB de RAM; AnimateDiff ≈ 60-80 s por clip de 2 s; MiniMax H3 ≈ 260-290 s por plano (≈ 100 s con el LoRA turbo); LTX 2.3 ≈ 145 s por plano de 2 s a 768x416 (116 s en una RTX 4070 de 12 GB).

> **Si el movimiento no sale bien**: cada escena es **una imagen animada durante 2 a 4 segundos**, guardada hacia delante y luego marcha atrás para que haga bucle; no es un clip continuo. Pide **una sola acción por escena**, haz que la escena dure **lo que la parte hacia delante** (fotogramas ÷ fps: 33 fotogramas a 16 fps = 2,06 s) para que no llegue a la mitad invertida, y corta entre escenas en lugar de esperar que una fluya hacia la siguiente. Hay un ejemplo completo, con su `scenes.yaml`, [al final de este tutorial](../../veritmo/docs/TUTORIAL.es.md#un-ejemplo-completo-dos-amigas-en-un-banco-que-se-van-patinando).

### Vídeo con audio: MiniMax H3

MiniMax H3 es un tercer motor de animación que genera **vídeo y audio estéreo a la vez** a partir de la imagen de la escena (la imagen se usa como referencia, así que se mantienen el sujeto y el estilo). Es más pesado que Wan: úsalo cuando quieras un plano corto de mucha calidad con su propio sonido.

1. **Instálalo**: en **Modelos > Vídeo > Catálogo recomendado**, «MiniMax H3 Ref2VA». Es un paquete de cinco archivos (unos 37 GB): el modelo de vídeo, el codificador de texto, los dos VAE y un LoRA turbo. La ficha muestra los ajustes recomendados.

   ![El paquete de MiniMax H3 en el catálogo](tutorial/es/46-modelos-minimax-h3.png)

2. **Elígelo en el editor**: **Animación > Motor de animación > MiniMax H3**. De una vez rellena los cuatro archivos del paquete y los ajustes recomendados (864x480, 20 pasos, cfg 1), y el botón «Deshacer» devuelve lo que tenías. Si luego vuelves a Wan, elige sus archivos otra vez (Deshacer, justo después de cambiar, te los devuelve).

   ![MiniMax H3 en el editor de escenas](tutorial/es/44-editor-minimax-h3.png)

3. **Cuidado con la rejilla**: los lados de la resolución deben ser múltiplos de 32, los fotogramas de la forma 17k+5 (22, 39, **56**…) y los fps son siempre 24. Lo predeterminado, 864x480 y 56 fotogramas, da 2,3 s de vídeo con audio. Por defecto el audio que genera sd no se usa en el vídeo final: se usa el propio del proyecto (narración, música). Para conservar el sonido del modelo como ambiente suave, marca **Animación > Usar el sonido del modelo como ambiente**: suena una vez, a poco volumen, bajo la narración y la música, y nunca al revés.

**Primer fotograma o referencia.** En el catálogo hay dos paquetes de H3. **MiniMax H3 Primer fotograma (FL2VA)** usa la imagen de la escena como **primer fotograma** del clip: el plano arranca exactamente de tu imagen y los sujetos se quedan donde ella los pone. **MiniMax H3 Ref2VA** la toma solo como *referencia* del sujeto, así que la composición puede derivar (en nuestra prueba una de las dos chicas se salió de cuadro). Comparten el codificador y los VAE (no se descargan dos veces); solo cambian el modelo de vídeo y el LoRA turbo. El selector de motor del editor y **Soy un vago** eligen el de primer fotograma cuando está instalado, y *Animación > Cómo usa la imagen* cambia entre los dos (también cambia el modelo de vídeo y el LoRA). Medido con la misma imagen y semilla (dos chicas riendo patinando, 864x480, 56 fotogramas): **290 s a 20 pasos** con las caras limpias hasta el final, y **168 s con el LoRA de 8 pasos** con una calidad muy parecida, donde el de 4 pasos de referencia (96 s) deformaba las caras. Los planos de cintura para arriba (caras grandes) también se leen mejor que los generales, donde las caras son de unos pocos píxeles.

**En una tarjeta de 12 GB.** El paquete de primer fotograma también cabe en una RTX 4070 (12 GB) **a 768x416**: medido con el LoRA de 8 pasos, **108 s por plano** y un pico de 11,2 GB de VRAM, con la misma calidad que a 864x480 (las dos chicas dentro de cuadro, caras limpias). **Soy un vago** lo hace solo en una tarjeta así (escribe 768x416 y te lo dice); a mano, pon `resolution: 768x416` en la animación. Con una imagen mayor no cabe (864x480 pide 13,5 GB).

Lo que necesita y lo que cuesta (medido aquí, RTX 5060 Ti de 16 GB, 30 GB de RAM):

- **RAM**: funciona con 30 GB. Los archivos se leen directamente del disco (`--mmap`, el motor lo activa solo) en vez de copiarse a memoria, así que los 35 GB de los modelos no tienen que caber; la RAM disponible nunca bajó de 28 GB. Se recomienda un SSD.
- **GPU**: unos 13,5 GB de VRAM a 864x480 y 56 fotogramas, así que hace falta una tarjeta de 16 GB. En una de 12 GB no cabe.
- **Tiempo**: unos **260-290 s por plano** con 20 pasos, frente a unos 85 s de Wan 5B.

![Un plano del gato sobre una ola, 864x480, 56 fotogramas, 20 pasos](tutorial/es/45-minimax-gato.png)

**El LoRA turbo es para borradores.** En el editor es el selector opcional «LoRA turbo» (viene en «ninguno»). Con él los pasos por defecto bajan a 4 y un plano tarda **unos 100 s** en vez de 260-290 s, pero con personas las caras se deforman y el fondo se emborrona en el último medio segundo, claramente más que con 20 pasos y sin LoRA (medido en tres planos de dos chicas). Úsalo para probar prompts y déjalo fuera del render final. En el YAML es `defaults.animate.lora` (ver [SCENES_YAML.md](../../veritmo/docs/SCENES_YAML.md)).

### Escenas

![Escenas](tutorial/es/09-editor-escenas.png)

1. **Rejilla de escenas**: la lista de escenas con su miniatura (cuando hay una imagen ya generada). Se arrastran para cambiar el orden y con «Añadir escena» creas otra. En un proyecto de imágenes, el formulario de cada escena enseña **todas las imágenes que un run hizo para ella** (una miniatura por variante; al pulsar una se ve más grande), igual que una escena de vídeo enseña su clip.
2. **prompt**: la descripción de la imagen.
3. **Mejorar con IA**: pide a un modelo local (Ollama, en CPU) que reescriba tu prompt con más detalle. Es una sugerencia: tú aceptas o no. Junto al botón está el **Modelo de IA** (por omisión el del servidor): al abrirlo ves los modelos instalados en Ollama con su tamaño, y los que no caben en la memoria libre o son muy lentos en CPU (más de unos 14 GB) llevan un aviso. Tu elección se recuerda en este navegador y se usa también en el estudio de música. Si el modelo **se niega** a escribir (pasa con descripciones para adultos: es el propio modelo, la aplicación no filtra nada), el aviso lo dice con el nombre del modelo.

Más abajo en la misma escena:

![Narración y animación por escena](tutorial/es/09b-editor-narracion-animar.png)

1. **Narrada / Muda**: con narración, el vídeo dura lo que dure el audio; en muda, lo que tú indiques en segundos.
2. **tts_text**: lo que dirá la voz. Debajo, **Voz de esta escena** elige quién lo dice (por defecto, la voz del proyecto de Defaults) y, si esa voz trae varios hablantes (`es_ES-sharvard` tiene un hombre y una mujer), **Hablante** elige uno (Defaults tiene el mismo selector para la voz del proyecto); **Escuchar** lee el texto en voz alta con esa voz y la velocidad de la escena, en segundos y sin lanzar nada, para oírlo antes de generar (hasta 600 caracteres; vuelve a pulsar para parar).
3. **Animar esta escena**: activa la animación solo para esta escena (necesita que antes hayas configurado la animación, con Wan o AnimateDiff, en Defaults).
4. **Sugerir movimiento**: la IA propone el `motion_prompt`, es decir, qué debe hacer la imagen al moverse («she slowly turns a page»).

Y **Acabado**: grano de película y balance de blancos.

## 7. Lanzar un run y seguirlo

Pantalla **Runs**:

![Lanzar run](tutorial/es/10-runs-lanzar.png)

1. **Qué ejecutar**: el **Proyecto**, **Solo la escena** (para probar una sola sin rehacer el resto) y **Modo** (para forzar `images`, `video` o `music` sin tocar el proyecto).
2. **Dónde**: la **GPU** (puedes marcar las dos para repartir escenas) y el **Aviso de VRAM**: si la GPU tiene menos memoria libre que ese valor, te avisa, no cancela.
3. **Opciones**: **keep-tmp** conserva la caché entre runs (déjalo activo, si no, cada run empieza de cero) y **force** ignora la caché y rehace todo.
4. **Lanzar run**.

Debajo, la tabla **Caché** te dice qué haría el próximo run: `hit` = se reutiliza, `always` = siempre se ejecuta, lo demás se rehace.

### El monitor de un run

Al lanzarlo entras en el monitor, que también se abre desde el historial:

![Monitor de run](tutorial/es/13-monitor.png)

1. Nombre del proyecto y del run.
2. **Estado** (`running`, `succeeded`, `failed`, `cancelled`) y el tiempo total.
3. **Fases por escena**: cada celda es una fase de una escena, con lo que tardó. Mientras trabaja ves cuál está activa.
4. **Resultado**: el vídeo final, que puedes reproducir ahí mismo, y el enlace de descarga.
5. **Recursos**: VRAM y utilización de cada GPU, y RAM de la máquina, durante el run. Sirven para saber si te quedas justo de memoria. Con **Ver como tabla** ves los mismos números. Abajo, el **Log de eventos**.

### Desde el móvil: la pantalla Crear

**Crear** es la primera pantalla del menú y la que abre un móvil en la dirección raíz. Está hecha para pedir cosas desde el teléfono, fuera de casa, sin pasar por el editor. Solo enseña las peticiones hechas en esta pestaña del navegador (recargar las conserva): las anteriores no se listan y quedan en la Galería y en los proyectos, marcadas como **móvil** (ver *Hechos en* más arriba):

1. **Elige qué quieres crear.** Lo primero que ves son tres botones, **Vídeo**, **Imagen** y **Música**, y debajo **Que lo decida la IA**. Elegir el tipo ahorra una llamada al asistente (la que adivinaba si era un vídeo, una imagen o una canción), así que la petición se entiende antes. Una imagen terminada tiene el botón **Editar**: la pone como adjunto de una petición nueva de imagen, y lo que escribas a continuación es la instrucción de retoque («ponle una gorra roja»); se puede encadenar cuantas veces quieras. Con la caja de texto abierta, **Cambiar tipo** vuelve a la elección sin perder lo escrito ni los adjuntos; al enviar, la página vuelve a pedirte el tipo.
2. **Di o escribe lo que quieres** («un gato en una azotea al atardecer», «una canción triste de piano en español»). Toca el micrófono para empezar y vuelve a tocar para parar: tu propio servidor lee la voz (Whisper, en CPU; nada sale a internet) y deja el texto en el campo, donde puedes corregirlo. El micrófono solo aparece en una página segura: sirve el dashboard por HTTPS (mira `docs/SERVER.md`, «HTTPS for the microphone»). Escribir siempre funciona. El clip adjunta una imagen o un vídeo (la generación parte de él) o una canción (de referencia).
3. **Comprueba lo que se ha entendido.** El asistente de prompts decide si es un **vídeo**, una **imagen** o **música**, escribe un título y los textos para el generador; puedes cambiar el tipo con un toque, elegir la duración de una canción o quitar la voz, y abrir el texto que se enviará. Si el asistente no puede responder (espera mientras algo se genera, o no está disponible), la tarjeta se rellena con tus palabras, lo dice, y eso es lo que se envía al generador. En imágenes y vídeos también puedes elegir el **aspecto** (automático, fotorrealista, anime o general), limitado a los que tienes modelo.
4. **Una imagen tuya: Retoque, o partir de ella.** Cuando adjuntas una imagen a una petición de imagen, el selector de aspecto gana **Retoque** (solo si instalaste FLUX.1 Kontext, Qwen-Image-Edit o Ideogram 4.6 desde **Modelos**; con varios eliges el motor, **Rostros y ropa**, **Rápida** o **Precisa**, cada uno con una línea que dice en qué se distingue): el texto es entonces una instrucción como «ponle una gorra roja» y solo cambia eso (el asistente reescribe tus palabras, en cualquier idioma, como una instrucción corta en inglés, que puedes leer y corregir en **Instrucción de retoque**; di a quién por dónde está, por ejemplo «el chico de la izquierda», y evita nombrar otros colores) (unos 42 s con Rápida y 2 min con Precisa en una tarjeta de 12 GB, y la imagen conserva su forma). No se retoca nada salvo que lo elijas: con **Automático** (o cualquier otro aspecto) la imagen solo **inicia** una generación, y **Cuánto cambia** marca hasta dónde (poco se parece al original, mucho deja que el texto la reinterprete). Cada aspecto tiene una línea bajo el selector que dice qué es.
5. **En un vídeo, elige el motor y las palabras.** La tarjeta lista los motores que puede correr tu equipo, cada uno con lo que tardaría (MiniMax H3, LTX 2.3, Wan…); **Automático** es el de por defecto y dice cuál usaría. **Lo que dice** guarda las palabras que el vídeo tiene que decir: el asistente las rellena si las pones entre comillas («una mujer en la playa que dice «hola, bienvenidos»») o las escribes tú. Con palabras, Automático elige **LTX 2.3**, que dice la frase él mismo (probado en español y en inglés, unos 130 s para un clip de 3 s); con cualquier otro motor las lee la voz de locución.
6. **En una canción, elige el generador.** Cuando el equipo puede usar más de uno (ACE-Step y, si los instalas desde **Modelos**, HeartMuLa y DiffRhythm2), la tarjeta ofrece **Automático** (ACE-Step, que lo tiene todo) y cada generador con una línea de lo que hace y lo que no. No leen las mismas palabras, así que al elegir otro se **vuelve a pedir al asistente** desde tu petición: ACE-Step recibe una frase de estilo y la letra con `[verse]` y `[chorus]`; HeartMuLa recibe **etiquetas** elegidas de un vocabulario de 109 palabras en siete categorías (primero el género, luego ánimo, instrumentos, tempo, voz, época y producción), que salen como fichas que quitas con un toque y añades desde una lista por categorías; DiffRhythm2 recibe etiquetas cortas en inglés y la letra en inglés, y no puede hacer una canción sin voz. La letra viene en estrofas de cuatro versos con el estribillo repetido igual, y crece con la duración que elijas (corta: dos versos; normal: con puente; larga: tres versos). Sobre el estilo hay diez **combinaciones populares** (Chill Lo-fi, Epic Cinematic, Upbeat Pop, Hip-Hop Beat…) que rellenan las etiquetas con un toque (o la frase de estilo, en ACE-Step). La sugerencia está abierta y se puede editar. **Regenerar sugerencia** escribe otra y, si habías editado el texto, pregunta antes, para que no pierdas lo escrito sin querer. Una canción adjunta como referencia deja solo ACE-Step, el único que la sigue.
7. **Reconocer una canción que suena (opcional).** Junto al micrófono hay un botón con una **oreja**: tócalo, acerca el móvil a un altavoz, deja sonar de 20 a 30 segundos de la canción y vuelve a tocar. Tu servidor mide su tempo y su tonalidad, lee unas palabras de la letra con Whisper y el asistente dice de qué tipo de canción se trata y de qué habla; después la pantalla Crear empieza una petición de **una canción nueva y original de ese tipo** (te dice lo que oyó: tempo, tonalidad, tema). La letra que se oyó y la grabación **no se guardan ni se copian**: la canción nueva tiene letra nueva. Las cifras son estimaciones y el género es la mejor suposición del asistente, que puede fallar con ruido o si la canción no tiene palabras; cuando no sabe, lo dice y tú revisas el estilo. Una canción sin palabras reconocidas no se da por instrumental. Necesita el asistente y el micrófono (página segura, HTTPS).
8. **Pulsa «Hazlo».** Se crea un proyecto llamado `mobile-<fecha>-<título>` con el nivel de resolución elegido en la tarjeta (en el móvil, Borrador; si es Automática, la mejor calidad que admite tu equipo, la misma elección que «Soy un vago») y la tarjeta enseña lo elegido y cuánto tardará más o menos.
9. **Síguelo y mira el resultado.** La tarjeta muestra la cola y el progreso y, al terminar, reproduces el vídeo, ves la imagen o escuchas la canción ahí mismo, con descarga y **Otra variación**. Si cierras la página, al volver se listan de nuevo las últimas peticiones. **Quitar** pregunta antes y luego borra la petición del todo: su proyecto, sus ejecuciones y todo lo que generó.

**Resolución, calidad y gráficos animados.** Cada tarjeta tiene un selector de **resolución** (en una canción, de **calidad**): **Borrador** (la mitad de tamaño, rápido), **Normal**, **Alta** (lo mayor que cabe en tu equipo) y, en vídeo e imagen, **Automática**. En una pantalla estrecha, como el móvil, parte de **Borrador** para no gastar tiempo; en el ordenador, de **Automática**. Una canción siempre parte de **Borrador** y se hace **una sola versión**. Si tienes el modelo de gráficos animados, un vídeo ofrece **Animar una imagen** (con el motor elegido) o **Gráfico animado** (una página que escribe el asistente y dibuja Chrome, sin modelo de imágenes). **Mejorar con IA** (el botón de la varita junto al micrófono) reescribe con el asistente lo que has escrito, con más detalle y en tu idioma, antes de enviarlo; **Deshacer** devuelve tu texto. **Limpiar pantalla** (arriba de la lista) vacía la lista sin borrar nada: los proyectos siguen en la galería y lo que corre sigue corriendo.

**Versión simple y avanzada.** El interruptor **Versión avanzada** del menú elige qué pantallas ves. En una pantalla estrecha parte en **simple**: el menú solo tiene **Crear** y **Galería** (que enseña solo lo hecho desde Crear, en todos los modos) y cualquier otra dirección te lleva a Crear. En el ordenador parte en avanzada. La elección se recuerda en el navegador. En una pantalla estrecha, **API** y **Configuración** no se abren nunca, tampoco en avanzada (llevan a Crear). Oculta pantallas; no protege nada (para eso, mira el acceso con token en `docs/SERVER.md`).

**Claves.** Si adjuntas una foto y escribes una clave, se lanza al momento, sin tarjeta que revisar, un **retoque Preciso** de esa foto con una instrucción fija. Sin foto te pide una. Cada clave se puede escribir en español o en inglés:

- **Código platino** (`code platinum`): peluca rubia platino larga.
- **Código luminoso** (`code bright`): la persona calva, con la cabeza brillante y sin cejas.
- **Código rojo** (`code red`): un payaso, con peluca y maquillaje de payaso.
- **Código militar** (`code military`): maquillaje de camuflaje en la cara.
- **Código total** (`code total`): los cuatro sobre la misma foto, una tarjeta con su variante por cada uno.

El resto del dashboard no está hecho para el móvil: las tablas se desplazan de lado dentro de su recuadro y el editor de escenas y el estudio de música son para una pantalla más grande.

## 8. Historial y borrado

En **Lanzar run**, el **selector de modos** (vídeo, imágenes, música) sobre la lista de proyectos recorta una lista larga al tipo que quieres; el proyecto ya elegido se queda en la lista. Sobre el historial está el mismo **selector de modos** que en Proyectos y en la Galería (vídeo por defecto): muestra solo los runs de los proyectos de los modos elegidos, y la elección se comparte con esas pantallas. Seleccionar y borrar los runs terminados solo alcanza a los que ves; los runs cuyo proyecto ya no existe se listan siempre.

![Historial de runs](tutorial/es/11-runs-historial.png)

1. Casilla para seleccionar un run.
2. **Seleccionar todos los terminados de la lista**.
3. **Borrar seleccionados**.
4. **Borrar todos los terminados** (respeta el filtro de proyecto).
5. La papelera de la fila borra solo ese run.

Haz clic en la cabecera de una columna (Run, Estado, Opciones, Duración, Artefacto) para **ordenar** todo el historial por ella: una vez de menor a mayor, dos de mayor a menor y una tercera vuelve al orden original. La lista de proyectos y la tabla *Runs más lentos* de las estadísticas se ordenan igual.

**Buscar y elegir los modos.** La lista de proyectos, el historial de runs y la tabla *Runs más lentos* tienen una caja de **Buscar** sobre las filas: escribe una o más palabras (no importan las mayúsculas ni las tildes, y deben aparecer todas) y solo quedan las filas que coinciden, con cuántas de cuántas; *Limpiar la búsqueda* la deshace, y el texto se recuerda mientras sigas en el panel. Cuando los proyectos crecen, el selector **Modos que se ven** (sobre la tabla de proyectos, y también en la Galería) deja elegir qué modos quieres ver: vídeo, imágenes, música, cualquier combinación. La primera vez solo está elegido **vídeo**, por eso la lista no tiene columna *Modo*; los proyectos de los demás modos aparecen cuando eliges su modo. La elección es la misma en la lista de proyectos y en la Galería (cuyo selector de proyecto solo lista los modos elegidos) y se recuerda en el navegador. Junto a él, **Hechos en** distingue los proyectos hechos en el **escritorio** de los **móviles**: son las peticiones de la página Crear, de nombre `mobile-…`, las haya hecho el aparato que sea. Se ven los dos por defecto; la elección es la misma en la lista de proyectos, la Galería, el historial de runs, las Estadísticas y la biblioteca de canciones, y se recuerda en el navegador. Un proyecto que creas o importas se muestra aunque su modo estuviera oculto, y uno cuyo `scenes.yaml` no se puede leer (no tiene modo) sale siempre para que puedas arreglarlo.

Antes de borrar siempre te pide confirmación:

![Confirmación de borrado](tutorial/es/12-runs-borrar-dialogo.png)

El diálogo dice cuántos runs se borran, que **no se puede deshacer** y que **por defecto los ficheros que generaron (vídeos, imágenes) se conservan**: solo se borra la entrada del historial. La casilla sin marcar **Borrar también los ficheros generados** quita además la carpeta `out/` de cada run, los clips conservados de cada escena y la caché del proyecto (`cache/` y `tmp/`) (desaparecen las miniaturas del editor y el próximo run empieza de cero). **Cancelar** lo deja todo como estaba. Los runs en cola o en marcha nunca se borran: cancélalos primero.

### Abrir un archivo hecho con Veritmo

Una imagen, un vídeo, una canción o un modelo 3D que hizo Veritmo puede decir cómo se hizo. **Abrir un archivo** enseña su prompt y sus ajustes, los modelos que usó y lo que tiene este servidor de ellos. Acepta imágenes PNG y WebP, vídeos MP4, MOV, WebM y MKV, canciones MP3, WAV, FLAC y Ogg (una canción suena en el diálogo) y modelos GLB. También abre un **workflow de ComfyUI** guardado como `.json` (en ComfyUI usa **Save (API format)**: no lleva imagen, solo el grafo): el diálogo dice que viene de ComfyUI, qué saldrá distinto y qué imágenes tienes que aportar, y puedes volver a hacerlo como cualquier otro archivo. Un workflow guardado de la otra manera (el formato del editor) o cualquier otro JSON se rechaza y el diálogo enseña el motivo del servidor: guárdalo otra vez con **Save (API format)**. Un workflow guardado en formato API nombra sus modelos solo por el nombre del archivo, sin dirección: en *Lo que no se puede descargar* cada uno tiene una caja **¿Dónde está?**. Pega la dirección (vale la página de Hugging Face del archivo) y pulsa **Usar esta dirección**: el plan se rehace y el modelo pasa a los archivos de fuera del catálogo, con su sitio y su licencia; lees la licencia, la marcas, confirmas la dirección y pulsas **Instalar**, como con cualquier otro. Una dirección en un sitio que el servidor no sigue se dice bajo el modelo: ahí puedes dar otra. **Quitar la dirección** en un modelo al que diste una dirección lo devuelve a *Lo que no se puede descargar*, con su caja, y olvida lo que habías marcado para él (para cambiar una dirección, quítala y da la otra); las direcciones que diste a otros modelos se quedan. Un modelo cuyo archivo ya está en el servidor (descargado o soltado) conserva su dirección: borra antes el archivo. Si ya tienes el archivo, suéltalo en la zona: cuando el archivo no anotó ningún hash no hay nada que comparar, así que solo se acepta un `.safetensors` o `.gguf` entero. Abrir un archivo no crea nada. Un trozo cortado de una canción no se puede volver a hacer: el diálogo dice que cortes la canción otra vez.

Cuando al servidor le falta algo que el archivo necesita, el diálogo enseña **Lo que necesita** antes de instalar nada: cada modelo o programa con su tamaño, lo que ya está, el disco que ocupa frente al que hay libre (si no hay sitio, *Instalar* queda desactivado) y cómo irá el resultado en esta máquina, con un icono y una palabra. Después pide lo que solo tú puedes decidir, y no marca nada por ti:

- **Licencias.** *Leer y aceptar* abre los términos enteros; la licencia solo cuenta como aceptada cuando la marcas ahí. Los términos vienen con el plan, así que se puede leer y aceptar aquí incluso una licencia que ninguna entrada del catálogo tiene.
- **Archivos de fuera del catálogo.** El archivo anotó de dónde venía un modelo. Cada dirección tiene su casilla *Descargar … de …* y solo se sigue si la marcas y su servidor está permitido (huggingface.co y github.com siempre lo están; Ajustes > Sistema > *Desde dónde puede descargar un archivo* añade otros). Un archivo con nada contra lo que comprobarlo lo dice. De civitai.com Veritmo no descarga: esa dirección se rechaza, así que descarga el archivo en el navegador y suéltalo aquí.
- **Claves de descarga.** Una clave de Hugging Face que falta lleva a la página de modelos.

*Instalar* envía solo lo que marcaste. El diálogo sigue cada descarga hasta el final (un archivo que no pasa la comprobación del hash se borra y la línea lo dice), lista lo que no empezó con su motivo (un programa nunca se instala desde aquí: enlaza a la página Entorno) y vuelve a leer el archivo cuando todo terminó bien. Si el modelo ya está en disco y solo falta aceptar su licencia, *Aceptar la licencia* no descarga nada. Un modelo que nadie puede descargar (una LoRA privada, por ejemplo) tiene una zona para soltar o elegir el archivo: el servidor comprueba que es el que anotó la receta. Un plan dura una hora; pasada, el diálogo dice que abras el archivo otra vez.

Para compartir un proyecto sin estas huellas, el menú de exportar de un proyecto ofrece el zip completo **sin la receta** de sus imágenes, vídeos y canciones, y **sin la receta ni los prompts**.

## 9. Estadísticas

![Estadísticas](tutorial/es/14-estadisticas.png)

1. **Filtros**: proyecto, **tipo** (todos, vídeo, imágenes o música: solo los runs de proyectos de ese tipo) y periodo (7 días, 30 días, 90 días o todo).
2. **Resumen**: cuántos runs, tasa de éxito, tiempo total, duración mediana y qué porcentaje del trabajo se reutilizó de la caché.
3. **Gráficas**: runs por día, duración de cada run, tiempo por fase, caché, uso de VRAM por GPU y **runs por tipo** (cuántos runs, cuánto tiempo y con qué éxito en proyectos de vídeo, de imágenes y de música). La tabla *Runs más lentos* también dice el tipo de cada proyecto. Si guardaste la dirección de Grafana en **Configuración**, arriba a la derecha aparece **Abrir Grafana**.
4. **Ver como tabla**: cada gráfica se puede cambiar a tabla con los mismos números.

Sirve para saber, por ejemplo, qué fase te lleva más tiempo, o si la caché te está ahorrando trabajo.

## 10. Receta rápida: tu primer vídeo en 10 pasos

1. Arranca el servidor (sección 3) y abre el dashboard.
2. **Entorno**: comprueba que los cuatro binarios están en verde.
3. **Modelos**: instala **Stable Diffusion 1.5** (la entrada «Para empezar») y una voz.
4. **Proyectos → Crear proyecto**.
5. Abre el proyecto. En **Defaults**, deja *Checkpoint único* y elige SD 1.5 y la voz.
6. En **Escenas**, escribe un prompt y un texto de narración.
7. (Opcional) Pulsa **Mejorar con IA** y revisa lo que propone.
8. **Runs**: elige el proyecto, **GPU**, deja *keep-tmp* marcado y **Lanzar run**.
9. Mira cómo avanza en el monitor.
10. Cuando termine, reproduce el vídeo y, si algo no te gusta, cambia **solo esa escena** y vuelve a lanzar: la caché hará que sea rápido.

Cuando funcione: prueba los modelos realistas (Krea 2, con «Usar ajustes recomendados» o el estilo **Fotorrealismo** de [Estilo y calidad](#estilo-y-calidad-elegir-sin-perderse)) y, después, la animación con Wan. Si quieres más calidad solo donde importa, dale **Alta** a una escena desde su sección «Calidad de esta escena» y deja el resto como está.

## Vídeos dibujados

**Vídeos dibujados** (en el menú lateral) hace un vídeo musical entero a partir de una canción tuya, dibujado con código en un **estilo**: *Maqueta*, un mundo pequeño de piezas sólidas con una figurita que vive en él, o *Diagrama*, líneas finas sobre papel. No usa ningún modelo de vídeo y apenas memoria de la gráfica: el servidor necesita un navegador con el que dibujar y un asistente que piense la historia. La entrada solo está cuando el servidor sabe hacerlo.

![Los vídeos dibujados](tutorial/es/64-videos-dibujados.png)

**1** hace uno nuevo. **2** es un vídeo: su imagen y su título lo abren, y debajo están su estado (**3**), estilo, duración y fecha. La lista se puede buscar y filtrar por estado.

### Hacer uno

![Hacer un vídeo dibujado](tutorial/es/65-video-dibujado-nuevo.png)

Elige la **canción** (**1**), que puedes oír antes de decidir: son las canciones de la Biblioteca, y la acción *Hacer un vídeo dibujado* de una canción de la Biblioteca te trae aquí con ella elegida. Las pistas separadas de una canción (batería, bajo, voz…) no salen en la lista; **Mostrar las pistas separadas** las enseña. Elige el **estilo** (**2**); cada uno dice cuánto tardará el trabajo entero con esa canción. Después, **dónde se va a ver** (**3**): **Horizontal, para YouTube y la televisión**, que es lo que viene elegido, o **Vertical, para el móvil y las redes**, que tarda más en dibujarse. Esta elección solo está cuando el servidor sabe hacer vídeos verticales. Si quieres, escribe una **indicación** («un paseo de noche, luces cálidas»). Después, **Hacer el vídeo** (**4**).

El servidor hace el resto en tres pasos: escucha la canción, piensa la historia y la dibuja. Puedes cerrar la página y volver; **Parar** detiene el trabajo (también mientras dibuja) y **Continuar** sigue desde lo hecho. Tarda minutos: una canción de poco más de dos minutos lleva unos diez.

### Verlo y cambiar sus escenas

![Un vídeo dibujado terminado](tutorial/es/66-video-dibujado.png)

Cuando está listo se reproduce arriba (**1**) y se puede descargar (**2**). Debajo están sus **escenas** (**3**): pulsar una imagen lleva el reproductor a ese segundo, y se marca la que suena. **Pensar la historia otra vez** (**4**) pide otra historia; tus cambios se conservan salvo que marques la casilla que los tira. Los versos de la letra que no se oyen en la canción se listan aparte, porque no aparecen. **Otra versión** (**5**) hace otro vídeo a partir de este (ver [Otra versión](#otra-versión)).

Si el vídeo dice que no está claro el idioma de la canción, **Escuchar otra vez en…** la vuelve a oír en el idioma que elijas y dibuja el vídeo de nuevo. Antes avisa de lo que se pierde: los tiempos de las palabras movidas a mano y las palabras corregidas en los versos.

![Cambiar una escena](tutorial/es/67-video-dibujado-escena.png)

El botón de una escena la abre en una ventana que ocupa toda la pantalla, con la imagen enseñando cómo quedará con lo que vayas eligiendo. En una pantalla ancha la imagen y tu frase quedan a la izquierda, la frase de la escena, el lugar y la luz en el centro y las cosas de la escena a la derecha; en el móvil va todo en una columna. La ventana se puede dejar más pequeña, arrastrar por su barra y cambiar de tamaño desde la esquina, y se cierra con su × o con Esc (o pulsando fuera, cuando no ocupa toda la pantalla), sin guardar nada:

- **Dilo con tus palabras** (bajo la imagen en una pantalla ancha): escribe lo que quieres ver («un reloj que va hacia atrás») y **Proponer** lo pone en el panel, con lo que ha cambiado y un **Deshacer**; si no nombras nada concreto («más romántico»), avisa de que es una idea. Lo que no ha sabido hacer se dice aparte, tras «No he sabido hacer:». Solo está cuando el servidor lo tiene y hay un asistente.
- **Frase**: lo que se lee en la escena. La canción no cambia. **No escribir nada aquí** la deja sin texto, y si la línea se canta más veces puedes cambiarla en todas.
- **Lugar** y **Luz**, y las **Cosas de la escena**: la principal y las demás, cada una con su **Movimiento**. Debajo del de la figura está **Escribe otro gesto…** (ver [Escribir un gesto](#escribir-un-gesto)).
- **Letra de esta escena**: una letra distinta de la del resto del vídeo.
- **Más opciones**: el plano y la palabra grande.

Cualquier cosa y cualquier movimiento del estilo van en cualquier lugar. **Listo** (**1**) guarda el cambio en la página; todavía no se dibuja nada, pero la tarjeta de la escena ya enseña cómo quedará y dice «Sin aplicar». Cuando hayas cambiado lo que querías, **Aplicar cambios** vuelve a dibujar esas escenas y dice cuánto tardará. Salir con cambios sin aplicar pregunta antes.

Junto a las escenas, **Letra** cambia, en una ventana igual, la de todo el vídeo: tipografía (cada botón está escrito con la suya), color, color de la palabra destacada, tamaño, sitio, entrada, palabra grande o **Sin letra en pantalla**. Cambiarla vuelve a dibujar el vídeo entero. En un vídeo vertical la palabra grande no se puede poner sobre la imagen: va detrás de la figura o no se pone.

### Otra versión

Si el servidor sabe hacer vídeos verticales, **Otra versión**, arriba en la página de un vídeo, hace un vídeo **nuevo** a partir de sus escenas; el que tienes se queda como está. Tiene dos entradas:

- **También en vertical** (o **También en horizontal**): el vídeo entero, dibujado otra vez para la otra pantalla. La ventana dice cuánto tardará; **Hacerlo** lo pone en marcha.
- **Trozo para redes**: un pedazo de la canción, de 15 a 60 segundos.

![Sacar un trozo para redes](tutorial/es/68-video-dibujado-trozo.png)

Elige la **duración** (**1**) y el servidor propone partes (**2**), con su primer verso, sus tiempos y por qué: **El estribillo**, **Lo que se repite**, **La parte más fuerte** o **El principio**. El botón de reproducir de cada una la pone en el vídeo que ya tienes, para oírla antes de decidir; mientras suena, ese mismo botón la para, y al cerrar la ventana deja de sonar. Con **Elegirlo yo** (**3**) marcas tú el principio y el final. Sale vertical salvo que digas otra cosa. **Hacerlo** (**4**) lo pone en marcha.

El servidor no parte un verso por la mitad: si tiene que mover un corte, la ventana dice de dónde a dónde ha quedado antes de llevarte al vídeo nuevo. Si donde lo pides no hay sitio para cortar, ofrece los más cercanos. Y si tienes cambios sin aplicar, lo avisa: la versión nueva no los tendría, y **Aplicarlos antes** los aplica.

![Un trozo vertical](tutorial/es/69-video-dibujado-vertical.png)

Un vídeo vertical se ve entero, sin recortes, en el reproductor (**1**), en sus escenas y en la lista, donde lleva la marca **Vertical** y, si es un trozo, **Trozo** y lo que dura. Al descargarlo (**2**), el nombre del fichero dice que es vertical y, en un trozo, de dónde a dónde va. **Hecho a partir de…** (**3**) lleva al vídeo del que salió, y en aquel se listan las versiones que se han hecho de él.

### Escribir un gesto

Si el servidor sabe hacerlo, la figura puede hacer movimientos que no están en la lista. En el panel de una escena, **Escribe otro gesto…**, escribe qué hace («anda cojeando y se para a mirar atrás») y **Hazlo**. Un modelo en el servidor hace tres intentos; tarda entre medio minuto y un minuto, y puedes cerrar el panel o la página: la tarjeta de la escena dice **Gesto haciéndose** o **Gesto por elegir**, con **Volver al gesto** y **Descartar**, para cuando no quieres ninguno: pregunta antes, se detiene si aún se hacía y el aviso desaparece.

- **Se ha entendido** dice cómo se ha leído tu frase; con **No es eso** la corriges y se hacen de nuevo.
- Los tres intentos se ven en pequeño, moviéndose. Pulsa uno para verlo grande y **Me quedo con este**: se le pone nombre y queda en la escena, sin aplicar todavía.
- Si la figura ya sabía hacer algo de lo que pides, sale aparte como **Ya lo tienes**, con **Usar este**.

La primera vez hay que instalar el motor (unos 9 GB, para gráficas de 8 GB o más) desde **Entorno** y **Modelos**, aceptando sus licencias. Construido con Meta Llama 3. El modelo puede equivocarse.

Los gestos que guardas están en **Mis gestos** (arriba, en la lista de vídeos): se ven al pasar por encima y se pueden renombrar, exportar a un fichero, importar y borrar. Borrar uno no cambia los vídeos que ya lo usan.

## Móvil y tema claro

El dashboard se adapta a una pantalla de teléfono: en la versión avanzada el menú pasa a un botón de hamburguesa, como en la imagen (la versión simple, que es la de por defecto en un teléfono, usa una barra de pestañas; ver [Versión simple y avanzada](#desde-el-móvil-la-pantalla-crear)). También tiene tema claro, con el interruptor en la parte baja del menú (marcado **1** en la segunda imagen):

![Móvil](tutorial/es/15-movil.png)

![Tema claro](tutorial/es/16-tema-claro.png)


## Tus propias imágenes y música de fondo

Hasta aquí cada imagen la dibuja el modelo a partir de un prompt. Si ya tienes la imagen, hay tres formas de usarla, y el vídeo puede llevar música de fondo.

### Una escena con tu imagen (vídeo)

En el editor, cada escena de vídeo tiene un selector **Generar con IA / Mi imagen**. Con **Mi imagen** eliges una imagen del proyecto o **subes una** (`.png`, `.jpg`, `.jpeg` o `.webp`), y ya no hace falta prompt: no se llama al modelo de dibujo.

![Una escena con imagen propia](tutorial/es/20-editor-imagen-propia.png)

1. **Generar con IA / Mi imagen**: el origen de la imagen de esta escena.
2. **La imagen**: se ajusta a la resolución del proyecto (se escala para cubrirla y se recorta por el centro, así que lo que sobre se pierde) y aquí la ves tal como la subiste. Si todas las escenas traen su imagen, ni siquiera hace falta `sd`.
3. **Movimiento de cámara**: además de zoom, paneo y temblor de mano, hay **rotate_cw** y **rotate_ccw**, que **giran** la imagen despacio a lo largo del clip (en el sentido de las agujas del reloj o al contrario). La intensidad manda cuánto gira, de 5° a 45°, y la imagen se amplía lo justo para que no asomen esquinas vacías (con 16:9 y mucha intensidad la ampliación es notable: baja la intensidad para un giro más suave).

Lo demás es como en cualquier escena: narración, grano, balance de blancos y, si quieres, animarla con Wan (en ese caso escribe el **motion_prompt**, porque no hay prompt de imagen en el que apoyarse).

### Partir de una imagen tuya para generar otra (img2img)

En una escena **generada** (en modo imágenes, o en vídeo con «Generar con IA») puedes pulsar **Partir de una imagen mía**: la generación arranca de tu imagen en vez de desde ruido, y el prompt dice qué hacer con ella («pásala a acuarela», «de día a noche»…).

![Imagen de partida](tutorial/es/22-imagenes-img2img.png)

1. **Imagen de partida (opcional)**: la sección. Para quitarla, «Quitar la imagen de partida».
2. **La imagen**: del proyecto o subida, ajustada a la resolución como en el caso anterior.
3. **Fuerza**: cuánto puede alejarse el resultado de tu imagen. **Baja** (por ejemplo 0,3): se parece al original y solo cambia un poco. **Alta** (0,9): el prompt la reinterpreta casi por completo. Por omisión 0,6.

**Si la imagen ya trae su receta.** Al subirla («Subir imagen, GIF o vídeo») se buscan en el fichero los datos con los que se generó: prompt, prompt negativo, semilla, pasos, cfg y modelo. Si hay alguno, aparece un diálogo con casillas para aplicarlos a la escena: el prompt, el negativo y la semilla vienen marcados; los pasos y el cfg no (se guardan como ajustes propios de la escena); si la escena ya tenía un prompt, el nuevo viene sin marcar y el diálogo avisa de que lo sustituiría. El modelo solo se muestra, diciendo si lo tienes instalado. Tras aplicar, el aviso trae «Deshacer». Si la imagen no trae nada, no se pregunta nada. Se leen los PNG de `sd`, A1111 y ComfyUI, los vídeos que hace `sd`, y WebP con EXIF o XMP; un GIF casi nunca los lleva, y una imagen que pasó por una web o un chat suele haberlos perdido. Si subes un **GIF o un vídeo**, su primer fotograma es la imagen de partida (el vídeo no se guarda).

Con varias **variantes**, todas parten de la misma imagen, cada una con su semilla: es una buena forma de ver el rango de interpretaciones. Funciona con checkpoints como Stable Diffusion 1.5 o XL; también con los conjuntos de modelos (Krea 2 se comportan igual), pero ahí la fuerza actúa de forma más brusca: con 0,3 la imagen casi no cambia, con 0,6 conserva la composición pero un cambio de estilo («como un óleo») apenas se aplica, y desde 0,75 se pierde la composición (a 0,9 llegó a salir duplicada en dos paneles). Prueba valores entre 0,5 y 0,7.

### Describir una imagen o un vídeo: un prompt a partir de una referencia

Si tienes una imagen o un vídeo que muestra lo que quieres, no hace falta ponerlo en palabras: bajo el prompt de una escena **generada**, pulsa **Describir una referencia** y elige un archivo (`.png`, `.jpg`, `.jpeg`, `.webp`, o un vídeo `.mp4`, `.mov`, `.webm`, `.mkv`). Un modelo de visión local lo lee y el editor muestra una **Propuesta** con el prompt y, al lado, **el modelo que lo escribió**; **Usar** lo pone en el prompt de la escena (que sigues pudiendo editar) y **Descartar** lo tira. La escena se genera después solo con ese texto: el archivo nunca llega al modelo que dibuja, así que no es img2img y no se copia la cara de nadie.

![Describir una referencia: un vídeo dividido en planos](tutorial/es/57-describir-referencia.png)

1. **Una escena / Varias escenas (una por plano)**: cómo se describe un vídeo; se elige antes de escoger el archivo.
2. **Quién lo escribió**: siempre se muestra el modelo (y el proveedor, si no es el Ollama integrado).
3. **Un plano**: su tiempo, su prompt (editable) y una casilla para quitarlo.
4. **Crear N escenas**: inserta los planos marcados después de la escena actual; no cambia nada hasta que lo pulsas.

- **Qué modelo.** `gemma4:26b` por defecto (unos 12 s). Son modelos que instalas en Ollama (`ollama pull gemma4:26b`); nada se descarga solo y nada sale de tu equipo.
- **Un vídeo**, por defecto, es una escena: se leen de 4 a 8 fotogramas clave y se funden en **un** prompt, más un prompt corto de **movimiento** que va al `motion_prompt` de la escena si está animada. Un vídeo puede durar hasta 5 minutos.
- **Una escena o una por plano.** Por defecto un vídeo es **una** escena. Elige **Varias escenas (una por plano)** antes de escoger el archivo y el vídeo se corta en sus cambios de plano (como mucho 12; los planos de menos de 1,5 s se funden con el anterior): la propuesta lista **una entrada por plano** con su tiempo, un prompt editable y una casilla para quitarlo. **Crear N escenas** inserta las marcadas justo después de la escena actual, en orden, sin tocar ninguna existente; cada una anota el modelo (`described_by`) y, en un proyecto de vídeo, dura lo que el plano (como silencio, para que el proyecto valide; cámbialo por narración si quieres). Si el proyecto anima, las escenas nuevas se animan con el movimiento de ese plano. Un vídeo sin cortes se queda en una escena y el editor lo dice.
- **Si el modelo se niega** (o responde algo que no es una descripción) el editor lo dice y ofrece **Probar con** los otros modelos de visión instalados; no se inventa nada. La negativa es del propio modelo, la aplicación no añade ningún filtro de contenido.
- **Comprobación de edad.** Antes de describir nada se comprueba a cada persona o personaje del archivo (cada fotograma, en un vídeo). Si alguien es o parece menor de 18 años (fotografía, dibujo o anime), o no se puede confirmar su edad, no se describe nada y el archivo se borra. Los prompts que escribe siempre dan una edad adulta. Es una salvaguarda hecha por un modelo, no una garantía, y lo que subes sigue siendo responsabilidad tuya.
- **Mientras hay una ejecución en marcha** espera (necesita la memoria), y el archivo subido se borra en cuanto usas o descartas la propuesta. Desde el terminal: `bin/veritmo describe foto.png`.

### Música de fondo bajo la voz

Un **vídeo** puede llevar una banda sonora bajo la narración. Está en la sección plegada **Música de fondo** del editor:

![Música de fondo](tutorial/es/21-editor-musica-fondo.png)

1. **Ninguna / Generarla / Un archivo**: genera una pista instrumental a partir de una descripción, o usa un audio tuyo (que puedes subir; si subes un vídeo se toma su sonido, o pegar la dirección de un vídeo de YouTube para tomar su audio, con `yt-dlp` instalado).
2. **Estilo de la música**: siempre instrumental. Se genera con el motor de música (los mismos modelos de la pestaña Música de Modelos), dura lo que el vídeo (redondeado hacia arriba a múltiplos de 10 s) y se guarda en caché: el mismo estilo y la misma duración no se vuelven a generar.
3. **Volumen, fundido y bajada bajo la voz**: el volumen va de 0 a 1 (0,25 por omisión), la música entra y sale con un fundido (2 s) y, mientras habla la voz, se baja sola. Sin semilla, el mismo estilo da siempre la misma música.

Al terminar de unir las escenas se mezcla todo en una sola pasada de ffmpeg: el vídeo no se recodifica y el audio queda normalizado de volumen. En el monitor del run verás dos fases nuevas, `bgm` y `mix`. La referencia completa, con los eventos y los límites, está en `docs/MUSIC_MODE.md`.
