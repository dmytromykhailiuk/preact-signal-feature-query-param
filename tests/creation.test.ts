import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFeatureQueryParam } from "../src";
import { setSearch, uniqueName } from "./helpers";

beforeEach(() => {
  setSearch("");
  localStorage.clear();
});

describe("createFeatureQueryParam", () => {
  it("starts at the default value, before init", () => {
    const feature = createFeatureQueryParam(uniqueName(), {
      availableValues: ["en", "fr"],
      defaultValue: "en",
    });

    expect(feature.signal$.value).toBe("en");
    expect(feature.raw$.value).toBe("en");
    expect(feature.peek()).toBe("en");
    expect(feature.isInitialized()).toBe(false);
  });

  it("exposes its identity", () => {
    const name = uniqueName();
    const feature = createFeatureQueryParam(name, { defaultValue: "en" });

    expect(feature.queryParamName).toBe(name);
    expect(feature.storageKey).toBe(name);
    expect(feature.defaultValue).toBe("en");
  });

  it("persists under a custom storage key", () => {
    const key = uniqueName("key");
    const feature = createFeatureQueryParam<string>(uniqueName(), {
      defaultValue: "en",
      storageKey: key,
    });

    feature.update("fr");

    expect(feature.storageKey).toBe(key);
    expect(localStorage.getItem(key)).toBe("fr");
  });

  it("touches no storage at all with persist: false", () => {
    const name = uniqueName();
    const feature = createFeatureQueryParam<string>(name, {
      defaultValue: "en",
      persist: false,
    });

    feature.update("fr");
    feature.init({ search: `${name}=de` });

    expect(feature.storageKey).toBeNull();
    expect(localStorage.getItem(name)).toBeNull();
    expect(Object.keys(localStorage)).toHaveLength(0);
    expect(feature.signal$.value).toBe("de");
  });

  it("throws when the default value fails availableValues", () => {
    expect(() =>
      createFeatureQueryParam(uniqueName(), {
        availableValues: ["en", "fr"],
        defaultValue: "de",
      }),
    ).toThrow(/defaultValue "de" is not a valid value/);
  });

  it("throws when the default value fails the validator", () => {
    expect(() =>
      createFeatureQueryParam(uniqueName(), {
        defaultValue: "nope",
        validator: (value) => value.startsWith("v"),
      }),
    ).toThrow(/is not a valid value/);
  });

  it("throws when two features claim the same storage key", () => {
    const name = uniqueName();
    createFeatureQueryParam(name, { defaultValue: "en" });

    expect(() => createFeatureQueryParam(name, { defaultValue: "en" })).toThrow(
      `Storage "${name}" already exists`,
    );
  });

  it("lets a second feature share a query param under another storage key", () => {
    const name = uniqueName();
    createFeatureQueryParam(name, { defaultValue: "en" });

    expect(() =>
      createFeatureQueryParam(name, { defaultValue: "en", storageKey: uniqueName("key") }),
    ).not.toThrow();
  });

  it("is frozen — its methods cannot be swapped out", () => {
    const feature = createFeatureQueryParam(uniqueName(), { defaultValue: "en" });

    expect(Object.isFrozen(feature)).toBe(true);
    expect(() => {
      // @ts-expect-error intentional runtime probe
      feature.update = () => true;
    }).toThrow();
  });

  it("validates through availableValues and the validator together", () => {
    const feature = createFeatureQueryParam(uniqueName(), {
      availableValues: ["a", "b", "c"],
      defaultValue: "a",
      validator: (value) => value !== "c",
    });

    expect(feature.isValid("a")).toBe(true);
    expect(feature.isValid("c")).toBe(false); // rejected by the validator
    expect(feature.isValid("d")).toBe(false); // rejected by availableValues
    expect(feature.isValid(undefined)).toBe(false);
    expect(feature.isValid(1)).toBe(false);
  });

  it("does not call the validator for values outside availableValues", () => {
    const validator = vi.fn(() => true);
    const feature = createFeatureQueryParam(uniqueName(), {
      availableValues: ["a"],
      defaultValue: "a",
      validator,
    });
    validator.mockClear();

    feature.isValid("zzz");

    expect(validator).not.toHaveBeenCalled();
  });
});
