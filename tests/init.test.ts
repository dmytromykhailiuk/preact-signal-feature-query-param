import { beforeEach, describe, expect, it } from "vitest";
import { createFeatureQueryParam } from "../src";
import { setSearch, uniqueName } from "./helpers";

const languages = ["en", "fr", "de"] as const;

const createLanguage = (name = uniqueName("lang")) =>
  createFeatureQueryParam(name, {
    availableValues: languages,
    defaultValue: "en",
  });

beforeEach(() => {
  setSearch("");
  localStorage.clear();
});

describe("init — resolution order", () => {
  it("takes the value from the URL", () => {
    const name = uniqueName("lang");
    setSearch(`${name}=fr`);
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("fr");
  });

  it("persists what the URL carried, so it survives navigation away", () => {
    const name = uniqueName("lang");
    setSearch(`${name}=de`);
    const feature = createLanguage(name);

    feature.init();

    expect(localStorage.getItem(name)).toBe("de");
  });

  it("falls back to the persisted value when the URL says nothing", () => {
    const name = uniqueName("lang");
    localStorage.setItem(name, "fr");
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("fr");
  });

  it("falls back to the default when neither the URL nor storage has a value", () => {
    const feature = createLanguage();

    feature.init();

    expect(feature.signal$.value).toBe("en");
  });

  it("does not persist the default it fell back to", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);

    feature.init();

    // Nothing was chosen, so nothing is written — a later change of
    // `defaultValue` still reaches returning users.
    expect(localStorage.getItem(name)).toBeNull();
  });

  it("prefers the URL over the persisted value", () => {
    const name = uniqueName("lang");
    localStorage.setItem(name, "fr");
    setSearch(`${name}=de`);
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("de");
    expect(localStorage.getItem(name)).toBe("de");
  });
});

describe("init — invalid values", () => {
  it("ignores an unknown value in the URL", () => {
    const name = uniqueName("lang");
    setSearch(`${name}=klingon`);
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("en");
    expect(localStorage.getItem(name)).toBeNull();
  });

  it("ignores an empty value in the URL", () => {
    const name = uniqueName("lang");
    setSearch(`${name}=`);
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("en");
  });

  it("falls through the URL to the persisted value", () => {
    const name = uniqueName("lang");
    localStorage.setItem(name, "fr");
    setSearch(`${name}=klingon`);
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("fr");
    expect(localStorage.getItem(name)).toBe("fr");
  });

  it("drops a persisted value that no longer validates", () => {
    const name = uniqueName("lang");
    localStorage.setItem(name, "es"); // a variant this build no longer ships
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("en");
    expect(localStorage.getItem(name)).toBeNull();
  });
});

describe("init — withReset", () => {
  it("drops the persisted value and returns to the default", () => {
    const name = uniqueName("lang");
    localStorage.setItem(name, "fr");
    const feature = createLanguage(name);

    feature.init({ withReset: true });

    expect(feature.signal$.value).toBe("en");
    expect(localStorage.getItem(name)).toBeNull();
  });

  it("still lets the URL win", () => {
    const name = uniqueName("lang");
    localStorage.setItem(name, "fr");
    setSearch(`${name}=de`);
    const feature = createLanguage(name);

    feature.init({ withReset: true });

    expect(feature.signal$.value).toBe("de");
    expect(localStorage.getItem(name)).toBe("de");
  });
});

describe("init — where the query string comes from", () => {
  it("reads location.search by default", () => {
    const name = uniqueName("lang");
    setSearch(`other=1&${name}=fr&more=2`);
    const feature = createLanguage(name);

    feature.init();

    expect(feature.signal$.value).toBe("fr");
  });

  it("accepts an explicit search string, with or without the leading ?", () => {
    const withMark = createLanguage("explicit-a");
    withMark.init({ search: "?explicit-a=fr" });
    expect(withMark.signal$.value).toBe("fr");

    const without = createLanguage("explicit-b");
    without.init({ search: "explicit-b=de" });
    expect(without.signal$.value).toBe("de");
  });

  it("accepts a full URL", () => {
    const feature = createLanguage("from-url");
    feature.init({ search: "https://example.com/some/path?from-url=fr&x=1" });
    expect(feature.signal$.value).toBe("fr");
  });

  it("accepts a hash, for hash-based routers", () => {
    const feature = createLanguage("from-hash");
    feature.init({ search: "#/settings?from-hash=de" });
    expect(feature.signal$.value).toBe("de");
  });

  it("ignores a fragment that trails the query string", () => {
    const feature = createLanguage("with-fragment");
    feature.init({ search: "?with-fragment=fr#section" });
    expect(feature.signal$.value).toBe("fr");
  });

  it("decodes percent-encoded values", () => {
    const feature = createFeatureQueryParam("encoded", {
      availableValues: ["a b", "c"],
      defaultValue: "c",
    });

    feature.init({ search: "encoded=a%20b" });

    expect(feature.signal$.value).toBe("a b");
  });

  it("treats an empty search as no value", () => {
    const feature = createLanguage("empty-search");
    feature.init({ search: "" });
    expect(feature.signal$.value).toBe("en");
  });
});

describe("init — repeated calls", () => {
  it("re-resolves against the URL of the moment", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);

    feature.init({ search: `${name}=fr` });
    expect(feature.signal$.value).toBe("fr");

    feature.init({ search: `${name}=de` });
    expect(feature.signal$.value).toBe("de");
  });

  it("keeps the persisted value when the second URL carries nothing", () => {
    const name = uniqueName("lang");
    const feature = createLanguage(name);

    feature.init({ search: `${name}=fr` });
    feature.init({ search: "" });

    expect(feature.signal$.value).toBe("fr");
  });
});
