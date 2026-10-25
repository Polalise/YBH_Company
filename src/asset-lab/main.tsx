import React from 'react';
import { createRoot } from 'react-dom/client';
import { AssetLab } from './AssetLab.tsx';
import './asset-lab.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><AssetLab /></React.StrictMode>);
