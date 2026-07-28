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

describe("isInitialized", () => {
  it("flips on init", () => {
    const feature = createLanguage();

    expect(feature.isInitialized()).toBe(false);
    feature.init();
    expect(feature.isInitialized()).toBe(true);
  });

  it("does not subscribe the caller to anything", () => {
    const feature = createLanguage();
    const run = vi.fn();

    effect(() => {
      feature.isInitialized();
      run();
    });

    feature.init();

    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("afterInit", () => {
  it("resolves once init has run", async () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);
    let resolved = false;

    const ready = feature.afterInit().then(() => {
      resolved = true;
    });

    await Promise.resolve();
    expect(resolved).toBe(false);

    feature.init({ search: `${name}=fr` });
    await ready;

    expect(resolved).toBe(true);
    expect(feature.signal$.value).toBe("fr");
  });

  it("resolves immediately when init already ran", async () => {
    const feature = createLanguage();
    feature.init();

    await expect(feature.afterInit()).resolves.toBeUndefined();
  });

  it("releases every waiter", async () => {
    const feature = createLanguage();
    const waiters = [feature.afterInit(), feature.afterInit(), feature.afterInit()];

    feature.init();

    await expect(Promise.all(waiters)).resolves.toHaveLength(3);
  });

  it("sees the resolved value the moment it resolves", async () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);
    localStorage.setItem(name, "de");

    const seen = feature.afterInit().then(() => feature.peek());
    feature.init();

    await expect(seen).resolves.toBe("de");
  });
});

describe("consistency", () => {
  it("moves the value and the init flag in one batch", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);
    localStorage.setItem(name, "fr");
    const snapshots: Array<[boolean, string]> = [];

    effect(() => {
      snapshots.push([feature.isInitialized(), feature.raw$.value]);
    });

    feature.init();

    // One effect run for the write, never an intermediate state where the
    // feature reports "initialized" while still holding the default.
    expect(snapshots).toEqual([
      [false, "en"],
      [true, "fr"],
    ]);
  });
});
