import { env, pipeline, RawImage } from "@huggingface/transformers";
import { selectVisionMatch, visionCandidates } from "./local-vision";

// Only model/runtime assets are fetched; photo pixels stay inside this worker.
// Pin model revision so deployments do not silently change recognition behaviour.
env.allowLocalModels = false;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}
let classifier: ReturnType<typeof makeClassifier> | null = null;
function makeClassifier() {
  return pipeline("zero-shot-image-classification", "Xenova/clip-vit-base-patch32", {
    revision: "6b7c523703ae26e39be4b03774966f8571c7f523",
    device: "wasm",
    dtype: "q8",
    progress_callback: (progress) => {
      if (progress.status === "progress")
        self.postMessage({
          kind: "progress",
          text: `Erkennungsmodell wird geladen … ${Math.round(progress.progress)} %`,
        });
    },
  });
}
self.onmessage = async (event: MessageEvent<{ image: Blob }>) => {
  try {
    self.postMessage({ kind: "progress", text: "Lokale Fotoerkennung wird vorbereitet …" });
    classifier ??= makeClassifier();
    const pipe = await classifier;
    self.postMessage({ kind: "progress", text: "Foto wird auf diesem Gerät ausgewertet …" });
    const photo = await RawImage.fromBlob(event.data.image);
    const scores = await pipe(
      photo,
      visionCandidates.map((item) => item.prompt),
    );
    self.postMessage({ kind: "result", match: selectVisionMatch(scores) });
  } catch {
    classifier = null;
    self.postMessage({
      kind: "error",
      text: "Die lokale Erkennung konnte nicht gestartet werden. Bitte erneut versuchen oder einen Begriff im Abfall-ABC suchen.",
    });
  }
};
