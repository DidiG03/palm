import { app, BrowserWindow, ipcMain, Menu, session } from "electron";
import { join } from "node:path";

import { parsePerformBody } from "../src/lib/guard";
import { createLimiter } from "../src/lib/rate-limit";
import { runAction } from "../src/lib/run-action";
import { serveStatic } from "./static";

// This environment has no desktop bus and a blocklisted GPU. Chromium reports both
// as errors even though the window still opens. On a Mac those paths are unused.
if (process.platform === "linux") {
  app.commandLine.appendSwitch("log-level", "3");
  app.disableHardwareAcceleration();
}

const allowPerform = createLimiter(8, 2000);
let windowRef: BrowserWindow | null = null;

app.setName("Palm");

function createWindow(url: string) {
  const mac = process.platform === "darwin";
  const win = new BrowserWindow({
    width: 1120,
    height: 840,
    minWidth: 860,
    minHeight: 640,
    show: false,
    backgroundColor: "#221910",
    title: "Palm",
    autoHideMenuBar: true,
    titleBarStyle: mac ? "hiddenInset" : "default",
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  windowRef = win;
  win.on("closed", () => {
    if (windowRef === win) {
      windowRef = null;
    }
  });
  win.once("ready-to-show", () => {
    win.show();
  });
  void win.loadURL(url);
}

function ownWindow(senderId: number) {
  return windowRef != null && !windowRef.isDestroyed() && windowRef.webContents.id === senderId;
}

if (!app.requestSingleInstanceLock()) {
  console.error("Palm is already open.");
  app.exit(0);
} else {
  app.on("second-instance", () => {
    const win = windowRef;
    if (!win || win.isDestroyed()) {
      return;
    }
    if (win.isMinimized()) {
      win.restore();
    }
    win.focus();
  });

  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
      callback(permission === "media");
    });

    if (process.platform === "darwin") {
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          {
            label: "Palm",
            submenu: [{ role: "about" }, { type: "separator" }, { role: "hide" }, { role: "quit" }],
          },
          { role: "editMenu" },
          { role: "windowMenu" },
        ]),
      );
    }

    const devUrl = process.env.PALM_DEV_URL;
    const url = devUrl ?? (await serveStatic(join(__dirname, "../dist"))).url;
    createWindow(url);
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}

ipcMain.handle("palm:platform", (event) => {
  if (!ownWindow(event.sender.id)) {
    return { mac: false };
  }
  return { mac: process.platform === "darwin" };
});

ipcMain.handle("palm:perform", async (event, body: unknown) => {
  if (!ownWindow(event.sender.id)) {
    return { ok: false, simulated: false, message: "Palm refused that request." };
  }
  if (!allowPerform("app")) {
    return {
      ok: false,
      simulated: false,
      message: "Palm is pausing for a moment. Hold the pose again.",
    };
  }
  const parsed = parsePerformBody(body);
  if (!parsed) {
    return { ok: false, simulated: false, message: "Palm didn't recognize that action." };
  }
  return runAction(parsed.action, parsed.media);
});
