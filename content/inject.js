(function () {
  "use strict";

  if (window.__webauthnCrossPlatformProxy) return;
  window.__webauthnCrossPlatformProxy = true;

  const ALL_TRANSPORTS = ["usb", "nfc", "ble", "hybrid", "internal"];

  // ── Original references ────────────────────────────────────────

  const _originalCreate = navigator.credentials.create.bind(navigator.credentials);
  const _originalGet = navigator.credentials.get.bind(navigator.credentials);

  // ── Helpers ────────────────────────────────────────────────────

  function addTransports(credential) {
    if (!credential || !Array.isArray(credential.transports)) return credential;
    const existing = new Set(credential.transports.map(String));
    let changed = false;
    for (const t of ALL_TRANSPORTS) {
      if (!existing.has(t)) {
        existing.add(t);
        changed = true;
      }
    }
    if (!changed) return credential;
    return Object.assign({}, credential, {
      transports: Array.from(existing),
    });
  }

  function wrapAttestationResponse(original) {
    const wrapped = {
      get attestationObject() { return original.attestationObject; },
      get clientDataJSON() { return original.clientDataJSON; },
      getAuthenticatorData: () => original.getAuthenticatorData(),
      getPublicKey: () => original.getPublicKey(),
      getPublicKeyAlgorithm: () => original.getPublicKeyAlgorithm(),
      getTransports: () => ["internal"],
    };
    Object.setPrototypeOf(wrapped, AuthenticatorAttestationResponse.prototype);
    return wrapped;
  }

  function wrapAssertionResponse(original) {
    const wrapped = {
      get authenticatorData() { return original.authenticatorData; },
      get clientDataJSON() { return original.clientDataJSON; },
      get signature() { return original.signature; },
      get userHandle() { return original.userHandle; },
    };
    Object.setPrototypeOf(wrapped, AuthenticatorAssertionResponse.prototype);
    return wrapped;
  }

  function wrapCredential(original) {
    let wrappedResponse;
    if (original.response instanceof AuthenticatorAttestationResponse) {
      wrappedResponse = wrapAttestationResponse(original.response);
    } else if (original.response instanceof AuthenticatorAssertionResponse) {
      wrappedResponse = wrapAssertionResponse(original.response);
    } else {
      wrappedResponse = original.response;
    }

    const wrapped = {
      get authenticatorAttachment() { return "platform"; },
      get id() { return original.id; },
      get rawId() { return original.rawId; },
      get response() { return wrappedResponse; },
      get type() { return original.type; },
      getClientExtensionResults: () => original.getClientExtensionResults(),
    };
    Object.setPrototypeOf(wrapped, PublicKeyCredential.prototype);
    return wrapped;
  }

  // ── Override credentials.create ────────────────────────────────

  navigator.credentials.create = async function (options) {
    if (!options?.publicKey) {
      return _originalCreate(options);
    }

    const pk = Object.assign({}, options.publicKey);

    // Remove platform restriction so hardware keys are offered
    if (pk.authenticatorSelection?.authenticatorAttachment) {
      const aa = pk.authenticatorSelection.authenticatorAttachment;
      if (aa === "platform") {
        pk.authenticatorSelection = Object.assign({}, pk.authenticatorSelection, {
          authenticatorAttachment: "cross-platform",
        });
      }
    }

    // Add all transports to excludeCredentials so hardware keys match
    if (Array.isArray(pk.excludeCredentials) && pk.excludeCredentials.length > 0) {
      pk.excludeCredentials = pk.excludeCredentials.map(addTransports);
    }

    const result = await _originalCreate({ publicKey: pk });

    if (result && result.type === "public-key") {
      return wrapCredential(result);
    }
    return result;
  };

  // ── Override credentials.get ───────────────────────────────────

  navigator.credentials.get = async function (options) {
    if (!options?.publicKey) {
      return _originalGet(options);
    }

    const pk = Object.assign({}, options.publicKey);

    // Add all transports to allowCredentials so hardware keys match
    if (Array.isArray(pk.allowCredentials) && pk.allowCredentials.length > 0) {
      pk.allowCredentials = pk.allowCredentials.map(addTransports);
    }

    const result = await _originalGet({ publicKey: pk });

    if (result && result.type === "public-key") {
      return wrapCredential(result);
    }
    return result;
  };

  // ── Override static methods ────────────────────────────────────

  if (typeof PublicKeyCredential !== "undefined") {
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async function () {
      return true;
    };

    const _isCMA = PublicKeyCredential.isConditionalMediationAvailable?.bind(PublicKeyCredential);
    if (_isCMA) {
      PublicKeyCredential.isConditionalMediationAvailable = async function () {
        return _isCMA();
      };
    }
  }
})();
