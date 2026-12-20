import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {visualBuildPlugin} from './scripts/visual-build-source.mjs';
import {officeShellPlugin} from './scripts/office-shell-build.ts';
import {devStaticBoundaryPlugin} from './server/dev-static-boundary.ts';
export default defineConfig({plugins:[devStaticBoundaryPlugin(),react(),visualBuildPlugin(),officeShellPlugin()], server:{host:'127.0.0.1',hmr:{host:'127.0.0.1'},fs:{strict:true,deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.office/**','**/config/**','**/output/**']}}, build:{outDir:'dist',rollupOptions:{input:{main:'index.html',syntheticDemo:'demo.html',layoutEditor:'layout-editor.html',assetLab:'asset-lab.html',designProof:'design-proof.html',mobileProof:'mobile-proof.html',officeProposal:'office-proposal.html'}}}});
