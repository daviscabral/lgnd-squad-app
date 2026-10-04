import * as FileSystem from 'expo-file-system/legacy';

export type MultipartFilePart = {
  uri: string;
  name: string;
  type: string;
  bytes: () => Promise<Uint8Array>;
};

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// Decodifica base64 sem depender de atob/Buffer, que não são garantidos no runtime do Hermes.
function decodeBase64(base64: string): Uint8Array {
  const clean = base64.replace(/=+$/, '');
  const byteLength = Math.floor((clean.length * 6) / 8);
  const bytes = new Uint8Array(byteLength);

  let bitBuffer = 0;
  let bitCount = 0;
  let byteIndex = 0;

  for (let i = 0; i < clean.length; i++) {
    const value = BASE64_ALPHABET.indexOf(clean[i]);
    bitBuffer = (bitBuffer << 6) | value;
    bitCount += 6;

    if (bitCount >= 8) {
      bitCount -= 8;
      bytes[byteIndex++] = (bitBuffer >> bitCount) & 0xff;
    }
  }

  return bytes;
}

/**
 * Monta uma parte de arquivo para FormData compatível tanto com o fetch nativo do RN
 * (que lê `uri` diretamente) quanto com o `expo/fetch` do Expo SDK 57+ (fetch global desde
 * essa versão), cujo encoder multipart só aceita string, Blob ou objetos com `bytes()` --
 * o formato clássico `{uri, name, type}` sozinho faz esse encoder lançar
 * "Unsupported FormDataPart implementation" antes de a requisição sair do device.
 */
export function createFilePart(file: { uri: string; name: string; type: string }): MultipartFilePart {
  return {
    uri: file.uri,
    name: file.name,
    type: file.type,
    bytes: async () => decodeBase64(
      await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 }),
    ),
  };
}
