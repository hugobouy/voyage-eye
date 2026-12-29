/** Bytes. Several times more than the largest file read this way. */
const MAX_BYTES = 200e6;

/** Reads an answer into memory, and stops when it is too large: a wrong or hostile one could fill the memory and the disk. */
export async function readBody(response, maxBytes = MAX_BYTES) {
  const chunks = [];
  let received = 0;
  for await (const chunk of response.body ?? []) {
    received += chunk.length;
    if (received > maxBytes) throw new Error('the file is larger than expected');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
