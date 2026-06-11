# Hardware-backed passkeys on all websites

When creating passkeys, some websites specify `authenticatorSelection.authenticatorAttachment: "platform"` in the WebAuthn request. This would allow only passkeys to be created using only the "platform" password manager (Apple/iCloud Password App, Chrome Password Manager, etc.) but not **hardware security keys** (YubiKey, etc.). To use the hardware keys for the passkey, `"cross-platform"` is required. 

This repository contains a chrome extension that overrides the `webauthn: platform` restriction, transparently forwarding the passkey to the hardware security key. The public key presented to the website is identical to the public key of the hardware security key- without this extension enabled, had the website specified `"cross-platform"` and the same hardware key is selected, the public key presented to the website would be the same.

Test this using Google's [try-webauthn demo](https://try-webauthn.appspot.com/).