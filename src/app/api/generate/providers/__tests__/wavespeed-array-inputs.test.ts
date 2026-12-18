import { afterEach, describe, expect, it, vi } from "vitest";
import type { GenerationInput } from "@/lib/providers/types";
import { generateWithWaveSpeed } from "../wavespeed";

// The request schema WaveSpeed's model list publishes, cut down to the inputs
// that matter here: one list of reference images and one single image.
const requestSchema = {
  type: "object",
  required: ["prompt", "reference_images"],
  properties: {
    prompt: { type: "string", description: "The prompt." },
    reference_images: {
      type: "array",
      items: { type: "string" },
      description: "Reference image URLs.",
    },
    image: { type: "string", description: "URL of the first frame image." },
  },
};

/**
 * Runs one generation up to its submit and returns the body sent. Each test
 * uses its own model id: the schema lookup caches per id.
 */
async function submit(modelId: string, overrides: Partial<GenerationInput>, schemaAvailable = true) {
  let submitted: Record<string, unknown> = {};
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith("/models")) {
      if (!schemaAvailable) return new Response("unavailable", { status: 500 });
      return new Response(JSON.stringify({
        data: [{ model_id: modelId, api_schema: { api_schemas: [{ request_schema: requestSchema }] } }],
      }));
    }
    submitted = JSON.parse(String(init?.body));
    // The run stops here: only the submitted body is under test.
    return new Response(JSON.stringify({ message: "stop" }), { status: 400 });
  }));

  await generateWithWaveSpeed("test", "synthetic-key", {
    model: { id: modelId, name: "Wan 3.0", provider: "wavespeed", description: null, capabilities: ["image-to-video"] },
    prompt: "A banana on a dark table",
    images: [],
    ...overrides,
  });
  return submitted;
}

describe("WaveSpeed list inputs", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends every connected reference image, in order", async () => {
    const body = await submit("test/r2v-many", {
      dynamicInputs: { reference_images: ["https://example.com/first.png", "https://example.com/second.png"] },
    });
    expect(body.reference_images).toEqual(["https://example.com/first.png", "https://example.com/second.png"]);
    expect(body.prompt).toBe("A banana on a dark table");
  });

  it("wraps a single connected reference image in a list", async () => {
    const body = await submit("test/r2v-one", {
      dynamicInputs: { reference_images: "https://example.com/only.png" },
    });
    expect(body.reference_images).toEqual(["https://example.com/only.png"]);
  });

  it("sends one value for an input the schema types as single", async () => {
    const body = await submit("test/r2v-single", {
      dynamicInputs: { image: ["https://example.com/frame.png"] },
    });
    expect(body.image).toBe("https://example.com/frame.png");
  });

  it("without a schema, treats only \"images\" as a list", async () => {
    const body = await submit("test/no-schema", {
      dynamicInputs: {
        images: "https://example.com/edit.png",
        image: ["https://example.com/frame.png"],
      },
    }, false);
    expect(body.images).toEqual(["https://example.com/edit.png"]);
    expect(body.image).toBe("https://example.com/frame.png");
  });
});
