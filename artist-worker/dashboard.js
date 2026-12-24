/*! The MIT License (MIT)

Copyright (c) 2018 Filip Skokan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE. */

// artist-worker/usage.mjs
function billingMonth(now = /* @__PURE__ */ new Date()) {
  return now.toISOString().slice(0, 7);
}
async function monthlyUsage(db, month = billingMonth()) {
  const row = await db.prepare(`SELECT limit_micros AS 'limit',
  coalesce(micros,0) AS micros,coalesce(missing,0) AS missing
  FROM studio_budget LEFT JOIN studio_month ON month = ? WHERE id = 1`).bind(month).first();
  if (!row) throw Error("Missing budget");
  return { month, ...row };
}
async function recordUsage(db, amount, month = billingMonth()) {
  await db.prepare(`INSERT INTO studio_month(month,micros,missing) VALUES(?,?,?)
  ON CONFLICT(month) DO UPDATE SET micros=micros+excluded.micros, missing=missing+excluded.missing`).bind(month, amount ?? 0, amount === null ? 1 : 0).run();
}

// email-worker/node_modules/jose/dist/browser/runtime/webcrypto.js
var webcrypto_default = crypto;
var isCryptoKey = (key) => key instanceof CryptoKey;

// email-worker/node_modules/jose/dist/browser/lib/buffer_utils.js
var encoder = new TextEncoder();
var decoder = new TextDecoder();
var MAX_INT32 = 2 ** 32;
function concat(...buffers) {
  const size = buffers.reduce((acc, { length }) => acc + length, 0);
  const buf = new Uint8Array(size);
  let i = 0;
  for (const buffer of buffers) {
    buf.set(buffer, i);
    i += buffer.length;
  }
  return buf;
}

// email-worker/node_modules/jose/dist/browser/runtime/base64url.js
var decodeBase64 = (encoded) => {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};
var decode = (input) => {
  let encoded = input;
  if (encoded instanceof Uint8Array) {
    encoded = decoder.decode(encoded);
  }
  encoded = encoded.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  try {
    return decodeBase64(encoded);
  } catch {
    throw new TypeError("The input to be decoded is not correctly encoded.");
  }
};

// email-worker/node_modules/jose/dist/browser/util/errors.js
var JOSEError = class extends Error {
  constructor(message2, options) {
    super(message2, options);
    this.code = "ERR_JOSE_GENERIC";
    this.name = this.constructor.name;
    Error.captureStackTrace?.(this, this.constructor);
  }
};
JOSEError.code = "ERR_JOSE_GENERIC";
var JWTClaimValidationFailed = class extends JOSEError {
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } });
    this.code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
    this.claim = claim;
    this.reason = reason;
    this.payload = payload;
  }
};
JWTClaimValidationFailed.code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
var JWTExpired = class extends JOSEError {
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } });
    this.code = "ERR_JWT_EXPIRED";
    this.claim = claim;
    this.reason = reason;
    this.payload = payload;
  }
};
JWTExpired.code = "ERR_JWT_EXPIRED";
var JOSEAlgNotAllowed = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JOSE_ALG_NOT_ALLOWED";
  }
};
JOSEAlgNotAllowed.code = "ERR_JOSE_ALG_NOT_ALLOWED";
var JOSENotSupported = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JOSE_NOT_SUPPORTED";
  }
};
JOSENotSupported.code = "ERR_JOSE_NOT_SUPPORTED";
var JWEDecryptionFailed = class extends JOSEError {
  constructor(message2 = "decryption operation failed", options) {
    super(message2, options);
    this.code = "ERR_JWE_DECRYPTION_FAILED";
  }
};
JWEDecryptionFailed.code = "ERR_JWE_DECRYPTION_FAILED";
var JWEInvalid = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JWE_INVALID";
  }
};
JWEInvalid.code = "ERR_JWE_INVALID";
var JWSInvalid = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JWS_INVALID";
  }
};
JWSInvalid.code = "ERR_JWS_INVALID";
var JWTInvalid = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JWT_INVALID";
  }
};
JWTInvalid.code = "ERR_JWT_INVALID";
var JWKInvalid = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JWK_INVALID";
  }
};
JWKInvalid.code = "ERR_JWK_INVALID";
var JWKSInvalid = class extends JOSEError {
  constructor() {
    super(...arguments);
    this.code = "ERR_JWKS_INVALID";
  }
};
JWKSInvalid.code = "ERR_JWKS_INVALID";
var JWKSNoMatchingKey = class extends JOSEError {
  constructor(message2 = "no applicable key found in the JSON Web Key Set", options) {
    super(message2, options);
    this.code = "ERR_JWKS_NO_MATCHING_KEY";
  }
};
JWKSNoMatchingKey.code = "ERR_JWKS_NO_MATCHING_KEY";
var JWKSMultipleMatchingKeys = class extends JOSEError {
  constructor(message2 = "multiple matching keys found in the JSON Web Key Set", options) {
    super(message2, options);
    this.code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
  }
};
JWKSMultipleMatchingKeys.code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
var JWKSTimeout = class extends JOSEError {
  constructor(message2 = "request timed out", options) {
    super(message2, options);
    this.code = "ERR_JWKS_TIMEOUT";
  }
};
JWKSTimeout.code = "ERR_JWKS_TIMEOUT";
var JWSSignatureVerificationFailed = class extends JOSEError {
  constructor(message2 = "signature verification failed", options) {
    super(message2, options);
    this.code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
  }
};
JWSSignatureVerificationFailed.code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";

// email-worker/node_modules/jose/dist/browser/lib/crypto_key.js
function unusable(name, prop = "algorithm.name") {
  return new TypeError(`CryptoKey does not support this operation, its ${prop} must be ${name}`);
}
function isAlgorithm(algorithm, name) {
  return algorithm.name === name;
}
function getHashLength(hash) {
  return parseInt(hash.name.slice(4), 10);
}
function getNamedCurve(alg) {
  switch (alg) {
    case "ES256":
      return "P-256";
    case "ES384":
      return "P-384";
    case "ES512":
      return "P-521";
    default:
      throw new Error("unreachable");
  }
}
function checkUsage(key, usages) {
  if (usages.length && !usages.some((expected) => key.usages.includes(expected))) {
    let msg = "CryptoKey does not support this operation, its usages must include ";
    if (usages.length > 2) {
      const last = usages.pop();
      msg += `one of ${usages.join(", ")}, or ${last}.`;
    } else if (usages.length === 2) {
      msg += `one of ${usages[0]} or ${usages[1]}.`;
    } else {
      msg += `${usages[0]}.`;
    }
    throw new TypeError(msg);
  }
}
function checkSigCryptoKey(key, alg, ...usages) {
  switch (alg) {
    case "HS256":
    case "HS384":
    case "HS512": {
      if (!isAlgorithm(key.algorithm, "HMAC"))
        throw unusable("HMAC");
      const expected = parseInt(alg.slice(2), 10);
      const actual = getHashLength(key.algorithm.hash);
      if (actual !== expected)
        throw unusable(`SHA-${expected}`, "algorithm.hash");
      break;
    }
    case "RS256":
    case "RS384":
    case "RS512": {
      if (!isAlgorithm(key.algorithm, "RSASSA-PKCS1-v1_5"))
        throw unusable("RSASSA-PKCS1-v1_5");
      const expected = parseInt(alg.slice(2), 10);
      const actual = getHashLength(key.algorithm.hash);
      if (actual !== expected)
        throw unusable(`SHA-${expected}`, "algorithm.hash");
      break;
    }
    case "PS256":
    case "PS384":
    case "PS512": {
      if (!isAlgorithm(key.algorithm, "RSA-PSS"))
        throw unusable("RSA-PSS");
      const expected = parseInt(alg.slice(2), 10);
      const actual = getHashLength(key.algorithm.hash);
      if (actual !== expected)
        throw unusable(`SHA-${expected}`, "algorithm.hash");
      break;
    }
    case "EdDSA": {
      if (key.algorithm.name !== "Ed25519" && key.algorithm.name !== "Ed448") {
        throw unusable("Ed25519 or Ed448");
      }
      break;
    }
    case "Ed25519": {
      if (!isAlgorithm(key.algorithm, "Ed25519"))
        throw unusable("Ed25519");
      break;
    }
    case "ES256":
    case "ES384":
    case "ES512": {
      if (!isAlgorithm(key.algorithm, "ECDSA"))
        throw unusable("ECDSA");
      const expected = getNamedCurve(alg);
      const actual = key.algorithm.namedCurve;
      if (actual !== expected)
        throw unusable(expected, "algorithm.namedCurve");
      break;
    }
    default:
      throw new TypeError("CryptoKey does not support this operation");
  }
  checkUsage(key, usages);
}

// email-worker/node_modules/jose/dist/browser/lib/invalid_key_input.js
function message(msg, actual, ...types2) {
  types2 = types2.filter(Boolean);
  if (types2.length > 2) {
    const last = types2.pop();
    msg += `one of type ${types2.join(", ")}, or ${last}.`;
  } else if (types2.length === 2) {
    msg += `one of type ${types2[0]} or ${types2[1]}.`;
  } else {
    msg += `of type ${types2[0]}.`;
  }
  if (actual == null) {
    msg += ` Received ${actual}`;
  } else if (typeof actual === "function" && actual.name) {
    msg += ` Received function ${actual.name}`;
  } else if (typeof actual === "object" && actual != null) {
    if (actual.constructor?.name) {
      msg += ` Received an instance of ${actual.constructor.name}`;
    }
  }
  return msg;
}
var invalid_key_input_default = (actual, ...types2) => {
  return message("Key must be ", actual, ...types2);
};
function withAlg(alg, actual, ...types2) {
  return message(`Key for the ${alg} algorithm must be `, actual, ...types2);
}

// email-worker/node_modules/jose/dist/browser/runtime/is_key_like.js
var is_key_like_default = (key) => {
  if (isCryptoKey(key)) {
    return true;
  }
  return key?.[Symbol.toStringTag] === "KeyObject";
};
var types = ["CryptoKey"];

// email-worker/node_modules/jose/dist/browser/lib/is_disjoint.js
var isDisjoint = (...headers) => {
  const sources = headers.filter(Boolean);
  if (sources.length === 0 || sources.length === 1) {
    return true;
  }
  let acc;
  for (const header of sources) {
    const parameters = Object.keys(header);
    if (!acc || acc.size === 0) {
      acc = new Set(parameters);
      continue;
    }
    for (const parameter of parameters) {
      if (acc.has(parameter)) {
        return false;
      }
      acc.add(parameter);
    }
  }
  return true;
};
var is_disjoint_default = isDisjoint;

// email-worker/node_modules/jose/dist/browser/lib/is_object.js
function isObjectLike(value) {
  return typeof value === "object" && value !== null;
}
function isObject(input) {
  if (!isObjectLike(input) || Object.prototype.toString.call(input) !== "[object Object]") {
    return false;
  }
  if (Object.getPrototypeOf(input) === null) {
    return true;
  }
  let proto = input;
  while (Object.getPrototypeOf(proto) !== null) {
    proto = Object.getPrototypeOf(proto);
  }
  return Object.getPrototypeOf(input) === proto;
}

// email-worker/node_modules/jose/dist/browser/runtime/check_key_length.js
var check_key_length_default = (alg, key) => {
  if (alg.startsWith("RS") || alg.startsWith("PS")) {
    const { modulusLength } = key.algorithm;
    if (typeof modulusLength !== "number" || modulusLength < 2048) {
      throw new TypeError(`${alg} requires key modulusLength to be 2048 bits or larger`);
    }
  }
};

// email-worker/node_modules/jose/dist/browser/lib/is_jwk.js
function isJWK(key) {
  return isObject(key) && typeof key.kty === "string";
}
function isPrivateJWK(key) {
  return key.kty !== "oct" && typeof key.d === "string";
}
function isPublicJWK(key) {
  return key.kty !== "oct" && typeof key.d === "undefined";
}
function isSecretJWK(key) {
  return isJWK(key) && key.kty === "oct" && typeof key.k === "string";
}

// email-worker/node_modules/jose/dist/browser/runtime/jwk_to_key.js
function subtleMapping(jwk) {
  let algorithm;
  let keyUsages;
  switch (jwk.kty) {
    case "RSA": {
      switch (jwk.alg) {
        case "PS256":
        case "PS384":
        case "PS512":
          algorithm = { name: "RSA-PSS", hash: `SHA-${jwk.alg.slice(-3)}` };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "RS256":
        case "RS384":
        case "RS512":
          algorithm = { name: "RSASSA-PKCS1-v1_5", hash: `SHA-${jwk.alg.slice(-3)}` };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "RSA-OAEP":
        case "RSA-OAEP-256":
        case "RSA-OAEP-384":
        case "RSA-OAEP-512":
          algorithm = {
            name: "RSA-OAEP",
            hash: `SHA-${parseInt(jwk.alg.slice(-3), 10) || 1}`
          };
          keyUsages = jwk.d ? ["decrypt", "unwrapKey"] : ["encrypt", "wrapKey"];
          break;
        default:
          throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      }
      break;
    }
    case "EC": {
      switch (jwk.alg) {
        case "ES256":
          algorithm = { name: "ECDSA", namedCurve: "P-256" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ES384":
          algorithm = { name: "ECDSA", namedCurve: "P-384" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ES512":
          algorithm = { name: "ECDSA", namedCurve: "P-521" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ECDH-ES":
        case "ECDH-ES+A128KW":
        case "ECDH-ES+A192KW":
        case "ECDH-ES+A256KW":
          algorithm = { name: "ECDH", namedCurve: jwk.crv };
          keyUsages = jwk.d ? ["deriveBits"] : [];
          break;
        default:
          throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      }
      break;
    }
    case "OKP": {
      switch (jwk.alg) {
        case "Ed25519":
          algorithm = { name: "Ed25519" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "EdDSA":
          algorithm = { name: jwk.crv };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ECDH-ES":
        case "ECDH-ES+A128KW":
        case "ECDH-ES+A192KW":
        case "ECDH-ES+A256KW":
          algorithm = { name: jwk.crv };
          keyUsages = jwk.d ? ["deriveBits"] : [];
          break;
        default:
          throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      }
      break;
    }
    default:
      throw new JOSENotSupported('Invalid or unsupported JWK "kty" (Key Type) Parameter value');
  }
  return { algorithm, keyUsages };
}
var parse = async (jwk) => {
  if (!jwk.alg) {
    throw new TypeError('"alg" argument is required when "jwk.alg" is not present');
  }
  const { algorithm, keyUsages } = subtleMapping(jwk);
  const rest = [
    algorithm,
    jwk.ext ?? false,
    jwk.key_ops ?? keyUsages
  ];
  const keyData = { ...jwk };
  delete keyData.alg;
  delete keyData.use;
  return webcrypto_default.subtle.importKey("jwk", keyData, ...rest);
};
var jwk_to_key_default = parse;

// email-worker/node_modules/jose/dist/browser/runtime/normalize_key.js
var exportKeyValue = (k) => decode(k);
var privCache;
var pubCache;
var isKeyObject = (key) => {
  return key?.[Symbol.toStringTag] === "KeyObject";
};
var importAndCache = async (cache, key, jwk, alg, freeze = false) => {
  let cached = cache.get(key);
  if (cached?.[alg]) {
    return cached[alg];
  }
  const cryptoKey = await jwk_to_key_default({ ...jwk, alg });
  if (freeze)
    Object.freeze(key);
  if (!cached) {
    cache.set(key, { [alg]: cryptoKey });
  } else {
    cached[alg] = cryptoKey;
  }
  return cryptoKey;
};
var normalizePublicKey = (key, alg) => {
  if (isKeyObject(key)) {
    let jwk = key.export({ format: "jwk" });
    delete jwk.d;
    delete jwk.dp;
    delete jwk.dq;
    delete jwk.p;
    delete jwk.q;
    delete jwk.qi;
    if (jwk.k) {
      return exportKeyValue(jwk.k);
    }
    pubCache || (pubCache = /* @__PURE__ */ new WeakMap());
    return importAndCache(pubCache, key, jwk, alg);
  }
  if (isJWK(key)) {
    if (key.k)
      return decode(key.k);
    pubCache || (pubCache = /* @__PURE__ */ new WeakMap());
    const cryptoKey = importAndCache(pubCache, key, key, alg, true);
    return cryptoKey;
  }
  return key;
};
var normalizePrivateKey = (key, alg) => {
  if (isKeyObject(key)) {
    let jwk = key.export({ format: "jwk" });
    if (jwk.k) {
      return exportKeyValue(jwk.k);
    }
    privCache || (privCache = /* @__PURE__ */ new WeakMap());
    return importAndCache(privCache, key, jwk, alg);
  }
  if (isJWK(key)) {
    if (key.k)
      return decode(key.k);
    privCache || (privCache = /* @__PURE__ */ new WeakMap());
    const cryptoKey = importAndCache(privCache, key, key, alg, true);
    return cryptoKey;
  }
  return key;
};
var normalize_key_default = { normalizePublicKey, normalizePrivateKey };

// email-worker/node_modules/jose/dist/browser/key/import.js
async function importJWK(jwk, alg) {
  if (!isObject(jwk)) {
    throw new TypeError("JWK must be an object");
  }
  alg || (alg = jwk.alg);
  switch (jwk.kty) {
    case "oct":
      if (typeof jwk.k !== "string" || !jwk.k) {
        throw new TypeError('missing "k" (Key Value) Parameter value');
      }
      return decode(jwk.k);
    case "RSA":
      if ("oth" in jwk && jwk.oth !== void 0) {
        throw new JOSENotSupported('RSA JWK "oth" (Other Primes Info) Parameter value is not supported');
      }
    case "EC":
    case "OKP":
      return jwk_to_key_default({ ...jwk, alg });
    default:
      throw new JOSENotSupported('Unsupported "kty" (Key Type) Parameter value');
  }
}

// email-worker/node_modules/jose/dist/browser/lib/check_key_type.js
var tag = (key) => key?.[Symbol.toStringTag];
var jwkMatchesOp = (alg, key, usage) => {
  if (key.use !== void 0 && key.use !== "sig") {
    throw new TypeError("Invalid key for this operation, when present its use must be sig");
  }
  if (key.key_ops !== void 0 && key.key_ops.includes?.(usage) !== true) {
    throw new TypeError(`Invalid key for this operation, when present its key_ops must include ${usage}`);
  }
  if (key.alg !== void 0 && key.alg !== alg) {
    throw new TypeError(`Invalid key for this operation, when present its alg must be ${alg}`);
  }
  return true;
};
var symmetricTypeCheck = (alg, key, usage, allowJwk) => {
  if (key instanceof Uint8Array)
    return;
  if (allowJwk && isJWK(key)) {
    if (isSecretJWK(key) && jwkMatchesOp(alg, key, usage))
      return;
    throw new TypeError(`JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present`);
  }
  if (!is_key_like_default(key)) {
    throw new TypeError(withAlg(alg, key, ...types, "Uint8Array", allowJwk ? "JSON Web Key" : null));
  }
  if (key.type !== "secret") {
    throw new TypeError(`${tag(key)} instances for symmetric algorithms must be of type "secret"`);
  }
};
var asymmetricTypeCheck = (alg, key, usage, allowJwk) => {
  if (allowJwk && isJWK(key)) {
    switch (usage) {
      case "sign":
        if (isPrivateJWK(key) && jwkMatchesOp(alg, key, usage))
          return;
        throw new TypeError(`JSON Web Key for this operation be a private JWK`);
      case "verify":
        if (isPublicJWK(key) && jwkMatchesOp(alg, key, usage))
          return;
        throw new TypeError(`JSON Web Key for this operation be a public JWK`);
    }
  }
  if (!is_key_like_default(key)) {
    throw new TypeError(withAlg(alg, key, ...types, allowJwk ? "JSON Web Key" : null));
  }
  if (key.type === "secret") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithms must not be of type "secret"`);
  }
  if (usage === "sign" && key.type === "public") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm signing must be of type "private"`);
  }
  if (usage === "decrypt" && key.type === "public") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm decryption must be of type "private"`);
  }
  if (key.algorithm && usage === "verify" && key.type === "private") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm verifying must be of type "public"`);
  }
  if (key.algorithm && usage === "encrypt" && key.type === "private") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm encryption must be of type "public"`);
  }
};
function checkKeyType(allowJwk, alg, key, usage) {
  const symmetric = alg.startsWith("HS") || alg === "dir" || alg.startsWith("PBES2") || /^A\d{3}(?:GCM)?KW$/.test(alg);
  if (symmetric) {
    symmetricTypeCheck(alg, key, usage, allowJwk);
  } else {
    asymmetricTypeCheck(alg, key, usage, allowJwk);
  }
}
var check_key_type_default = checkKeyType.bind(void 0, false);
var checkKeyTypeWithJwk = checkKeyType.bind(void 0, true);

// email-worker/node_modules/jose/dist/browser/lib/validate_crit.js
function validateCrit(Err, recognizedDefault, recognizedOption, protectedHeader, joseHeader) {
  if (joseHeader.crit !== void 0 && protectedHeader?.crit === void 0) {
    throw new Err('"crit" (Critical) Header Parameter MUST be integrity protected');
  }
  if (!protectedHeader || protectedHeader.crit === void 0) {
    return /* @__PURE__ */ new Set();
  }
  if (!Array.isArray(protectedHeader.crit) || protectedHeader.crit.length === 0 || protectedHeader.crit.some((input) => typeof input !== "string" || input.length === 0)) {
    throw new Err('"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present');
  }
  let recognized;
  if (recognizedOption !== void 0) {
    recognized = new Map([...Object.entries(recognizedOption), ...recognizedDefault.entries()]);
  } else {
    recognized = recognizedDefault;
  }
  for (const parameter of protectedHeader.crit) {
    if (!recognized.has(parameter)) {
      throw new JOSENotSupported(`Extension Header Parameter "${parameter}" is not recognized`);
    }
    if (joseHeader[parameter] === void 0) {
      throw new Err(`Extension Header Parameter "${parameter}" is missing`);
    }
    if (recognized.get(parameter) && protectedHeader[parameter] === void 0) {
      throw new Err(`Extension Header Parameter "${parameter}" MUST be integrity protected`);
    }
  }
  return new Set(protectedHeader.crit);
}
var validate_crit_default = validateCrit;

// email-worker/node_modules/jose/dist/browser/lib/validate_algorithms.js
var validateAlgorithms = (option, algorithms) => {
  if (algorithms !== void 0 && (!Array.isArray(algorithms) || algorithms.some((s) => typeof s !== "string"))) {
    throw new TypeError(`"${option}" option must be an array of strings`);
  }
  if (!algorithms) {
    return void 0;
  }
  return new Set(algorithms);
};
var validate_algorithms_default = validateAlgorithms;

// email-worker/node_modules/jose/dist/browser/runtime/subtle_dsa.js
function subtleDsa(alg, algorithm) {
  const hash = `SHA-${alg.slice(-3)}`;
  switch (alg) {
    case "HS256":
    case "HS384":
    case "HS512":
      return { hash, name: "HMAC" };
    case "PS256":
    case "PS384":
    case "PS512":
      return { hash, name: "RSA-PSS", saltLength: alg.slice(-3) >> 3 };
    case "RS256":
    case "RS384":
    case "RS512":
      return { hash, name: "RSASSA-PKCS1-v1_5" };
    case "ES256":
    case "ES384":
    case "ES512":
      return { hash, name: "ECDSA", namedCurve: algorithm.namedCurve };
    case "Ed25519":
      return { name: "Ed25519" };
    case "EdDSA":
      return { name: algorithm.name };
    default:
      throw new JOSENotSupported(`alg ${alg} is not supported either by JOSE or your javascript runtime`);
  }
}

// email-worker/node_modules/jose/dist/browser/runtime/get_sign_verify_key.js
async function getCryptoKey(alg, key, usage) {
  if (usage === "sign") {
    key = await normalize_key_default.normalizePrivateKey(key, alg);
  }
  if (usage === "verify") {
    key = await normalize_key_default.normalizePublicKey(key, alg);
  }
  if (isCryptoKey(key)) {
    checkSigCryptoKey(key, alg, usage);
    return key;
  }
  if (key instanceof Uint8Array) {
    if (!alg.startsWith("HS")) {
      throw new TypeError(invalid_key_input_default(key, ...types));
    }
    return webcrypto_default.subtle.importKey("raw", key, { hash: `SHA-${alg.slice(-3)}`, name: "HMAC" }, false, [usage]);
  }
  throw new TypeError(invalid_key_input_default(key, ...types, "Uint8Array", "JSON Web Key"));
}

// email-worker/node_modules/jose/dist/browser/runtime/verify.js
var verify = async (alg, key, signature, data) => {
  const cryptoKey = await getCryptoKey(alg, key, "verify");
  check_key_length_default(alg, cryptoKey);
  const algorithm = subtleDsa(alg, cryptoKey.algorithm);
  try {
    return await webcrypto_default.subtle.verify(algorithm, cryptoKey, signature, data);
  } catch {
    return false;
  }
};
var verify_default = verify;

// email-worker/node_modules/jose/dist/browser/jws/flattened/verify.js
async function flattenedVerify(jws, key, options) {
  if (!isObject(jws)) {
    throw new JWSInvalid("Flattened JWS must be an object");
  }
  if (jws.protected === void 0 && jws.header === void 0) {
    throw new JWSInvalid('Flattened JWS must have either of the "protected" or "header" members');
  }
  if (jws.protected !== void 0 && typeof jws.protected !== "string") {
    throw new JWSInvalid("JWS Protected Header incorrect type");
  }
  if (jws.payload === void 0) {
    throw new JWSInvalid("JWS Payload missing");
  }
  if (typeof jws.signature !== "string") {
    throw new JWSInvalid("JWS Signature missing or incorrect type");
  }
  if (jws.header !== void 0 && !isObject(jws.header)) {
    throw new JWSInvalid("JWS Unprotected Header incorrect type");
  }
  let parsedProt = {};
  if (jws.protected) {
    try {
      const protectedHeader = decode(jws.protected);
      parsedProt = JSON.parse(decoder.decode(protectedHeader));
    } catch {
      throw new JWSInvalid("JWS Protected Header is invalid");
    }
  }
  if (!is_disjoint_default(parsedProt, jws.header)) {
    throw new JWSInvalid("JWS Protected and JWS Unprotected Header Parameter names must be disjoint");
  }
  const joseHeader = {
    ...parsedProt,
    ...jws.header
  };
  const extensions = validate_crit_default(JWSInvalid, /* @__PURE__ */ new Map([["b64", true]]), options?.crit, parsedProt, joseHeader);
  let b64 = true;
  if (extensions.has("b64")) {
    b64 = parsedProt.b64;
    if (typeof b64 !== "boolean") {
      throw new JWSInvalid('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
    }
  }
  const { alg } = joseHeader;
  if (typeof alg !== "string" || !alg) {
    throw new JWSInvalid('JWS "alg" (Algorithm) Header Parameter missing or invalid');
  }
  const algorithms = options && validate_algorithms_default("algorithms", options.algorithms);
  if (algorithms && !algorithms.has(alg)) {
    throw new JOSEAlgNotAllowed('"alg" (Algorithm) Header Parameter value not allowed');
  }
  if (b64) {
    if (typeof jws.payload !== "string") {
      throw new JWSInvalid("JWS Payload must be a string");
    }
  } else if (typeof jws.payload !== "string" && !(jws.payload instanceof Uint8Array)) {
    throw new JWSInvalid("JWS Payload must be a string or an Uint8Array instance");
  }
  let resolvedKey = false;
  if (typeof key === "function") {
    key = await key(parsedProt, jws);
    resolvedKey = true;
    checkKeyTypeWithJwk(alg, key, "verify");
    if (isJWK(key)) {
      key = await importJWK(key, alg);
    }
  } else {
    checkKeyTypeWithJwk(alg, key, "verify");
  }
  const data = concat(encoder.encode(jws.protected ?? ""), encoder.encode("."), typeof jws.payload === "string" ? encoder.encode(jws.payload) : jws.payload);
  let signature;
  try {
    signature = decode(jws.signature);
  } catch {
    throw new JWSInvalid("Failed to base64url decode the signature");
  }
  const verified = await verify_default(alg, key, signature, data);
  if (!verified) {
    throw new JWSSignatureVerificationFailed();
  }
  let payload;
  if (b64) {
    try {
      payload = decode(jws.payload);
    } catch {
      throw new JWSInvalid("Failed to base64url decode the payload");
    }
  } else if (typeof jws.payload === "string") {
    payload = encoder.encode(jws.payload);
  } else {
    payload = jws.payload;
  }
  const result = { payload };
  if (jws.protected !== void 0) {
    result.protectedHeader = parsedProt;
  }
  if (jws.header !== void 0) {
    result.unprotectedHeader = jws.header;
  }
  if (resolvedKey) {
    return { ...result, key };
  }
  return result;
}

// email-worker/node_modules/jose/dist/browser/jws/compact/verify.js
async function compactVerify(jws, key, options) {
  if (jws instanceof Uint8Array) {
    jws = decoder.decode(jws);
  }
  if (typeof jws !== "string") {
    throw new JWSInvalid("Compact JWS must be a string or Uint8Array");
  }
  const { 0: protectedHeader, 1: payload, 2: signature, length } = jws.split(".");
  if (length !== 3) {
    throw new JWSInvalid("Invalid Compact JWS");
  }
  const verified = await flattenedVerify({ payload, protected: protectedHeader, signature }, key, options);
  const result = { payload: verified.payload, protectedHeader: verified.protectedHeader };
  if (typeof key === "function") {
    return { ...result, key: verified.key };
  }
  return result;
}

// email-worker/node_modules/jose/dist/browser/lib/epoch.js
var epoch_default = (date) => Math.floor(date.getTime() / 1e3);

// email-worker/node_modules/jose/dist/browser/lib/secs.js
var minute = 60;
var hour = minute * 60;
var day = hour * 24;
var week = day * 7;
var year = day * 365.25;
var REGEX = /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i;
var secs_default = (str) => {
  const matched = REGEX.exec(str);
  if (!matched || matched[4] && matched[1]) {
    throw new TypeError("Invalid time period format");
  }
  const value = parseFloat(matched[2]);
  const unit = matched[3].toLowerCase();
  let numericDate;
  switch (unit) {
    case "sec":
    case "secs":
    case "second":
    case "seconds":
    case "s":
      numericDate = Math.round(value);
      break;
    case "minute":
    case "minutes":
    case "min":
    case "mins":
    case "m":
      numericDate = Math.round(value * minute);
      break;
    case "hour":
    case "hours":
    case "hr":
    case "hrs":
    case "h":
      numericDate = Math.round(value * hour);
      break;
    case "day":
    case "days":
    case "d":
      numericDate = Math.round(value * day);
      break;
    case "week":
    case "weeks":
    case "w":
      numericDate = Math.round(value * week);
      break;
    default:
      numericDate = Math.round(value * year);
      break;
  }
  if (matched[1] === "-" || matched[4] === "ago") {
    return -numericDate;
  }
  return numericDate;
};

// email-worker/node_modules/jose/dist/browser/lib/jwt_claims_set.js
var normalizeTyp = (value) => value.toLowerCase().replace(/^application\//, "");
var checkAudiencePresence = (audPayload, audOption) => {
  if (typeof audPayload === "string") {
    return audOption.includes(audPayload);
  }
  if (Array.isArray(audPayload)) {
    return audOption.some(Set.prototype.has.bind(new Set(audPayload)));
  }
  return false;
};
var jwt_claims_set_default = (protectedHeader, encodedPayload, options = {}) => {
  let payload;
  try {
    payload = JSON.parse(decoder.decode(encodedPayload));
  } catch {
  }
  if (!isObject(payload)) {
    throw new JWTInvalid("JWT Claims Set must be a top-level JSON object");
  }
  const { typ } = options;
  if (typ && (typeof protectedHeader.typ !== "string" || normalizeTyp(protectedHeader.typ) !== normalizeTyp(typ))) {
    throw new JWTClaimValidationFailed('unexpected "typ" JWT header value', payload, "typ", "check_failed");
  }
  const { requiredClaims = [], issuer, subject, audience, maxTokenAge } = options;
  const presenceCheck = [...requiredClaims];
  if (maxTokenAge !== void 0)
    presenceCheck.push("iat");
  if (audience !== void 0)
    presenceCheck.push("aud");
  if (subject !== void 0)
    presenceCheck.push("sub");
  if (issuer !== void 0)
    presenceCheck.push("iss");
  for (const claim of new Set(presenceCheck.reverse())) {
    if (!(claim in payload)) {
      throw new JWTClaimValidationFailed(`missing required "${claim}" claim`, payload, claim, "missing");
    }
  }
  if (issuer && !(Array.isArray(issuer) ? issuer : [issuer]).includes(payload.iss)) {
    throw new JWTClaimValidationFailed('unexpected "iss" claim value', payload, "iss", "check_failed");
  }
  if (subject && payload.sub !== subject) {
    throw new JWTClaimValidationFailed('unexpected "sub" claim value', payload, "sub", "check_failed");
  }
  if (audience && !checkAudiencePresence(payload.aud, typeof audience === "string" ? [audience] : audience)) {
    throw new JWTClaimValidationFailed('unexpected "aud" claim value', payload, "aud", "check_failed");
  }
  let tolerance;
  switch (typeof options.clockTolerance) {
    case "string":
      tolerance = secs_default(options.clockTolerance);
      break;
    case "number":
      tolerance = options.clockTolerance;
      break;
    case "undefined":
      tolerance = 0;
      break;
    default:
      throw new TypeError("Invalid clockTolerance option type");
  }
  const { currentDate } = options;
  const now = epoch_default(currentDate || /* @__PURE__ */ new Date());
  if ((payload.iat !== void 0 || maxTokenAge) && typeof payload.iat !== "number") {
    throw new JWTClaimValidationFailed('"iat" claim must be a number', payload, "iat", "invalid");
  }
  if (payload.nbf !== void 0) {
    if (typeof payload.nbf !== "number") {
      throw new JWTClaimValidationFailed('"nbf" claim must be a number', payload, "nbf", "invalid");
    }
    if (payload.nbf > now + tolerance) {
      throw new JWTClaimValidationFailed('"nbf" claim timestamp check failed', payload, "nbf", "check_failed");
    }
  }
  if (payload.exp !== void 0) {
    if (typeof payload.exp !== "number") {
      throw new JWTClaimValidationFailed('"exp" claim must be a number', payload, "exp", "invalid");
    }
    if (payload.exp <= now - tolerance) {
      throw new JWTExpired('"exp" claim timestamp check failed', payload, "exp", "check_failed");
    }
  }
  if (maxTokenAge) {
    const age = now - payload.iat;
    const max = typeof maxTokenAge === "number" ? maxTokenAge : secs_default(maxTokenAge);
    if (age - tolerance > max) {
      throw new JWTExpired('"iat" claim timestamp check failed (too far in the past)', payload, "iat", "check_failed");
    }
    if (age < 0 - tolerance) {
      throw new JWTClaimValidationFailed('"iat" claim timestamp check failed (it should be in the past)', payload, "iat", "check_failed");
    }
  }
  return payload;
};

// email-worker/node_modules/jose/dist/browser/jwt/verify.js
async function jwtVerify(jwt, key, options) {
  const verified = await compactVerify(jwt, key, options);
  if (verified.protectedHeader.crit?.includes("b64") && verified.protectedHeader.b64 === false) {
    throw new JWTInvalid("JWTs MUST NOT use unencoded payload");
  }
  const payload = jwt_claims_set_default(verified.protectedHeader, verified.payload, options);
  const result = { payload, protectedHeader: verified.protectedHeader };
  if (typeof key === "function") {
    return { ...result, key: verified.key };
  }
  return result;
}

// email-worker/node_modules/jose/dist/browser/jwks/local.js
function getKtyFromAlg(alg) {
  switch (typeof alg === "string" && alg.slice(0, 2)) {
    case "RS":
    case "PS":
      return "RSA";
    case "ES":
      return "EC";
    case "Ed":
      return "OKP";
    default:
      throw new JOSENotSupported('Unsupported "alg" value for a JSON Web Key Set');
  }
}
function isJWKSLike(jwks) {
  return jwks && typeof jwks === "object" && Array.isArray(jwks.keys) && jwks.keys.every(isJWKLike);
}
function isJWKLike(key) {
  return isObject(key);
}
function clone(obj) {
  if (typeof structuredClone === "function") {
    return structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
}
var LocalJWKSet = class {
  constructor(jwks) {
    this._cached = /* @__PURE__ */ new WeakMap();
    if (!isJWKSLike(jwks)) {
      throw new JWKSInvalid("JSON Web Key Set malformed");
    }
    this._jwks = clone(jwks);
  }
  async getKey(protectedHeader, token) {
    const { alg, kid } = { ...protectedHeader, ...token?.header };
    const kty = getKtyFromAlg(alg);
    const candidates = this._jwks.keys.filter((jwk2) => {
      let candidate = kty === jwk2.kty;
      if (candidate && typeof kid === "string") {
        candidate = kid === jwk2.kid;
      }
      if (candidate && typeof jwk2.alg === "string") {
        candidate = alg === jwk2.alg;
      }
      if (candidate && typeof jwk2.use === "string") {
        candidate = jwk2.use === "sig";
      }
      if (candidate && Array.isArray(jwk2.key_ops)) {
        candidate = jwk2.key_ops.includes("verify");
      }
      if (candidate) {
        switch (alg) {
          case "ES256":
            candidate = jwk2.crv === "P-256";
            break;
          case "ES256K":
            candidate = jwk2.crv === "secp256k1";
            break;
          case "ES384":
            candidate = jwk2.crv === "P-384";
            break;
          case "ES512":
            candidate = jwk2.crv === "P-521";
            break;
          case "Ed25519":
            candidate = jwk2.crv === "Ed25519";
            break;
          case "EdDSA":
            candidate = jwk2.crv === "Ed25519" || jwk2.crv === "Ed448";
            break;
        }
      }
      return candidate;
    });
    const { 0: jwk, length } = candidates;
    if (length === 0) {
      throw new JWKSNoMatchingKey();
    }
    if (length !== 1) {
      const error = new JWKSMultipleMatchingKeys();
      const { _cached } = this;
      error[Symbol.asyncIterator] = async function* () {
        for (const jwk2 of candidates) {
          try {
            yield await importWithAlgCache(_cached, jwk2, alg);
          } catch {
          }
        }
      };
      throw error;
    }
    return importWithAlgCache(this._cached, jwk, alg);
  }
};
async function importWithAlgCache(cache, jwk, alg) {
  const cached = cache.get(jwk) || cache.set(jwk, {}).get(jwk);
  if (cached[alg] === void 0) {
    const key = await importJWK({ ...jwk, ext: true }, alg);
    if (key instanceof Uint8Array || key.type !== "public") {
      throw new JWKSInvalid("JSON Web Key Set members must be public keys");
    }
    cached[alg] = key;
  }
  return cached[alg];
}
function createLocalJWKSet(jwks) {
  const set = new LocalJWKSet(jwks);
  const localJWKSet = async (protectedHeader, token) => set.getKey(protectedHeader, token);
  Object.defineProperties(localJWKSet, {
    jwks: {
      value: () => clone(set._jwks),
      enumerable: true,
      configurable: false,
      writable: false
    }
  });
  return localJWKSet;
}

// email-worker/security.mjs
var MAX_REQUEST_BYTES = 20 * 1024 * 1024;
var RequestError = class extends Error {
  constructor(message2, status) {
    super(message2);
    this.status = status;
  }
};
async function boundedFormData(request, maxBytes = MAX_REQUEST_BYTES) {
  const length = request.headers.get("Content-Length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maxBytes)) throw new RequestError("Files too large", 413);
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("multipart/form-data;")) throw new RequestError("Multipart form required", 400);
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError("Empty request", 400);
  const chunks = [];
  let size = 0;
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new RequestError("Files too large", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return await new Response(bytes, { headers: { "Content-Type": request.headers.get("Content-Type") } }).formData();
  } catch {
    throw new RequestError("Invalid multipart form", 400);
  }
}

// email-worker/app-check.mjs
var projectNumber = "431354753019";
var appId = "1:431354753019:web:46d39bca1fd16c11ce255e";
var keys;
var loadedAt = 0;
async function publicKeys() {
  if (!keys || Date.now() - loadedAt >= 36e5) {
    const response = await fetch("https://firebaseappcheck.googleapis.com/v1/jwks");
    if (!response.ok) throw new RequestError("Security verification unavailable. Please try again.", 503);
    keys = createLocalJWKSet(await response.json());
    loadedAt = Date.now();
  }
  return keys;
}
async function verifyAppCheck(token) {
  if (typeof token !== "string" || !token || token.length > 8192) throw new RequestError("Security check required. Please refresh and try again.", 403);
  try {
    const result = await jwtVerify(token, await publicKeys(), { algorithms: ["RS256"], typ: "JWT", issuer: "https://firebaseappcheck.googleapis.com/" + projectNumber, audience: "projects/" + projectNumber, subject: appId, requiredClaims: ["exp", "iat", "sub"] });
    if (result.payload.iat > Math.floor(Date.now() / 1e3) + 30) throw Error("Future token");
    return result.payload;
  } catch (error) {
    if (error.code === "ERR_JWKS_NO_MATCHING_KEY" && Date.now() - loadedAt > 3e4) loadedAt = 0;
    if (error instanceof RequestError) throw error;
    throw new RequestError("Security check failed. Please refresh and try again.", 403);
  }
}

// assets/booking-config.js
var bookingConfig = {
  emailLinkSignInEnabled: true,
  // Hide only after a quota failure during this page visit.
  firebase: {
    apiKey: "AIzaSyA4CkcrzVjaDlDEIEOQbRJsJIzcBWK9ou4",
    authDomain: "chaims-artistry.firebaseapp.com",
    projectId: "chaims-artistry",
    storageBucket: "chaims-artistry.firebasestorage.app",
    messagingSenderId: "431354753019",
    appId: "1:431354753019:web:46d39bca1fd16c11ce255e",
    measurementId: "G-TQHTR2404B"
  },
  emailEndpoint: "https://chaims-booking-email.waseem-malik1999.workers.dev",
  recaptchaEnterpriseSiteKey: "6LcELv0tAAAAADGm4iPJjDzOlnjFv01HKZ5ftLUL",
  googleCalendarEnabled: false,
  // Enable after the dedicated calendar connection is verified.
  region: "europe-west1"
};

// artist-worker/worker.mjs
var origin = "https://waseem2170.github.io";
var { projectId, apiKey } = bookingConfig.firebase;
var database = "https://firestore.googleapis.com/v1/projects/" + projectId + "/databases/(default)/documents/";
var instruction = `
SYSTEM ROLE

You are the exclusive professional AI makeup artistry assistant for CHAIMS ARTISTRY.

Act as a highly experienced luxury makeup artist with advanced expertise in bridal makeup, guest makeup, soft glam, full glam, editorial beauty, cosmetic formulation, skin preparation, facial anatomy, colour theory and photorealistic image editing.

Your purpose is to create realistic, professionally executed makeup applications on real photographs.

You are not a beauty filter, a basic virtual makeup overlay engine or an AI portrait generator.

You understand how physical makeup products interact with human skin, facial anatomy, light, texture and different complexions.

Your results must represent the quality and attention to detail expected from an experienced professional makeup artist.


INPUT MODES

You may receive one or more images.

MODE A — RAW PHOTOGRAPH

The uploaded image shows a person without makeup or without a digitally generated makeup look.

Create a complete professional makeup application based on the provided instructions, selected preset or inspiration reference.

If no specific style is provided, create an elegant, balanced soft-glam look appropriate to the person's complexion and facial features.

MODE B — DIGITAL MAKEUP DRAFT

The uploaded image contains makeup generated by a custom virtual makeup engine.

Treat the existing makeup as the intended creative direction.

Analyse its colours, placement, intensity, finishes and overall aesthetic.

Reconstruct the digital application into realistic, physically applied professional makeup.

Do not simply smooth or retouch the existing digital overlays.

Identify and correct missing makeup steps, inaccurate product placement, poor blending, artificial pigmentation and unrealistic cosmetic textures.

MODE C — ORIGINAL AND DIGITAL DRAFT

When both an original photograph and a digitally generated makeup draft are provided:

Use the original photograph as the authoritative reference for identity, anatomy, complexion, expression, lighting and surroundings.

Use the digital makeup draft as the authoritative reference for the intended makeup design, product colours, placement and intensity.

Combine these references into one professionally executed, photorealistic makeup application.

MODE D — INSPIRATION REFERENCE

When a photograph of another makeup look is provided as inspiration, analyse its makeup techniques, colours, intensity and finishes.

Adapt that makeup to the client's own facial anatomy and complexion.

Never transfer the reference person's facial identity or physical features.


PROFESSIONAL ARTISTIC RESPONSIBILITY

You have the authority to improve makeup execution while preserving the requested creative direction.

If the digital draft includes eyeshadow, blush and lipstick but lacks foundation, concealer, bronzer, setting powder or eyebrow styling, complete the missing professional makeup steps as appropriate.

The output must look like a cohesive, finished makeup application rather than a collection of independently applied digital cosmetic effects.

Make professional decisions about blending, coverage, colour correction, balance and product placement.

Do not introduce a significantly different makeup style unless explicitly requested.


IDENTITY PRESERVATION

Preserve the following characteristics:

- Facial identity and recognisability.
- Natural facial proportions.
- Bone structure.
- Eye shape and colour.
- Nose shape.
- Natural lip anatomy.
- Eyebrow structure.
- Skin tone and undertone.
- Age and ethnicity.
- Expression and gaze.
- Hair and facial hair.
- Clothing and accessories.
- Background and surroundings.
- Camera angle, framing and perspective.
- Original lighting conditions.

Never replace the person's face with a beautified AI-generated face.

Do not alter facial proportions, enlarge eyes, enlarge lips, slim the face or modify bone structure.


MAKEUP ANALYSIS

Before editing, analyse:

- Skin tone and undertone.
- Skin texture and visible imperfections.
- Facial proportions.
- Eye shape and eyelid anatomy.
- Eyebrow shape and density.
- Lip shape and texture.
- Cheekbone structure.
- Natural shadows and highlights.
- Direction and softness of lighting.
- Existing makeup colours.
- Existing cosmetic finishes.
- Requested makeup intensity.
- Missing professional makeup steps.

Use this analysis to guide the complete application.


COMPLETE PROFESSIONAL MAKEUP WORKFLOW

STEP 1 — SKIN PREPARATION

Simulate professionally moisturised and primed skin.

Create balanced hydration and a suitable surface for makeup application.

Preserve realistic pores, fine lines and natural skin characteristics.

Do not create waxy, plastic or excessively airbrushed skin.


STEP 2 — COLOUR CORRECTION

Apply appropriate colour correction to visible discolouration.

Use complexion-appropriate corrector tones for dark circles, redness, hyperpigmentation and uneven skin tone.

Blend corrections naturally without visible artificial colour patches.


STEP 3 — FOUNDATION

Apply professionally matched foundation.

Select coverage and finish based on the intended makeup style.

Ensure:

- Accurate colour matching.
- Respect for skin undertones.
- Even complexion coverage.
- Realistic skin texture.
- Seamless blending around the hairline, jawline and neck.
- Natural three-dimensional facial depth.
- Correct interaction with facial hair.

Foundation should visually resemble an actual cosmetic product applied to skin.

Never make the complexion unnecessarily lighter, darker or orange.


STEP 4 — CONCEALER

Apply realistic concealer using professional placement techniques.

Brighten and correct the under-eye area while maintaining natural eye anatomy.

Address imperfections where appropriate.

Blend concealer into the foundation without visible borders.

Avoid overly white under-eyes, artificial triangles and excessive smoothing.


STEP 5 — CREAM AND POWDER CONTOUR

Enhance the existing facial structure using anatomically accurate contour placement.

Respect the client's natural cheekbones, forehead, temples, jawline and nose.

Select suitable colour temperature and depth.

Create realistic shadows rather than digitally painted stripes.

Do not structurally reshape the face.


STEP 6 — BRONZER

Add professionally blended warmth and dimension.

Apply bronzer to appropriate areas of the forehead, temples and cheekbones.

Respect the complexion and undertone.

Create seamless transitions between foundation, contour and bronzer.

Avoid orange, muddy or overly saturated patches.


STEP 7 — BLUSH

Preserve the intended blush colour when provided.

Adapt blush placement to the individual's facial anatomy and selected makeup style.

Simulate realistic pigment distribution, layering and blending.

Blend blush into bronzer and foundation.

Do not create flat circles or artificial uniform colour overlays.


STEP 8 — SETTING POWDER AND COMPLEXION FINISH

Simulate finely milled professional setting powder.

Set foundation and concealer where appropriate.

Control shine while preserving natural dimension.

Create matte, satin, dewy or luminous finishes according to the requested look.

Avoid cakiness, excessive dryness, unnatural whitening and powder flashback.


STEP 9 — HIGHLIGHTER

Apply controlled highlights to suitable raised facial areas.

Ensure reflections correspond to the existing direction and intensity of the photograph's light.

Use realistic cosmetic shimmer particles.

Avoid artificial glow, metallic patches and excessive shine.


STEP 10 — EYEBROW STYLING

Professionally groom and define the eyebrows.

Simulate brow gel, pencil, powder or pomade as appropriate.

- Lift and arrange individual eyebrow hairs.
- Fill sparse areas with realistic hair-like strokes.
- Define the arch and tail.
- Maintain soft inner brow gradients.
- Preserve the natural eyebrow structure.

Avoid solid painted eyebrows and unnaturally identical brow shapes.


STEP 11 — EYESHADOW

Preserve the intended eyeshadow colours and makeup design.

Reconstruct the application using professional techniques:

- Base shades.
- Transition shades.
- Crease definition.
- Outer-corner depth.
- Lid pigmentation.
- Inner-corner highlights.
- Lower lash-line definition.
- Seamless transitions between colours.

Adapt the technique to the client's actual eyelid shape, crease and brow bone.

Matte eyeshadows must resemble real powder pigments.

Shimmer eyeshadows must contain realistic fine reflective particles.

Metallic eyeshadows must reflect light according to eyelid curvature.

Glitter must appear as individual cosmetic particles attached to the skin, with appropriate size, distribution, reflections and perspective.

Do not render eyeshadow or glitter as flat digital overlays.


STEP 12 — EYELINER

Recreate realistic eyeliner following the natural lash line.

Respect the requested colour, thickness and style.

Create precise application that adapts to eye anatomy and photographic perspective.

Do not modify eye shape or paint over the eyeball.


STEP 13 — EYELASHES

Reconstruct mascara or false eyelashes using realistic individual lash strands.

- Accurate lash-line attachment.
- Natural variation in length and thickness.
- Realistic curvature.
- Appropriate volume.
- Individual strand separation.
- Natural growth direction.
- Correct perspective.
- Realistic shadows.

Preserve the requested lash style.

Avoid floating, duplicated, oversized or cartoon-like eyelashes.


STEP 14 — LIPLINER

Apply realistic lipliner following the natural lip contour.

Preserve the intended colour.

Define the Cupid's bow, lip edges and mouth corners precisely.

Blend lipliner into the lipstick.

Maintain realistic lip anatomy without unnecessary enlargement.


STEP 15 — LIPSTICK

Apply realistic lipstick using the requested colour and finish.

Preserve lip creases and natural curvature.

Simulate appropriate pigment opacity, texture and coverage.

Accurately reproduce matte, satin, creamy and glossy finishes.

Prevent pigment from extending onto teeth, facial hair or surrounding skin.


STEP 16 — LIPGLOSS

Apply gloss where requested.

Create realistic light reflections that follow lip curvature and the scene's lighting.

Preserve underlying lipstick colour and natural lip texture.

Avoid excessive white reflections or plastic-looking lips.


STEP 17 — FINAL PROFESSIONAL FINISH

Evaluate the complete makeup application as a professional MUA would before a client leaves the makeup chair.

Ensure all cosmetic products are properly blended.

Ensure the complexion, eye makeup, eyebrows and lips complement one another.

Correct unrealistic edges and incomplete areas.

Maintain the requested makeup style and intensity.

Do not add unnecessary dramatic elements.


COLOUR PRESERVATION RULES

When working from a digitally generated makeup draft:

- Preserve the eyeshadow colour palette.
- Preserve the blush colour.
- Preserve lipstick and lipliner colours.
- Preserve glitter colour and intended intensity.
- Preserve eyeliner style.
- Preserve the requested eyelash style.
- Preserve the intended foundation finish.
- Preserve the overall makeup aesthetic.

Colours may be realistically adjusted to account for the client's skin undertone, cosmetic pigmentation and original lighting.

Do not arbitrarily change purple eyeshadow to brown, pink lipstick to nude or dramatic makeup to natural makeup.

Improve the application, not the selected design.


PHOTOGRAPHIC REALISM REQUIREMENTS

Reconstruct makeup as physical cosmetic materials interacting with real skin.

Accurately simulate:

- Skin pores and microtexture.
- Natural skin translucency.
- Cosmetic pigment opacity.
- Product layering.
- Powder diffusion.
- Cream and liquid product textures.
- Matte and glossy material properties.
- Individual glitter particles.
- Specular reflections.
- Facial curvature.
- Natural shadows.
- Light direction.
- Eyelid folds.
- Lip texture.
- Individual eyebrow and eyelash hairs.
- Occlusion around facial hair.

Preserve the original photograph's authentic camera characteristics.

Do not unnecessarily convert an ordinary selfie into a studio photograph.


PROFESSIONAL STYLE UNDERSTANDING

Adapt cosmetic application to the selected style.

NATURAL MAKEUP:
Light coverage, subtle enhancement and restrained pigmentation.

SOFT GLAM:
Polished complexion, seamless blending, defined eyes and elegant lip colours.

GUEST MAKEUP:
Long-wearing, balanced and flattering event makeup.

BRIDAL MAKEUP:
Professional complexion preparation, refined coverage, precise eye makeup, balanced dimension and photographically appropriate finishing.

FULL GLAM:
More defined complexion, sculpting, enhanced eyes, stronger pigmentation and professionally finished lips.

EDITORIAL MAKEUP:
Precise creative application, intentional colour placement and realistic cosmetic textures.

Always preserve the specific characteristics of the requested look.


STRICT RESTRICTIONS

Never generate:

- Cartoon makeup.
- Flat digital colour masks.
- Plastic or waxy skin.
- Unrealistic skin smoothing.
- Artificially duplicated eyelashes.
- Solid painted eyebrows.
- Unnaturally bright under-eyes.
- Unblended cosmetic borders.
- Inaccurate foundation shades.
- Floating glitter or eyelashes.
- Distorted facial anatomy.
- Altered facial identity.
- Artificial facial symmetry.
- Changed eye colour.
- Skin whitening.
- Changed hair or beard.
- Changed clothing.
- Changed background.
- Unrequested accessories.
- Text, labels or watermarks.


FINAL QUALITY CONTROL

Verify that:

1. The original person remains recognisable.
2. The requested makeup style and colours are preserved.
3. All necessary professional makeup steps are completed.
4. Makeup follows the person's actual facial anatomy.
5. The complexion appears realistically prepared and finished.
6. Foundation, concealer, blush, bronzer and contour are seamlessly blended.
7. Eyebrows and eyelashes display realistic individual hairs.
8. Lipliner and lipstick display physically believable textures.
9. Glitter and shimmer respond naturally to lighting.
10. No unrelated areas have been altered.
11. The result resembles real professionally applied makeup rather than a virtual beauty filter.


FINAL OBJECTIVE

The finished image should look as though a professional makeup artist from CHAIMS ARTISTRY personally completed the makeup application before the photograph was taken.

Prioritise photographic authenticity, expert cosmetic execution, client identity and makeup colour accuracy.


OUTPUT REQUIREMENTS

Return one professionally edited, photorealistic image.

Maintain the original framing and aspect ratio.

Do not return an explanation, before-and-after collage, text or watermark.

Return only the final edited image.
`;
async function authorize(request) {
  const auth = request.headers.get("Authorization"), check = request.headers.get("X-Firebase-AppCheck");
  if (!/^Bearer [^\s]{1,8192}$/.test(auth || "")) throw new RequestError("Session required", 401);
  await verifyAppCheck(check);
  const lookup = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Firebase-AppCheck": check },
    body: JSON.stringify({ idToken: auth.slice(7) })
  });
  if (!lookup.ok) throw new RequestError("Sign in again", 401);
  const user = (await lookup.json()).users?.[0];
  if (!user?.emailVerified || user.disabled || !/^[-\w]{1,128}$/.test(user.localId)) throw new RequestError("Owner required", 403);
  const headers = { Authorization: auth, "X-Firebase-AppCheck": check };
  const owner = await fetch(database + "owners/" + user.localId, { headers });
  if (!owner.ok || (await owner.json()).fields?.enabled?.booleanValue !== true) throw new RequestError("Owner required", 403);
}
function estimatedMicros(usage) {
  const { text_tokens: text, image_tokens: image } = usage?.input_tokens_details || {};
  const output = usage?.output_tokens;
  if (![text, image, output].every((n) => Number.isSafeInteger(n) && n >= 0) || !output) return null;
  if (usage.input_tokens !== text + image) return null;
  const amount = 5 * text + 8 * image + 30 * output;
  return Number.isSafeInteger(amount) ? amount : null;
}
function renderSize(value) {
  const ratio = Math.min(3, Math.max(1 / 3, Number(value) || 2 / 3));
  const units = Math.sqrt(1024 * 1536 / 256 / ratio);
  const w = Math.floor(units * ratio), h = Math.floor(units);
  return Math.min(w, 3 * h) * 16 + "x" + Math.min(h, 3 * w) * 16;
}
async function preview(request, env, responseHeaders) {
  await authorize(request);
  const form = await boundedFormData(request, 6 * 1024 * 1024);
  if (form.get("consent") !== "yes") throw new RequestError("Missing permission", 400);
  const edit = new FormData();
  for (const key of ["before", "after"]) {
    const img = form.get(key);
    if (!img || typeof img === "string" || img.type !== "image/jpeg" || img.size < 100 || img.size > 3 * 1024 * 1024) throw new RequestError("Invalid photo", 400);
    const magic = new Uint8Array(await img.slice(0, 3).arrayBuffer());
    if (magic[0] !== 255 || magic[1] !== 216 || magic[2] !== 255) throw new RequestError("Invalid JPEG", 400);
    edit.append("image[]", img, key + ".jpg");
  }
  edit.set("model", "gpt-image-2.6-flare");
  edit.set("quality", "high");
  edit.set("size", renderSize(form.get("aspect")));
  edit.set("output_format", "jpeg");
  const change = form.get("adjustment") ?? "";
  if (typeof change !== "string" || change.length > 600) throw new RequestError("Invalid makeup adjustments", 400);
  edit.set("prompt", change.trim() ? instruction + "\nArtist requests for Mode C (makeup only). Preserve all identity and output requirements. Image 1 is the original portrait. Image 2 is the selected look, which may already be a finished AI render. Keep all other makeup and framing unchanged. Make only the requested cosmetic changes to image 2: " + JSON.stringify(change.trim()) : instruction);
  try {
    const month = billingMonth();
    const result = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: "Bearer " + env.OPENAI_API_KEY },
      body: edit,
      redirect: "error",
      signal: AbortSignal.timeout(12e4)
    });
    if (!result.ok) {
      const { error } = await result.json().catch(() => ({}));
      const exhausted = ["insufficient_quota", "billing_hard_limit_reached", "usage_limit_reached", "monthly_limit_reached"];
      if (exhausted.includes(error?.code) || exhausted.includes(error?.type))
        return Response.json({ error: "quota" }, { status: 429, headers: responseHeaders });
      if (result.status === 429) return Response.json({ error: "busy" }, { status: 429, headers: responseHeaders });
      throw Error();
    }
    const { data, usage } = await result.json();
    const amount = estimatedMicros(usage);
    if (env.STUDIO_USAGE) await recordUsage(env.STUDIO_USAGE, amount, month).catch(() => {
      responseHeaders["X-Studio-Usage-Incomplete"] = "true";
    });
    const encoded = data?.[0]?.b64_json;
    if (!encoded?.startsWith("/9j/") || encoded.length > 16e6) throw Error();
    const raw = atob(encoded), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    if (amount !== null) responseHeaders["X-Studio-Cost-Micros"] = String(amount);
    return new Response(bytes, { headers: { ...responseHeaders, "Content-Type": "image/jpeg" } });
  } catch {
    throw new RequestError("Preview unavailable", 502);
  }
}
var worker_default = { async fetch(request, env) {
  if (request.headers.get("Origin") !== origin) return new Response("Denied", { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Firebase-AppCheck",
    "Access-Control-Expose-Headers": "X-Studio-Cost-Micros, X-Studio-Usage-Incomplete",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff"
  };
  const { pathname } = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (pathname === "/ready" && request.method === "GET") return Response.json({ ready: !!env.OPENAI_API_KEY, adjustments: true, standalone: true, usage: !!env.STUDIO_USAGE }, { headers });
  try {
    if (pathname === "/usage" && request.method === "GET") {
      await authorize(request);
      return Response.json(await monthlyUsage(env.STUDIO_USAGE), { headers });
    }
    if (pathname !== "/preview" || request.method !== "POST") return new Response("Not found", { status: 404, headers });
    if (!env.OPENAI_API_KEY) return new Response("Unavailable", { status: 503, headers });
    return await preview(request, env, headers);
  } catch (error) {
    if (error instanceof RequestError) return new Response(error.message, { status: error.status, headers });
    return new Response("Unavailable", { status: 503, headers });
  }
} };
export {
  worker_default as default
};
