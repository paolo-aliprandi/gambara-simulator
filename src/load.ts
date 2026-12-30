/**
 * Reads JSON, asking again when nothing arrives for `quiet` ms. A slow
 * connection is left alone, and the last attempt waits as long as it takes.
 */
export async function loadJson(url: string, quiet = 10000, tries = 3) {
  for (let left = tries - 1; ; left--) {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const alive = () => {
      clearTimeout(timer);
      if (left > 0) timer = setTimeout(() => abort.abort(), quiet);
    };
    try {
      alive();
      const response = await fetch(url, { signal: abort.signal });
      if (!response.ok || !response.body)
        throw new Error("Dati OSM non disponibili. Esegui npm run data.");
      const body = response.body.pipeThrough(
        new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
          transform(chunk, out) {
            alive();
            out.enqueue(chunk);
          },
        }),
      );
      return await new Response(body).json();
    } catch (error) {
      if (!abort.signal.aborted) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
