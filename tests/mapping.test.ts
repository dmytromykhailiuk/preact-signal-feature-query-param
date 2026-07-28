import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFeatureQueryParam } from "../src";
import { setSearch, uniqueName } from "./helpers";

beforeEach(() => {
  setSearch("");
  localStorage.clear();
});

describe("valueMapper", () => {
  it("maps the raw string to the exposed value", () => {
    const name = uniqueName("upload");
    const feature = createFeatureQueryParam<"true" | "false", boolean>(name, {
      availableValues: ["true", "false"],
      defaultValue: "false",
      valueMapper: (value) => value === "true",
    });

    expect(feature.signal$.value).toBe(false);

    feature.init({ search: `${name}=true` });

    expect(feature.signal$.value).toBe(true);
    expect(feature.raw$.value).toBe("true");
  });

  it("keeps the raw string in storage, not the mapped value", () => {
    const name = uniqueName("upload");
    const feature = createFeatureQueryParam<"true" | "false", boolean>(name, {
      availableValues: ["true", "false"],
      defaultValue: "false",
      valueMapper: (value) => value === "true",
    });

    feature.update("true");

    expect(localStorage.getItem(name)).toBe("true");
  });

  it("maps into a structure", () => {
    const name = uniqueName("resolution");
    const feature = createFeatureQueryParam<"fullhd" | "4k", { width: number; height: number }>(
      name,
      {
        availableValues: ["fullhd", "4k"],
        defaultValue: "4k",
        valueMapper: (value) =>
          value === "4k" ? { width: 3840, height: 2160 } : { width: 1920, height: 1080 },
      },
    );

    expect(feature.signal$.value).toEqual({ width: 3840, height: 2160 });

    feature.update("fullhd");

    expect(feature.signal$.value).toEqual({ width: 1920, height: 1080 });
  });

  it("runs lazily, and only when the raw value changed", () => {
    const valueMapper = vi.fn((value: "a" | "b") => value.toUpperCase());
    const feature = createFeatureQueryParam<"a" | "b", string>(uniqueName(), {
      availableValues: ["a", "b"],
      defaultValue: "a",
      valueMapper,
    });

    // A computed nobody reads is never evaluated.
    expect(valueMapper).not.toHaveBeenCalled();

    expect(feature.signal$.value).toBe("A");
    expect(feature.signal$.value).toBe("A");
    expect(valueMapper).toHaveBeenCalledTimes(1);

    feature.update("b");
    expect(feature.signal$.value).toBe("B");
    expect(valueMapper).toHaveBeenCalledTimes(2);

    feature.update("b"); // same value again
    expect(feature.signal$.value).toBe("B");
    expect(valueMapper).toHaveBeenCalledTimes(2);
  });

  it("is never handed a value that failed validation", () => {
    const valueMapper = vi.fn((value: "a" | "b") => value.toUpperCase());
    const name = uniqueName();
    const feature = createFeatureQueryParam<"a" | "b", string>(name, {
      availableValues: ["a", "b"],
      defaultValue: "a",
      valueMapper,
    });

    feature.init({ search: `${name}=zzz` });
    feature.update("zzz" as "a");

    expect(feature.signal$.value).toBe("A");
    expect(valueMapper).toHaveBeenCalledTimes(1);
    expect(valueMapper).toHaveBeenCalledWith("a");
  });
});

describe("without a valueMapper", () => {
  it("exposes the raw value as-is", () => {
    const name = uniqueName("lang");
    const feature = createFeatureQueryParam(name, {
      availableValues: ["en", "fr"],
      defaultValue: "en",
    });

    feature.init({ search: `${name}=fr` });

    expect(feature.signal$.value).toBe("fr");
    expect(feature.raw$.value).toBe("fr");
  });
});

describe("validator", () => {
  it("accepts an open-ended set of values", () => {
    const name = uniqueName("build");
    const feature = createFeatureQueryParam<string>(name, {
      defaultValue: "stable",
      validator: (value) => /^[a-z]+$/.test(value),
    });

    feature.init({ search: `${name}=canary` });
    expect(feature.signal$.value).toBe("canary");

    expect(feature.update("Canary-1")).toBe(false);
    expect(feature.signal$.value).toBe("canary");
  });

  it("is asked about every value that reaches the feature", () => {
    const validator = vi.fn(() => true);
    const name = uniqueName();
    const feature = createFeatureQueryParam<string>(name, { defaultValue: "a", validator });
    validator.mockClear();

    feature.init({ search: `${name}=b` });
    feature.update("c");

    expect(validator.mock.calls.flat()).toEqual(["b", "c"]);
  });
});
