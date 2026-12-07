// The sections below the first screen (Materiais, the gallery and its water, the Hipercentro, the Comunicado,
// the finale), in their own chunk: the first visit downloads and runs less before the loader can leave, and these
// are started right after it (motion/setup.ts), in page order, top to bottom (each one's pins push the next).
import { startWater } from './water';
import { startCarga } from './carga';
import { startGallery } from './gallery';
import { startHiper } from './hiper';
import { startComunicado } from './comunicado';
import { startFinale } from './finale';

export function startLower() {
  startWater();
  startCarga();
  startGallery();
  startHiper();
  startComunicado();
  startFinale();
}
