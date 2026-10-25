// Process boundary is intentional: never import the project's sharp in this process.
import { AssetPack } from '@assetpack/core';
import { texturePacker } from '@assetpack/core/texture-packer';
const [entry, output] = process.argv.slice(2);
if (!entry || !output) throw new Error('Expected input and output directories');
const pack = new AssetPack({ entry, output, cache: false, strict: true, logLevel: 'error',
  pipes: [texturePacker({ texturePacker: { allowRotation: false, allowTrim: false, padding: 2, width: 256, height: 256 },
    resolutionOptions: { resolutions: { default: 1 }, maximumTextureSize: 256 } })] });
try { await pack.run(); } finally { pack.stop(); }
