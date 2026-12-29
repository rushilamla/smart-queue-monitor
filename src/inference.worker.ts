import * as ort from "onnxruntime-web/wasm";
import { decode, planes, size } from "./yolox";
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = {
  wasm: new URL("/ort-wasm-simd-threaded.wasm", self.location.href).href,
};
let session: ort.InferenceSession;
self.onmessage = async ({ data }) => {
  try {
    if (data.init) {
      session = await ort.InferenceSession.create("/yolox_nano.onnx", {
        executionProviders: ["wasm"],
      });
      self.postMessage({ ready: true });
      return;
    }
    const { rgba, width, height, t, epoch } = data;
    const start = performance.now();
    const out = await session.run({
      [session.inputNames[0]]: new ort.Tensor("float32", planes(rgba), [
        1,
        3,
        size,
        size,
      ]),
    });
    const boxes = decode(
      out[session.outputNames[0]].data as Float32Array,
      width,
      height,
    );
    self.postMessage({
      boxes,
      t,
      epoch,
      ms: Math.round(performance.now() - start),
    });
  } catch (e) {
    console.error("ONNX inference failed", e);
    self.postMessage({ failed: true });
  }
};
