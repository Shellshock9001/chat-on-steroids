/**
 * The Firefox add-on: the signed companion each release publishes beside the installers.
 *
 * Firefox installs only add-ons Mozilla signed. Releases attach the self-hosted ("unlisted")
 * signed package under one fixed name, and Setup opens exactly the one for this app's version, so
 * app and add-on start out on the same build. Firefox keeps it current through the update
 * manifest named in the add-on itself.
 */
export const FIREFOX_ADDON_ASSET = 'Chat-On-Steroids-Firefox.xpi';
import { RELEASE_ROOT } from './release-origin.js';
const RELEASES = `${RELEASE_ROOT}/download`;

export function firefoxAddonUrl(version: string): string {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Not a release version');
  return `${RELEASES}/v${version}/${FIREFOX_ADDON_ASSET}`;
}
