# OBS Bible Plugin for macOS, Windows and Ubuntu

Show Bible verses on your stream. You search in a dock inside OBS, pick a verse, and it appears on screen as an overlay. A small local server on `127.0.0.1:8765` connects the two, so everything stays on your computer and no generator app is needed.

**New here? Follow the [step-by-step setup guide for Windows, macOS and Ubuntu](docs/SETUP.md).** The details below describe macOS.

![OBS layout with the verse overlay and the Bible dock](docs/images/obs-layout.png)

*Illustration of the OBS layout, assembled from real screenshots. The overlay is transparent in OBS; the blue backdrop stands in for your own background.*

**Requirements:** OBS Studio with browser sources. macOS uses its system Ruby; Windows uses its built-in PowerShell; Ubuntu uses its built-in Python (the Windows and Ubuntu scripts are not yet tested on those systems).

## Quick start

1. Double-click `Install to OBS.command`. It copies the plugin to `~/Library/Application Support/obs-studio/obs-bible-plugin`, starts a local server, and prints two URLs.
2. In OBS, add a **Browser** source named `Bible Text`. Leave **Local file** unchecked, set the size to your canvas (for example `1920 x 1080`), and paste:

   ```text
   http://127.0.0.1:8765/obs-bible-plugin-browser/index.html
   ```

3. Go to **Docks > Custom Browser Docks**, add a dock named `Bible`, and paste:

   ```text
   http://127.0.0.1:8765/obs-bible-plugin-dock/index.html
   ```

> **Use the dock inside OBS.** The installer also opens the dock in your web browser. That copy is fine for a preview, but it cannot control the OBS overlay, because the two pages only talk to each other inside the same browser.

## Faster search dock

`obs-bible-search/` is a second dock and overlay with readable source. It loads one Bible at a time, so it opens quickly. Add it the same way as above, using these two URLs together:

```text
http://127.0.0.1:8765/obs-bible-search/index.html      (dock)
http://127.0.0.1:8765/obs-bible-search/overlay.html    (Browser source)
```

![New search dock](docs/images/search-dock.png)

| Type this | You get |
| --- | --- |
| `jn 3 16`, `juan 3:16-18`, `1co13`, `II Tim 2:15` | That passage, with English or Spanish book names |
| `jhon 3:16` | Small typos in book names are forgiven |
| `god so loved` | Verses containing all the words, the exact phrase first |
| `"love one another"` | That exact phrase |
| `jesus lloro` | Accents are ignored |

`Enter` shows the highlighted verse, `Up`/`Down` move through results, `Left`/`Right` step through verses (when the search box is empty or not focused), `Esc` clears the screen, and `Shift`+click shows a range of up to 6 verses. It uses its own simple theme; the themes and verse lists of the original dock are not in it.

## Example: put John 3:16 on screen

| Step | What you do | What you see |
| --- | --- | --- |
| 1 | In **Search**, pick `KJV`, type `John 3:16`, press Enter | ![Search panel with KJV and John 3:16](docs/images/dock-search.png) |
| 2 | Click the verse | ![Selected verse in the dock](docs/images/dock-live.png) |
| 3 | The overlay shows it | ![Lower-third overlay showing John 3:16](docs/images/overlay.png) |

The eye button in the dock toolbar hides the text again.

## How it works

![How the server, dock and overlay connect](docs/images/how-it-works.svg)

The server only delivers files. Verses travel from the dock to the overlay through `BroadcastChannel`, which requires both pages to use the **same address and port**.

![Steps from typing a reference to the verse on screen](docs/images/verse-flow.svg)

This shows the search dock. The original dock works the same way, but loads all 21 Bibles when it opens.

### Where the Bible files come from

![Where the Bible files come from](docs/images/bible-sources.svg)

To rebuild and reinstall, double-click `Rebuild Bibles.command`.

## Keyboard shortcuts

Shortcuts work only while the dock has focus. You can change them in **Settings**.

| Action | Default |
| --- | --- |
| Search, Bible, List, Theme, Settings | `Ctrl+1` to `Ctrl+5` |
| Quick show or hide | `Ctrl+.` |
| Hide or refresh | `Ctrl+/` |
| Previous or next chapter | `Ctrl+Left` / `Ctrl+Right` |
| Previous or next list item | `Ctrl+Alt+Left` / `Ctrl+Alt+Right` |
| Add to list | `Ctrl+=` |
| Change verse range | `Ctrl+-` |

## Themes

Pick a theme in the **Theme** tab. `Default: Dark`, `Default: Light`, `For Ukraine` and `Parchment` are listed as free. Others, including the purple banner `Bookmark: Purple`, are listed under **Coffee Version Themes**, the dock's paid tier.

## Included Bibles

| Language | Bibles (abbreviation shown in the dock) |
| --- | --- |
| English | KJV, King James 2000 (KJ2000), Modern King James (MKJV), Easy To Read (ERV), International Standard (BISV, **New Testament only**) |
| Spanish | Reina-Valera 1960 (RV1), Reina-Valera Antigua (RVA), Nueva Versión Internacional (NVNI), Nueva Traducción Viviente (NTNVN), Traducción en Lenguaje Actual (TNELA), La Biblia de Las Américas (LBLA), Las Sagradas Escrituras (LSE), Dios Habla Hoy (DHH), Palabra de Dios para Todos (PDT), Jerusalén (BJ), Nueva de Jerusalén (NBJ), Latinoamericana 95 (BLA95), Lenguaje Sencillo (BLS, **New Testament only**) |
| Spanish, identical text | Latinoamericana de Hoy (BLH), Nueva Latinoamericana de Hoy (NBLH), Nueva Biblia de los Hispanos (NBDLH) |

Many of these translations are protected by copyright. Check that you have permission before streaming or redistributing them.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Dock or overlay is blank | Double-click `Start OBS Bible Server.command` |
| Verse does not appear on screen | Use the dock inside OBS, and the same address and port for both URLs |
| "Only one dock can be open at a time" | Close the other dock tab or window |
| Installer reports a failed start | Read `server.err.log` in the installed plugin folder. Another app may hold the port |
| `cannot load such file -- webrick` | A newer Ruby is first on your `PATH`. Run `gem install webrick`, or put `/usr/bin` first |
| macOS blocks a script | Right-click it and choose **Open**, or run `chmod +x *.command tools/*.rb` |

### Use another port

```zsh
OBS_BIBLE_PORT=8766 zsh "Install to OBS.command"
```

Use the printed URLs for **both** the dock and the overlay. The port is saved in the launch agent. Pass the same variable when running the Open or Start helpers from Terminal; double-clicking them uses `8765`. Invalid ports fail with an explanation.

### Uninstall

Double-click `Uninstall.command`. Then remove the source and dock in OBS.

## Development

```text
obs-bible-plugin-dock/     compiled React dock and Bible data
obs-bible-plugin-browser/  overlay page (obfuscated JavaScript)
obs-bible-search/          search dock, engine and overlay (readable source)
source-bibles/             OpenLP and SQLite inputs
tools/                     server, installer and Bible builder (Ruby)
tools/windows/             server and installer for Windows (PowerShell)
tools/linux/               server for Ubuntu (Python); installer is install-ubuntu.sh
tests/                     server and search tests
docs/                      setup guide, improvement notes and images
```

```zsh
ruby tests/server_test.rb
node --test tests/engine_test.js   # search engine, needs Node
python3 tests/linux_server_test.py # Ubuntu server
```

The server tests start temporary loopback servers and do not install or change the launch agent. They cover readiness, routing, allowed files and invalid ports. The search tests cover references, typos, word and phrase search, and every bundled Bible.

The original dock and overlay are shipped as compiled bundles. Changing them in a maintainable way needs the original frontend sources; `obs-bible-search/` can be edited directly. See [planned improvements](docs/IMPROVEMENTS.md).

The dock is © [Firstfruits Studio](https://firstfruitsstudio.com).
