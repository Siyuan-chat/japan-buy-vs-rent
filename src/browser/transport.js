import {comparePlanning} from '../node/web-comparison.mjs';
export const browserMode = true;
export async function compare(request) {
  return comparePlanning(request);
}
