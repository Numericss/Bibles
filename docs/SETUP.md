# Setup guide: Windows, macOS and Ubuntu

Takes about five minutes. You need [OBS Studio](https://obsproject.com/) and nothing else. On Ubuntu, install OBS as shown in step 2.

> The Windows and Ubuntu scripts are new and have not been run on a real Windows or Ubuntu computer yet. If something fails, note the message in the window.

## Step 1: Download

1. Open <https://github.com/Numericss/Bibles>.
2. Click **Code**, then **Download ZIP**.
3. Unzip it:
   - **Windows:** right-click the ZIP and choose **Extract All**. Do not run anything from inside the ZIP.
   - **macOS:** double-click the ZIP.
   - **Ubuntu:** right-click the ZIP and choose **Extract**.
4. Move the folder somewhere you will find it, such as **Documents**.

## Step 2: Install

### Windows 10 or 11

1. Open the folder.
2. Double-click **`Install to OBS (Windows).bat`**.
3. If you see "Windows protected your PC", click **More info**, then **Run anyway**.
4. Wait for the list of addresses, then press any key to close the window.

No administrator rights are needed. The server starts by itself each time you sign in.

### macOS

1. Open the folder.
2. Double-click **`Install to OBS.command`**.
3. If macOS blocks it, open **System Settings > Privacy & Security**, scroll down and click **Open Anyway**. Then double-click the file again.
4. Wait for the list of addresses.

The server starts by itself each time you sign in.

### Ubuntu

1. Install OBS from the OBS team, not the Ubuntu app store version, so that the **Browser** source is included. Open **Terminal** and run:

   ```bash
   sudo add-apt-repository ppa:obsproject/obs-studio
   sudo apt update
   sudo apt install obs-studio
   ```

2. Open the project folder, right-click an empty space and choose **Open in Terminal**.
3. Run (without `sudo`):

   ```bash
   bash install-ubuntu.sh
   ```

4. Wait for the list of addresses.

The server starts by itself each time you sign in. It uses Python, which Ubuntu already has.

## Step 3: Add the overlay to OBS

This is what your viewers see. It is the same on all three systems.

1. In the **Sources** box, click **+** and choose **Browser**.
2. Name it `Bible Text` and click **OK**.
3. Leave **Local file** unchecked.
4. In **URL**, paste:

   ```text
   http://127.0.0.1:8765/obs-bible-search/overlay.html
   ```

5. Set **Width** `1920` and **Height** `1080` (or your canvas size), then click **OK**.
6. Keep `Bible Text` above your camera and background in the Sources list.

## Step 4: Add the search dock to OBS

This is your control panel.

1. In the menu, choose **Docks > Custom Browser Docks**.
2. In **Dock Name**, type `Bible`.
3. In **URL**, paste:

   ```text
   http://127.0.0.1:8765/obs-bible-search/index.html
   ```

4. Click **Apply**, then drag the new dock to the side of the OBS window.

## Step 5: Show your first verse

1. Choose a Bible at the top of the dock.
2. Type `john 3 16`.
3. Press **Enter**. The verse appears on screen.
4. Press **Esc** to hide it.

![Search dock](images/search-dock.png)

## Prefer the original dock?

It has saved verse lists and more themes. Use these two addresses instead. Always use a dock and overlay from the same pair.

```text
http://127.0.0.1:8765/obs-bible-plugin-dock/index.html       (dock)
http://127.0.0.1:8765/obs-bible-plugin-browser/index.html    (Browser source)
```

## If something goes wrong

| Problem | Windows | macOS |
| --- | --- | --- |
| Dock or overlay is blank | Double-click `Start OBS Bible Server (Windows).bat` and keep its window open | Double-click `Start OBS Bible Server.command` |
| Verse does not appear | Check that both addresses come from the same pair, and use the dock inside OBS | Same |
| Server does not start | Another program may use port 8765, see below | Same |

After fixing the server, right-click the dock and choose refresh (or restart OBS).

**Ubuntu**

| Problem | Fix |
| --- | --- |
| Dock or overlay is blank | `systemctl --user restart obs-bible-server` |
| Server does not start | `journalctl --user -u obs-bible-server` shows why |
| No **Custom Browser Docks** menu | Wayland can hide it. Start OBS with `QT_QPA_PLATFORM=xcb obs` |
| No **Browser** source | Reinstall OBS as shown in step 2 |

## Use a different port

Replace `8765` in both OBS addresses with the new number.

**Windows** (Command Prompt, in the project folder):

```bat
set OBS_BIBLE_PORT=8766
"Install to OBS (Windows).bat"
```

**macOS** (Terminal, in the project folder):

```zsh
OBS_BIBLE_PORT=8766 zsh "Install to OBS.command"
```

**Ubuntu** (Terminal, in the project folder):

```bash
OBS_BIBLE_PORT=8766 bash install-ubuntu.sh
```

## Update

Download the ZIP again and run the installer again.

## Uninstall

- **Windows:** double-click `Uninstall (Windows).bat`.
- **macOS:** double-click `Uninstall.command`.

- **Ubuntu:** in the project folder, run `bash uninstall-ubuntu.sh`.

Then delete the source and the dock in OBS.
