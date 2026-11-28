import type { ServerEvents } from "../server";
import { app } from "electron";
import fs from "fs/promises";
import path from "path";

export const configDir = () =>
  path.join(app.getPath("userData"), "apt-lite-data");

// Config of the original Exiled Exchange 2, read once to import settings.
// It is never written, so the original app keeps working with its own config.
// This app's own data lives in its own folder (named after the package).
const upstreamConfig = () =>
  path.join(
    app.getPath("appData"),
    "exiled-exchange-2",
    "apt-data",
    "config.json",
  );

export class ConfigStore {
  private isTmpFile = false;
  private cfgPath = path.join(configDir(), "config.json");

  constructor(server: ServerEvents) {
    server.onEventAnyClient("CLIENT->MAIN::save-config", (cfg) => {
      this.save(cfg.contents, cfg.isTemporary);
      server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::config-changed",
        payload: { contents: cfg.contents },
      });
    });
  }

  async load(): Promise<string | null> {
    for (const file of [this.cfgPath, upstreamConfig()]) {
      try {
        return await fs.readFile(file, "utf8");
      } catch {}
    }
    return null;
  }

  private async save(contents: string, tmp: boolean) {
    if (process.env.VITE_DEV_SERVER_URL) return;

    if (tmp && !this.isTmpFile) {
      this.cfgPath += ".tmp";
      this.isTmpFile = true;
    }
    try {
      await fs.mkdir(path.dirname(this.cfgPath), { recursive: true });
      await fs.writeFile(this.cfgPath, contents);
    } catch {
      app.exit(1);
    }
  }
}
