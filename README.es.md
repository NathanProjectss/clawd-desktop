# Clawd desktop

[English](README.md) | **Español**

Una pequeña mascota de escritorio para Claude Code en Windows. Clawd, la mascota de Claude Code, vive en tu escritorio y narra lo que Claude Code está haciendo. Piensa, saca una laptop para escribir cuando Claude edita archivos o ejecuta comandos, saluda cuando Claude te necesita y celebra cuando termina. También puedes hacer clic en él para chatear con una sesión de Claude Code conectada.

## Estados de ánimo

![Clawd en todos sus estados de ánimo](docs/clawd-all-moods.png)

| | Estado | Cuándo |
|---|---|---|
| <img src="docs/clawd-idle.png" width="120" alt="Clawd en reposo"> | **En reposo** | no pasa nada |
| <img src="docs/clawd-thinking.png" width="120" alt="Clawd pensando"> | **Pensando** | enviaste un mensaje, o Claude está en silencio a mitad de una tarea |
| <img src="docs/clawd-coding.png" width="120" alt="Clawd programando"> | **Programando** | edita archivos o ejecuta comandos |
| <img src="docs/clawd-idea.png" width="120" alt="Clawd con una bombilla"> | **Idea** | terminó de pensar y se pone a trabajar |
| <img src="docs/clawd-reading.png" width="120" alt="Clawd en su computadora"> | **Leyendo** | lee archivos o la web |
| <img src="docs/clawd-searching.png" width="120" alt="Clawd mirando alrededor"> | **Buscando** | busca archivos o texto |
| <img src="docs/clawd-helper.png" width="120" alt="Clawd corriendo"> | **Ayudante** | Claude envía un agente ayudante |
| <img src="docs/clawd-working.png" width="120" alt="Clawd trabajando"> | **Trabajando** | otras herramientas |
| <img src="docs/clawd-waiting.png" width="120" alt="Clawd esperando"> | **Esperando** | Claude te necesita |
| <img src="docs/clawd-happy.png" width="120" alt="Clawd feliz"> | **Feliz** | tarea terminada |
| <img src="docs/clawd-sad.png" width="120" alt="Clawd triste"> | **Triste** | una herramienta falló |
| <img src="docs/clawd-dizzy.png" width="120" alt="Clawd mareado"> | **Mareado** | 3 fallos seguidos |
| <img src="docs/clawd-facepalm.png" width="120" alt="Clawd con la mano en la cara"> | **Facepalm** | denegaste un permiso en Clawd |
| <img src="docs/clawd-tests.png" width="120" alt="Clawd con confeti"> | **Confeti** | pasaron las pruebas (`npm test`, `pytest`, `cargo test`…) |
| <img src="docs/clawd-sleeping.png" width="120" alt="Clawd durmiendo"> | **Durmiendo** | nada en 3 minutos; haz clic para despertarlo |
| <img src="docs/clawd-party.png" width="120" alt="Clawd bailando breakdance"> | **Fiesta** | terminó una tarea que tardó más de 2 minutos |

## Requisitos

- Windows 10 u 11, o Linux (ver [Linux](#linux))
- [Node.js](https://nodejs.org) 20 o más reciente (Claude Code ejecuta los hooks de Clawd con él, también con el instalador)
- [Claude Code](https://code.claude.com)
- La [app de escritorio de Claude](https://claude.ai/download). Los sprites de Clawd se leen de ella (ver abajo).

## Instalación

1. Descarga `Clawd-Setup-<versión>.exe` desde [Releases](https://github.com/NathanProjectss/clawd-desktop/releases) y ejecútalo. No está firmado, así que Windows puede decir "Windows protegió su PC": haz clic en **Más información** y luego en **Ejecutar de todas formas**.
2. Clawd se inicia solo. En su primer inicio obtiene sus sprites de tu app de escritorio de Claude y se conecta a Claude Code (tus otros hooks se mantienen y antes se hace una copia de `~/.claude/settings.json`).
3. Reinicia las sesiones de Claude Code abiertas para que carguen los hooks.

Se instala solo para tu usuario (no necesita administrador), con accesos directos en el menú Inicio y el escritorio. Para quitar a Clawd, desinstálalo desde **Configuración → Aplicaciones**; eso también quita sus hooks de Claude Code. Tu configuración y sus sprites quedan en `%APPDATA%\clawd-desktop`; borra esa carpeta si también quieres eliminarlos.

Para crear el instalador tú mismo: `npm install`, `npm run sprites` y luego `npm run dist`. Queda en `dist/`.

## Ejecutar desde el código

```sh
git clone https://github.com/NathanProjectss/clawd-desktop
cd clawd-desktop
npm install
npm run sprites        # obtiene los sprites de Clawd de tu app de escritorio de Claude
npm run hooks:install  # permite que Claude Code le diga a Clawd lo que está haciendo
npm run shortcut       # opcional: un icono de Clawd en tu escritorio para abrirlo
npm start
```

Usa el instalador o la copia del código, no los dos: el que se inicia último apunta los hooks de Claude Code hacia sí mismo. Desinstalar la app instalada no toca los hooks de la copia del código.

## Linux

Clawd funciona en Linux desde el código (los pasos de arriba sirven tal cual) o con un paquete de Linux creado con `npm run dist:linux`, que genera un AppImage y un `.deb` en `dist/`.

- **Sprites:** Clawd los lee de la app de escritorio de Claude para Linux de Anthropic (beta, Ubuntu y Debian; en Arch, el paquete `claude-desktop` del AUR), en `/usr/lib/claude-desktop/resources/app.asar`. Si está en otro lugar, ejecuta `npm run sprites -- /ruta/a/app.asar`. Si no tienes la app en Linux, copia `sprites.json` desde una computadora con Windows o Mac que la tenga.
- **Acceso directo:** `npm run shortcut` agrega a Clawd al menú de aplicaciones (y pone un icono en tu escritorio si tienes la carpeta Escritorio; en GNOME, haz clic derecho y elige **Permitir ejecutar**).
- **Ventana transparente:** necesita un escritorio con composición, como GNOME, KDE y la mayoría. Sin ella, Clawd aparece sobre un cuadro negro.
- **Icono en la bandeja:** en GNOME necesita la extensión AppIndicator. En Linux, los iconos de la bandeja solo abren el menú; no reaccionan a un clic normal.
- **No disponible en Linux:** hacer clic en **¡Listo!** no trae la terminal al frente (en Linux no hay una forma común de hacerlo). Todo lo demás funciona igual.
- **Actualizaciones:** el AppImage se actualiza solo desde **Configuración → Buscar actualizaciones**. Con el `.deb`, ese botón abre la página de descarga para que instales el nuevo.
- **Desinstalar el .deb** no quita los hooks de Clawd de Claude Code; ejecuta `npm run hooks:uninstall` desde una copia del código, o borra las líneas de `hook.js` y `approve.js` de `~/.claude/settings.json`.

## Cómo obtener los sprites

Aparte de las imágenes de muestra de arriba, este repositorio no incluye el arte de Clawd. Pertenece a Anthropic y viene dentro de la app de escritorio de Claude, así que lo extraes de tu propia instalación:

1. Instala la [app de escritorio de Claude](https://claude.ai/download), ya sea la versión de Microsoft Store o el instalador normal. Ábrela una vez.
2. En esta carpeta, ejecuta:

   ```sh
   npm run sprites
   ```

   Esto encuentra la app (con `Get-AppxPackage Claude`, o en `%LOCALAPPDATA%\AnthropicClaude`), lee su archivo `app.asar` y decodifica las animaciones de Clawd en `sprites.json`. No necesita herramientas adicionales.
3. Debería mostrar `Saved 25 Clawd animations to sprites.json`.

Clawd comprueba si la app de Claude se actualizó cada vez que se inicia y vuelve a extraer los sprites por sí solo, así que solo necesitas `npm run sprites` la primera vez (y si se te olvida, también lo hace él). Si no encuentra la app, comprueba que la app de escritorio de Claude esté instalada para tu usuario de Windows. `sprites.json` está en `.gitignore`, así que no lo subas al repositorio.

## Uso

- **Narración:** funciona con cualquier sesión normal de `claude` una vez instalados los hooks.
- **Chat:** inicia Claude Code con `claude-clawd` en lugar de `claude`, en la carpeta de tu proyecto, o haz clic derecho en Clawd y elige **Ejecutar claude-clawd**. Luego haz clic en Clawd, escribe y pulsa Enter. Tu mensaje llega a esa sesión de la terminal y la respuesta de Claude aparece en el globo de diálogo de Clawd. `hooks:install` crea el comando `claude-clawd`. Usa los [canales](https://code.claude.com/docs/en/channels) de Claude Code, que están en vista previa, así que verás un aviso de canales de desarrollo al iniciarlo.
- **Permisos:** cuando Claude va a pedirte permiso, Clawd muestra la pregunta con **Permitir**, **Denegar** y **Preguntar en la terminal**. Si no haces clic en 22 segundos, Claude pregunta en la terminal como siempre. Desactívalo en Configuración con **Aprobar permisos desde Clawd**. Solo un clic en Clawd puede aprobar; nada más en tu computadora puede responder por ti.
- **Varias sesiones a la vez:** mientras dos o más sesiones de Claude Code están activas, cada globo empieza con la carpeta del proyecto, como `[shop]`.
- **Haz clic en el globo de "¡Listo!" o "¡Claude te necesita!"** para traer al frente la terminal de esa sesión.
- **¿Dos o más terminales conectadas?** Haz clic derecho en Clawd y usa **¿Con qué terminal hablar?** para elegir una. Si no, habla con la más reciente.
- **Historial del chat:** en el cuadro de chat, ↑ y ↓ recuperan tus mensajes anteriores. **Historial del chat** en el menú muestra las últimas 10 respuestas. El historial se borra cuando Clawd se reinicia.
- **Icono en la bandeja:** un pequeño Clawd en el área de notificaciones de la barra de tareas. Haz clic para traer a Clawd al frente; clic derecho para el menú y **Devolver a Clawd a la esquina**. Windows 11 esconde los iconos nuevos detrás de la flecha **^** al principio. Para tener a Clawd junto al reloj, arrastra su icono desde el panel **^** a la barra de tareas, o actívalo en **Configuración → Personalización → Barra de tareas → Otros iconos de la bandeja del sistema** (aparece como **Clawd** si está instalado, o **Electron** si lo ejecutas desde el código).
- **Ver tu uso:** haz clic en Clawd y escribe `uso` (o algo como "¿cuánto uso llevo?"). Te muestra cuánto de tu plan de Claude llevas en esta sesión y esta semana, y cuándo se reinicia cada uno (el `/usage` de Claude Code, así que no cuesta nada).
- **Actualizaciones:** Configuración → **Buscar actualizaciones**. Si lo instalaste, Clawd descarga el instalador más nuevo de Releases y se reinicia en la nueva versión (se mantienen los hooks y la configuración). Desde el código, ejecuta `git pull` y `npm install`, y se reinicia.
- **Agentes:** cuando Claude Code inicia agentes ayudantes, aparece un mini Clawd a la izquierda del grande, escribiendo en su laptop, por cada agente (hasta cuatro) y se va cuando ese agente termina.
- **Estado en Discord:** mientras Discord está abierto, tu perfil muestra **Jugando a Clawd** con su estado de ánimo (Programando, Pensando, ¡Pasaron las pruebas!…), su imagen y cuánto lleva la tarea. Nunca muestra nombres de archivos ni comandos. Desactívalo en Configuración → **Mostrar estado en Discord**.
- **Arrastra** a Clawd para moverlo; recuerda el lugar. **Haz clic derecho** en él para ver el menú, **Configuración…** (idioma: inglés o español, tamaño, narración, preguntas de permisos, siempre visible, iniciar con Windows) y salir.

## Cómo funciona

| Archivo | Función |
|---|---|
| `main.js` | Ventana superpuesta de Electron y un puente local en `127.0.0.1:3939`. Rechaza las peticiones de navegadores. |
| `clawd.html` | Dibuja y anima a Clawd y asigna los eventos de Claude Code a estados de ánimo. |
| `hook.js` | El hook de Claude Code. Envía cada evento al puente y nunca bloquea a Claude. |
| `approve.js` | El hook de permisos. Espera hasta 25 segundos tu clic en Clawd y luego deja que Claude pregunte en la terminal. |
| `lib.js` | Los textos de Clawd y la lógica compartida por la ventana y los hooks. |
| `discord.js` | Estado en Discord, enviado directamente a la app de Discord en tu PC |
| `test/` | Pruebas automáticas: ejecuta `npm test`. |
| `channel.js` | Servidor de canal MCP que usa `claude-clawd` para llevar el chat a la sesión. |
| `install-hooks.js` | Añade o quita los hooks en `~/.claude/settings.json` (guarda una copia de seguridad) y crea `claude-clawd`. |
| `extract-sprites.js` | Extrae los sprites, como se describe arriba. Clawd lo ejecuta con `--if-changed` en cada inicio. |
| `settings.html` | La ventana de configuración. |
| `render-moods.js` | Genera las imágenes de los estados de ánimo en `docs/` a partir de `sprites.json`. |
| `make-shortcut.js` | Crea un icono de Clawd saludando y un acceso directo en el escritorio que lo abre. |

## Desinstalación

```sh
npm run hooks:uninstall
```

Para la copia del código: esto quita los hooks y el comando `claude-clawd`. Tus otros hooks no se tocan. (¿Lo instalaste? Desinstálalo desde **Configuración → Aplicaciones**.)

---

Código bajo la [licencia MIT](LICENSE). Sin afiliación con Anthropic. Clawd y Claude pertenecen a Anthropic; la licencia no cubre las imágenes de `docs/` ni los sprites extraídos.
