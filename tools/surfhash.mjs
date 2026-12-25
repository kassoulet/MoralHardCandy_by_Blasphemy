// surfHash(surface): sha1 of the 512x256 pixels of a Uint32Array surface, the unused fourth byte cleared (used by re/rc/ratehash.mjs and tools/portrate.mjs)
import { createHash } from 'crypto';
const tmp = new Uint32Array(512 * 256);
export const surfHash = s => { for (let i = 0; i < tmp.length; i++) tmp[i] = s[i] & 0xffffff; return createHash('sha1').update(new Uint8Array(tmp.buffer)).digest('hex'); };
