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
| <img src="docs/clawd-working.png" width="120" alt="Clawd trabajando"> | **Trabajando** | envía un ayudante, otras herramientas |
| <img src="docs/clawd-waiting.png" width="120" alt="Clawd esperando"> | **Esperando** | Claude te necesita |
| <img src="docs/clawd-happy.png" width="120" alt="Clawd feliz"> | **Feliz** | tarea terminada |
| <img src="docs/clawd-sad.png" width="120" alt="Clawd triste"> | **Triste** | una herramienta falló |
| <img src="docs/clawd-sleeping.png" width="120" alt="Clawd durmiendo"> | **Durmiendo** | nada en 3 minutos; haz clic para despertarlo |
| <img src="docs/clawd-party.png" width="120" alt="Clawd bailando breakdance"> | **Fiesta** | terminó una tarea que tardó más de 2 minutos |

## Requisitos

- Windows 10 u 11
- [Node.js](https://nodejs.org) 20 o más reciente
- [Claude Code](https://code.claude.com)
- La [app de escritorio de Claude](https://claude.ai/download). Los sprites de Clawd se leen de ella (ver abajo).

## Instalación

```sh
git clone https://github.com/NathanProjectss/clawd-desktop
cd clawd-desktop
npm install
npm run sprites        # obtiene los sprites de Clawd de tu app de escritorio de Claude
npm run hooks:install  # permite que Claude Code le diga a Clawd lo que está haciendo
npm run shortcut       # opcional: un icono de Clawd en tu escritorio para abrirlo
npm start
```

## Cómo obtener los sprites

Aparte de las imágenes de muestra de arriba, este repositorio no incluye el arte de Clawd. Pertenece a Anthropic y viene dentro de la app de escritorio de Claude, así que lo extraes de tu propia instalación:

1. Instala la [app de escritorio de Claude](https://claude.ai/download), ya sea la versión de Microsoft Store o el instalador normal. Ábrela una vez.
2. En esta carpeta, ejecuta:

   ```sh
   npm run sprites
   ```

   Esto encuentra la app (con `Get-AppxPackage Claude`, o en `%LOCALAPPDATA%\AnthropicClaude`), lee su archivo `app.asar` y decodifica las animaciones de Clawd en `sprites.json`. No necesita herramientas adicionales.
3. Debería mostrar `Saved 25 Clawd animations to sprites.json`.

Si Claude se actualiza y Clawd se ve raro, vuelve a ejecutar `npm run sprites`. Si no encuentra la app, comprueba que la app de escritorio de Claude esté instalada para tu usuario de Windows. `sprites.json` está en `.gitignore`, así que no lo subas al repositorio.

## Uso

- **Narración:** funciona con cualquier sesión normal de `claude` una vez instalados los hooks.
- **Chat:** inicia Claude Code con `claude-clawd` en lugar de `claude`, en la carpeta de tu proyecto, o haz clic derecho en Clawd y elige **Ejecutar claude-clawd**. Luego haz clic en Clawd, escribe y pulsa Enter. Tu mensaje llega a esa sesión de la terminal y la respuesta de Claude aparece en el globo de diálogo de Clawd. `hooks:install` crea el comando `claude-clawd`. Usa los [canales](https://code.claude.com/docs/en/channels) de Claude Code, que están en vista previa, así que verás un aviso de canales de desarrollo al iniciarlo.
- **Haz clic en el globo de "¡Listo!" o "¡Claude te necesita!"** para traer al frente la terminal de esa sesión.
- **¿Dos o más terminales conectadas?** Haz clic derecho en Clawd y usa **¿Con qué terminal hablar?** para elegir una. Si no, habla con la más reciente.
- **Arrastra** a Clawd para moverlo; recuerda el lugar. **Haz clic derecho** en él para ver el menú, **Configuración…** (idioma: inglés o español, tamaño, narración, siempre visible, iniciar con Windows) y salir.

## Cómo funciona

| Archivo | Función |
|---|---|
| `main.js` | Ventana superpuesta de Electron y un puente local en `127.0.0.1:3939`. Rechaza las peticiones de navegadores. |
| `clawd.html` | Dibuja y anima a Clawd y asigna los eventos de Claude Code a estados de ánimo. |
| `hook.js` | El hook de Claude Code. Envía cada evento al puente y nunca bloquea a Claude. |
| `channel.js` | Servidor de canal MCP que usa `claude-clawd` para llevar el chat a la sesión. |
| `install-hooks.js` | Añade o quita los hooks en `~/.claude/settings.json` (guarda una copia de seguridad) y crea `claude-clawd`. |
| `extract-sprites.js` | Extrae los sprites, como se describe arriba. |
| `settings.html` | La ventana de configuración. |
| `render-moods.js` | Genera las imágenes de los estados de ánimo en `docs/` a partir de `sprites.json`. |
| `make-shortcut.js` | Crea un icono de Clawd saludando y un acceso directo en el escritorio que lo abre. |

## Desinstalación

```sh
npm run hooks:uninstall
```

Esto quita los hooks y el comando `claude-clawd`. Tus otros hooks no se tocan.

---

Código bajo la [licencia MIT](LICENSE). Sin afiliación con Anthropic. Clawd y Claude pertenecen a Anthropic; la licencia no cubre las imágenes de `docs/` ni los sprites extraídos.
