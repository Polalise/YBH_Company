import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {designToolchainPlan} from './check-design-toolchain.mjs';

// Keep the original plan and its import graph independent of the Windows probes.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const [mode, scope, toolsFlag, tools, outputFlag, output] = args;
  if (args.length === 6 && mode === '--execute' && ['sxs', 'full'].includes(scope) &&
      toolsFlag === '--tools' && outputFlag === '--output' &&
      path.isAbsolute(tools) && path.isAbsolute(output)) {
    try {
      const {checkDesignSxs} = await import('./check-design-sxs.mjs');
      const report = await checkDesignSxs(tools, output, scope);
      console.log(JSON.stringify(report, null, 2));
      if (report.errors.length || (scope === 'full' && !report.fullToolchain)) process.exitCode = 1;
    } catch {
      console.error('{"error":"design-sxs-run-refused","hint":"Use separate existing local tool and output directories on Windows x64."}');
      process.exitCode = 1;
    }
  } else {
    try { console.log(JSON.stringify(designToolchainPlan(args), null, 2)); }
    catch {
      console.error('{"error":"design-toolchain-plan-arguments-refused","hint":"Use --plan or --execute <sxs|full> --tools <absolute> --output <absolute>."}');
      process.exitCode = 2;
    }
  }
}
