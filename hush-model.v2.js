/* Run inference in a worker. Network requests fetch the runtime and model only. */
async function runtime() {
  const bundle = new URL("vendor/web-llm-0.2.80.js.gz", self.location.href);
  const response = await fetch(bundle, {
    integrity: "sha256-4Ab8Wnbg7FSKb9M6RPjuqQGQdwoZtEH0Q+zG4KqTwzU=",
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok || !response.body) throw new Error("Runtime unavailable");
  const source = response.body.pipeThrough(new DecompressionStream("gzip"));
  const file = new Blob([await new Response(source).arrayBuffer()], { type: "text/javascript" });
  const url = URL.createObjectURL(file);
  try {
    return await import(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

let engine;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) throw new Error("WebGPU unavailable");
      const precision = adapter.features.has("shader-f16") ? "q4f16_1" : "q4f32_1";
      const { CreateMLCEngine } = await runtime();
      engine = await CreateMLCEngine("Qwen2.5-1.5B-Instruct-" + precision + "-MLC", {
        initProgressCallback: ({ progress }) => self.postMessage({ progress })
      });
      self.postMessage({ ready: true });
    } else if (data.type === "reply" && engine) {
      const result = await engine.chat.completions.create({
        messages: data.messages,
        max_tokens: 300,
        temperature: 0.35
      });
      self.postMessage({ reply: result.choices[0]?.message?.content || "" });
    }
  } catch {
    self.postMessage({ failed: true });
  }
};
