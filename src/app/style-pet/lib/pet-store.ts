import { NEW_PET, restorePet, type Pet } from "./pet";

const STORAGE_KEY = "style-pet-progress-v1";

export const serializePet = (pet: Pet) =>
  JSON.stringify({ version: 1, ...pet }, null, 2);

function load(): Pet {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return restorePet(saved) ?? NEW_PET;
  } catch {
    // Blocked or damaged storage means a new pet.
    return NEW_PET;
  }
}

const listeners = new Set<() => void>();
let current: Pet | undefined;

/** Kept outside React, so the server can render without the saved pet. */
export const petStore = {
  subscribe(listener: () => void) {
    const reload = () => {
      current = undefined;
      listener();
    };
    listeners.add(listener);
    // Another tab looked after the pet.
    window.addEventListener("storage", reload);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", reload);
    };
  },
  get: () => (current ??= load()),
  update(change: Partial<Pet>) {
    current = { ...petStore.get(), ...change };
    try {
      localStorage.setItem(STORAGE_KEY, serializePet(current));
    } catch {
      // Storage can be full or blocked. The pet lives until a reload.
    }
    listeners.forEach((listener) => listener());
  },
};
