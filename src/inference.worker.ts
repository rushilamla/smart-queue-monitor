import { shirt } from "./appearance";
import * as ort from "onnxruntime-web/webgpu";
import { decode, planes, size } from "./yolox";
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = {
  wasm: new URL("/ort-wasm-simd-threaded.jsep.wasm", self.location.href).href,
};
let session: ort.InferenceSession;
let backend = "WASM";
const cpu = () =>
  ort.InferenceSession.create("/yolox_nano.onnx", {
    executionProviders: ["wasm"],
  });
self.onmessage = async ({ data }) => {
  try {
    if (data.init) {
      if (data.gpu && "gpu" in navigator) {
        try {
          session = await ort.InferenceSession.create("/yolox_nano.onnx", {
            executionProviders: ["webgpu", "wasm"],
          });
          backend = "WebGPU + WASM";
        } catch {
          session = await cpu();
        }
      } else session = await cpu();
      self.postMessage({ ready: true, backend });
      return;
    }
    const { rgba, width, height, t, epoch } = data;
    const start = performance.now();
    const run = () =>
      session.run({
        [session.inputNames[0]]: new ort.Tensor("float32", planes(rgba), [
          1,
          3,
          size,
          size,
        ]),
      });
    const out = await run().catch(async (e) => {
      if (backend === "WASM") throw e;
      backend = "WASM";
      await session.release().catch(() => {});
      session = await cpu();
      return run();
    });
    const boxes = decode(
      out[session.outputNames[0]].data as Float32Array,
      width,
      height,
    );
    self.postMessage({
      boxes,
      colors: boxes.map((b) => shirt(rgba, size, width, height, b)),
      backend,
      t,
      epoch,
      ms: Math.round(performance.now() - start),
    });
  } catch (e) {
    console.error("ONNX inference failed", e);
    self.postMessage({ failed: true });
  }
};
