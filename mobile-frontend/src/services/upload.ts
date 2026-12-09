import { File } from 'expo-file-system';

// Expo SDK 58 replaces fetch with a WinterCG implementation, and its FormData
// converter cannot read React Native's proprietary `{ uri, name, type }` parts
// (it throws "Unsupported FormDataPart implementation"). It accepts strings,
// Blobs, or objects exposing `bytes()`, so a local file is wrapped in a
// Blob-like part that also carries the filename and MIME type the API expects.
export function filePart(uri: string, name: string, type = 'image/jpeg'): Blob {
  const file = new File(uri);
  return {
    name,
    type,
    bytes: () => file.bytes(),
  } as unknown as Blob;
}
