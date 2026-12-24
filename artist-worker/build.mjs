// Reproduce the Quick Edit release with esbuild 0.28.2 and jose 5.10.0.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'

const license=readFileSync('email-worker/node_modules/jose/LICENSE.md','utf8').trimEnd()
let bundle=execFileSync(process.env.ESBUILD||'esbuild',[
 'artist-worker/worker.mjs','--bundle','--platform=browser','--format=esm','--charset=utf8',
 '--banner:js=/*! '+license+' */'
],{encoding:'utf8'}).trimEnd()

// Cloudflare checks the generated JavaScript against browser type definitions.
// Narrow optional Node APIs and make the Web Crypto overload unambiguous.
// Match the complete known fragments and stop if a dependency update changes them.
function replaceOnce(from,to){
 const parts=bundle.split(from)
 if(parts.length!==2)throw Error('Review the updated jose bundle before deploying')
 bundle=parts.join(to)
}
replaceOnce('    Error.captureStackTrace?.(this, this.constructor);',`    if ("captureStackTrace" in Error && typeof Error.captureStackTrace === "function") {
      Error.captureStackTrace(this, this.constructor);
    }`)
replaceOnce(`  const rest = [
    algorithm,
    jwk.ext ?? false,
    jwk.key_ops ?? keyUsages
  ];
  const keyData = { ...jwk };
  delete keyData.alg;
  delete keyData.use;
  return webcrypto_default.subtle.importKey("jwk", keyData, ...rest);`,`  const keyData = { ...jwk };
  delete keyData.alg;
  delete keyData.use;
  return webcrypto_default.subtle.importKey(
    "jwk", keyData, algorithm, jwk.ext ?? false, jwk.key_ops ?? keyUsages
  );`)
writeFileSync('artist-worker/dashboard.js',bundle)
