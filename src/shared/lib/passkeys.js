import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import {
  getPasskeyAuthenticationOptions,
  getPasskeyRegistrationOptions,
  verifyPasskeyAuthentication,
  verifyPasskeyRegistration,
} from "@shared/api/api";

export const supportsPasskeys = () => browserSupportsWebAuthn();

const toPasskeyError = (error, fallbackMessage) => {
  if (error?.name === "NotAllowedError") {
    return new Error("A confirmação foi cancelada ou demorou demais. Tente novamente.");
  }
  if (error?.name === "InvalidStateError") {
    return new Error("Esta passkey já está cadastrada neste dispositivo.");
  }
  if (error?.name === "SecurityError") {
    return new Error("Este endereço não está autorizado a usar passkeys.");
  }
  return new Error(error?.message || fallbackMessage);
};

export async function authenticateWithPasskey(email) {
  if (!supportsPasskeys()) {
    throw new Error("Este navegador ou dispositivo não oferece suporte a passkeys.");
  }

  try {
    const { challengeId, options } = await getPasskeyAuthenticationOptions(email);
    const response = await startAuthentication({ optionsJSON: options });
    return await verifyPasskeyAuthentication({ challengeId, response });
  } catch (error) {
    throw toPasskeyError(error, "Não foi possível entrar com a passkey.");
  }
}

export async function registerPasskey(name) {
  if (!supportsPasskeys()) {
    throw new Error("Este navegador ou dispositivo não oferece suporte a passkeys.");
  }

  try {
    const { challengeId, options } = await getPasskeyRegistrationOptions();
    const response = await startRegistration({ optionsJSON: options });
    return await verifyPasskeyRegistration({ challengeId, response, ...(name ? { name } : {}) });
  } catch (error) {
    throw toPasskeyError(error, "Não foi possível cadastrar a passkey.");
  }
}
