// @vitest-environment node

import { describe, expect, it } from "vitest";
import { createFeatureQueryParam } from "../src";

/**
 * No `window`, no `location`, no `localStorage` — the module has to import,
 * create features and resolve values on the server without a guard in sight.
 */
describe("without a DOM", () => {
  it("creates a feature and serves the default value", () => {
    const feature = createFeatureQueryParam("ssr-lang", {
      availableValues: ["en", "fr"],
      defaultValue: "en",
    });

    feature.init();

    expect(feature.signal$.value).toBe("en");
    expect(feature.isInitialized()).toBe(true);
  });

  it("still honours a search string handed in explicitly", () => {
    const feature = createFeatureQueryParam("ssr-explicit", {
      availableValues: ["en", "fr"],
      defaultValue: "en",
    });

    // On the server the request URL is the only source of truth there is.
    feature.init({ search: "https://example.com/page?ssr-explicit=fr" });

    expect(feature.signal$.value).toBe("fr");
  });

  it("maps values as it does in a browser", () => {
    const feature = createFeatureQueryParam<"true" | "false", boolean>("ssr-upload", {
      availableValues: ["true", "false"],
      defaultValue: "false",
      valueMapper: (value) => value === "true",
    });

    feature.init({ search: "?ssr-upload=true" });

    expect(feature.signal$.value).toBe(true);
  });

  it("keeps update and reset working against the in-memory fallback", async () => {
    const feature = createFeatureQueryParam("ssr-theme", {
      availableValues: ["light", "dark"],
      defaultValue: "light",
    });

    feature.init();
    await feature.afterInit();

    expect(feature.update("dark")).toBe(true);
    expect(feature.signal$.value).toBe("dark");

    feature.reset();
    expect(feature.signal$.value).toBe("light");
  });
});
