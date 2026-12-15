/* Run inference in a worker. Network requests fetch the runtime and model only. */
import { CreateMLCEngine } from "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.80/lib/index.js";

let engine;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) throw new Error("WebGPU unavailable");
      const precision = adapter.features.has("shader-f16") ? "q4f16_1" : "q4f32_1";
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
