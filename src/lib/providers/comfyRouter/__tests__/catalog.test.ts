import { afterEach, expect, it, vi } from "vitest";
import { comfyRouterProviderModels, resolveRouterModel } from "../catalog";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("only lists and resolves supported Meshy models even if the Router lists older ones", async () => {
  const supported = ["meshy/meshy-6", "meshy/meshy-7.1"];
  const retired = ["meshy/meshy-5", "meshy/meshy-7"];
  const routerModels = [...supported, ...retired].map((id) => ({ id }));
  const fetchMock = vi.fn()
    .mockImplementationOnce(() => Promise.resolve(Response.json({ data: routerModels })))
    .mockImplementation(() => Promise.resolve(Response.json({ paths: {} })));
  vi.stubGlobal("fetch", fetchMock);

  const key = "comfy-key";
  const models = await comfyRouterProviderModels(key);
  expect(models.map(({ id }) => id).sort()).toEqual(supported);

  for (const id of supported) {
    await expect(resolveRouterModel(id, key)).resolves.toMatchObject({ binding: { id } });
  }
  for (const id of retired) {
    await expect(resolveRouterModel(id, key)).resolves.toBeNull();
  }
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "https://api.comfy.org/v2/models?limit=100",
    ...supported.map((id) => `https://api.comfy.org/v2/models/${id}/openapi.json`),
  ]);
});
