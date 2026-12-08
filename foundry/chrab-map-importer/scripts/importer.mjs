/**
 * Chrab Map Importer: adds an "Import Chrab Map" button to the Scenes tab. It reads a .chrabmap
 * file made by Chrab Map Maker, uploads the map image, and creates a scene with the exact walls
 * and lights from the file.
 *
 * Pure data work is in scene-builder.mjs; this file is the Foundry-facing part.
 */
import { buildSceneData, describeMap, imageStem, validateMap } from "./scene-builder.mjs";

const MODULE_ID = "chrab-map-importer";
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

Hooks.once("init", () => {
  // Remembers the last folder and padding used.
  game.settings.register(MODULE_ID, "lastSettings", {
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });
});

Hooks.on("renderSceneDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const footer = root?.querySelector(".directory-footer");
  if (!footer || footer.querySelector(".chrab-map-import")) return;

  const button = document.createElement("button");
  button.type = "button";
  button.classList.add("chrab-map-import");
  button.innerHTML = "<i class='fa-solid fa-map'></i> Import Chrab Map";
  button.addEventListener("click", () => new ChrabMapImporter().render({ force: true }));
  footer.append(button);
});

/** Reads and validates a .chrabmap file. */
async function readMap(file) {
  let map;
  try {
    map = JSON.parse(await file.text());
  } catch (e) {
    throw new Error("That file is not valid JSON, so it is not a Chrab map.");
  }
  validateMap(map);
  return map;
}

/** Creates each missing folder in `path` (relative to the User Data folder). */
async function ensureFolder(FilePicker, path) {
  let current = "";
  for (const part of path.split("/").filter(Boolean)) {
    const parent = current;
    current = parent ? `${parent}/${part}` : part;
    try {
      const listing = await FilePicker.browse("data", parent);
      if (listing.dirs.some(d => decodeURIComponent(d).split("/").pop() === part)) continue;
      await FilePicker.createDirectory("data", current);
    } catch (e) {
      // If the folder cannot be made, the upload below reports the problem.
    }
  }
}

/** Uploads the map image from the file and returns its path in Foundry's data. */
async function uploadImage(map, sceneName, path) {
  const FilePicker = foundry.applications.apps.FilePicker.implementation;
  await ensureFolder(FilePicker, path);
  const bytes = Uint8Array.from(atob(map.image), c => c.charCodeAt(0));
  // A changing name stops the browser showing an older, cached copy after a re-import.
  const fileName = `${imageStem(sceneName)}-${Date.now().toString(36)}.png`;
  const file = new File([bytes], fileName, { type: "image/png" });
  const response = await FilePicker.upload("data", path, file, {}, { notify: false });
  if (!response?.path) {
    throw new Error("The image upload failed. Check that the upload folder is inside your User Data folder.");
  }
  return response.path;
}

/** Builds the scene (shifting walls and lights by the scene's padding offset) and creates it. */
async function createScene(map, { name, imageSrc, padding }) {
  // Foundry works out the padding offset from the scene's size, so ask it with an empty scene first.
  const empty = { ...buildSceneData(map, { name, imageSrc, padding }), walls: [], lights: [] };
  const dims = new Scene(foundry.utils.deepClone(empty)).getDimensions();
  const data = buildSceneData(map, { name, imageSrc, padding, offset: { x: dims.sceneX, y: dims.sceneY } });
  const scene = await Scene.create(data);
  try {
    const thumb = await scene.createThumbnail();
    await scene.update({ thumb: thumb.thumb });
  } catch (e) {
    console.warn(`${MODULE_ID} | could not create a thumbnail`, e);
  }
  return scene;
}

class ChrabMapImporter extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: MODULE_ID,
    tag: "form",
    classes: ["standard-form"],
    window: { title: "Chrab Map Importer", resizable: false },
    position: { width: 480 },
    form: {
      handler: this._onSubmit,
      closeOnSubmit: false,
      submitOnChange: false
    }
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/importer.hbs` },
    footer: { template: "templates/generic/form-footer.hbs" }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const saved = game.settings.get(MODULE_ID, "lastSettings");
    context.path = saved.path ?? `worlds/${game.world.id}/chrab-maps`;
    context.padding = saved.padding ?? 0.25;
    context.buttons = [{ type: "submit", label: "Import", icon: "fa-solid fa-download" }];
    return context;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const input = this.element.querySelector("[name=mapFile]");
    input.addEventListener("change", () => this._previewFile(input.files[0]));
  }

  /** Shows what is in the chosen file, or why it can't be used, as soon as it is picked. */
  async _previewFile(file) {
    const info = this.element.querySelector(".chrab-info");
    const nameInput = this.element.querySelector("[name=sceneName]");
    info.classList.remove("error");
    info.textContent = "";
    if (!file) return;
    try {
      const map = await readMap(file);
      info.textContent = describeMap(map);
      if (!nameInput.value) nameInput.value = map.name ?? "";
    } catch (e) {
      info.classList.add("error");
      info.textContent = e.message;
    }
  }

  static async _onSubmit(event, form, formData) {
    const file = this.element.querySelector("[name=mapFile]").files[0];
    if (!file) return ui.notifications.error("Choose a .chrabmap file first.");

    let map;
    try {
      map = await readMap(file);
    } catch (e) {
      return ui.notifications.error(e.message);
    }

    const path = String(formData.object.path ?? "").trim().replace(/^\/+|\/+$/g, "");
    const padding = Number(formData.object.padding ?? 0.25);
    const name = String(formData.object.sceneName ?? "").trim() || map.name || "Chrab Map";

    const submit = form.querySelector("button[type=submit]");
    submit?.setAttribute("disabled", "");
    try {
      const imageSrc = await uploadImage(map, name, path);
      await game.settings.set(MODULE_ID, "lastSettings", { path, padding });
      const scene = await createScene(map, { name, imageSrc, padding });
      ui.notifications.info(`Imported "${scene.name}": ${describeMap(map)}.`);
      this.close();
    } catch (e) {
      console.error(`${MODULE_ID} |`, e);
      ui.notifications.error(`Chrab Map Importer: ${e.message}`);
      submit?.removeAttribute("disabled");
    }
  }
}
