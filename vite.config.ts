import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {officeShellPlugin} from './scripts/office-shell-build.ts';
export default defineConfig({plugins:[react(),officeShellPlugin()], server:{host:'127.0.0.1',hmr:{host:'127.0.0.1'}}, build:{outDir:'dist',rollupOptions:{input:{main:'index.html',layoutEditor:'layout-editor.html',assetLab:'asset-lab.html',designProof:'design-proof.html',mobileProof:'mobile-proof.html',officeProposal:'office-proposal.html'}}}});
