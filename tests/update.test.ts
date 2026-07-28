import { effect } from "@preact/signals";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFeatureQueryParam } from "../src";
import { setSearch, uniqueName } from "./helpers";

const createLanguage = (name = uniqueName("lang")) =>
  createFeatureQueryParam(name, {
    availableValues: ["en", "fr", "de"],
    defaultValue: "en",
  });

beforeEach(() => {
  setSearch("");
  localStorage.clear();
});

describe("update", () => {
  it("moves the signal and persists the value", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);
    feature.init();

    expect(feature.update("fr")).toBe(true);

    expect(feature.signal$.value).toBe("fr");
    expect(localStorage.getItem(name)).toBe("fr");
  });

  it("rejects a value outside availableValues and changes nothing", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);
    feature.init();

    // @ts-expect-error — "es" is not one of the available values
    expect(feature.update("es")).toBe(false);

    expect(feature.signal$.value).toBe("en");
    expect(localStorage.getItem(name)).toBeNull();
  });

  it("rejects a value the validator turns down", () => {
    const feature = createFeatureQueryParam<string>(uniqueName(), {
      defaultValue: "v1",
      validator: (value) => value.startsWith("v"),
    });

    expect(feature.update("v2")).toBe(true);
    expect(feature.update("x2")).toBe(false);
    expect(feature.signal$.value).toBe("v2");
  });

  it("writes through to storage, where the next session picks it up", () => {
    const name = uniqueName("lang");

    createLanguage(name).update("de");

    // Nothing else is needed for the next session: init() reads exactly this
    // key back — see the storage fallback in init.test.ts.
    expect(localStorage.getItem(name)).toBe("de");
  });

  it("is picked up by a later init when the URL is silent", () => {
    const feature = createLanguage();
    feature.update("fr");

    feature.init();

    expect(feature.signal$.value).toBe("fr");
  });

  it("notifies subscribers exactly once per accepted write", () => {
    const feature = createLanguage();
    const seen: string[] = [];
    feature.signal$.subscribe((value) => seen.push(value));

    feature.update("fr");
    feature.update("es" as "fr");
    feature.update("de");

    expect(seen).toEqual(["en", "fr", "de"]);
  });
});

describe("reset", () => {
  it("returns to the default and drops the persisted value", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);
    feature.update("fr");

    feature.reset();

    expect(feature.signal$.value).toBe("en");
    expect(localStorage.getItem(name)).toBeNull();
  });

  it("makes the next init fall back to the default again", () => {
    const feature = createLanguage();
    feature.update("fr");
    feature.reset();

    feature.init();

    expect(feature.signal$.value).toBe("en");
  });

  it("leaves other features untouched", () => {
    const other = uniqueName("lang");
    const otherFeature = createLanguage(other);
    otherFeature.update("de");

    createLanguage().reset();

    expect(otherFeature.signal$.value).toBe("de");
    expect(localStorage.getItem(other)).toBe("de");
  });
});

describe("peek", () => {
  it("reads the current value without subscribing to it", () => {
    const feature = createLanguage();
    const run = vi.fn();

    effect(() => {
      feature.peek();
      run();
    });
    expect(run).toHaveBeenCalledTimes(1);

    feature.update("fr");

    expect(run).toHaveBeenCalledTimes(1); // no dependency was recorded
    expect(feature.peek()).toBe("fr");
  });
});
