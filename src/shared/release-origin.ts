/** The release publisher is part of the immutable package identity, not a runtime setting. */
import metadata from '../../package.json';

export const RELEASE_REPOSITORY = metadata.releaseRepository;
export const RELEASE_ROOT = `https://github.com/${RELEASE_REPOSITORY}/releases`;
