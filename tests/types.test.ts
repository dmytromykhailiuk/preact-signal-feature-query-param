import type { ReadonlySignal } from "@preact/signals";
import { describe, expect, expectTypeOf, it } from "vitest";
import { type FeatureQueryParam, createFeatureQueryParam } from "../src";
import { uniqueName } from "./helpers";

type Language = "en" | "fr" | "de";

describe("type inference", () => {
  it("infers the raw type from availableValues", () => {
    const feature = createFeatureQueryParam(uniqueName(), {
      availableValues: ["en", "fr", "de"],
      defaultValue: "en",
    });

    expectTypeOf(feature.signal$).toEqualTypeOf<ReadonlySignal<Language>>();
    expectTypeOf(feature.raw$).toEqualTypeOf<ReadonlySignal<Language>>();
    expectTypeOf(feature.peek()).toEqualTypeOf<Language>();
    expectTypeOf(feature.defaultValue).toEqualTypeOf<Language>();
  });

  it("takes the raw type from an explicit type argument", () => {
    const feature = createFeatureQueryParam<Language>(uniqueName(), { defaultValue: "en" });

    expectTypeOf(feature.signal$).toEqualTypeOf<ReadonlySignal<Language>>();
  });

  it("exposes the mapped type, with the raw one still reachable", () => {
    const feature = createFeatureQueryParam<"true" | "false", boolean>(uniqueName(), {
      availableValues: ["true", "false"],
      defaultValue: "false",
      valueMapper: (value) => value === "true",
    });

    expectTypeOf(feature.signal$).toEqualTypeOf<ReadonlySignal<boolean>>();
    expectTypeOf(feature.raw$).toEqualTypeOf<ReadonlySignal<"true" | "false">>();
    expectTypeOf(feature.peek()).toEqualTypeOf<boolean>();
  });

  it("infers the mapped type from the mapper alone", () => {
    const feature = createFeatureQueryParam(uniqueName(), {
      availableValues: ["small", "large"],
      defaultValue: "small",
      valueMapper: (value): number => (value === "large" ? 32 : 16),
    });

    expectTypeOf(feature.signal$).toEqualTypeOf<ReadonlySignal<number>>();
    expectTypeOf(feature.raw$).toEqualTypeOf<ReadonlySignal<"small" | "large">>();
  });

  it("types the mapper's argument as the raw value", () => {
    createFeatureQueryParam<Language, string>(uniqueName(), {
      availableValues: ["en", "fr", "de"],
      defaultValue: "en",
      valueMapper: (value) => {
        expectTypeOf(value).toEqualTypeOf<Language>();
        return value.toUpperCase();
      },
    });
  });

  it("types the validator's argument as the raw value", () => {
    createFeatureQueryParam<Language>(uniqueName(), {
      defaultValue: "en",
      validator: (value) => {
        expectTypeOf(value).toEqualTypeOf<Language>();
        return true;
      },
    });
  });

  it("describes the whole feature through FeatureQueryParam", () => {
    const feature = createFeatureQueryParam<"true" | "false", boolean>(uniqueName(), {
      availableValues: ["true", "false"],
      defaultValue: "false",
      valueMapper: (value) => value === "true",
    });

    expectTypeOf(feature).toMatchTypeOf<FeatureQueryParam<"true" | "false", boolean>>();
    expectTypeOf(feature.afterInit()).toEqualTypeOf<Promise<void>>();
    expectTypeOf(feature.update).returns.toEqualTypeOf<boolean>();
    expectTypeOf(feature.reset).returns.toEqualTypeOf<void>();
    expectTypeOf(feature.storageKey).toEqualTypeOf<string | null>();
  });
});

describe("type errors", () => {
  const feature = createFeatureQueryParam(uniqueName(), {
    availableValues: ["en", "fr", "de"],
    defaultValue: "en",
  });

  it("rejects a value outside the raw type", () => {
    // @ts-expect-error — "es" is not a Language
    feature.update("es");
  });

  it("refuses to write through the exposed signals — at compile time and at runtime", () => {
    expect(() => {
      // @ts-expect-error — signal$ is read-only
      feature.signal$.value = "fr";
    }).toThrow();
    expect(() => {
      // @ts-expect-error — raw$ is read-only
      feature.raw$.value = "fr";
    }).toThrow();
  });

  it("requires a default value", () => {
    expect(() =>
      // @ts-expect-error — defaultValue is required
      createFeatureQueryParam(uniqueName(), { availableValues: ["en"] }),
    ).toThrow(/is not a valid value/);
  });

  it("requires a mapper as soon as the exposed type differs", () => {
    createFeatureQueryParam<"true" | "false", boolean>(
      uniqueName(),
      // @ts-expect-error — valueMapper is the only thing that can produce a boolean
      { availableValues: ["true", "false"], defaultValue: "false" },
    );
  });

  it("keeps the mapper's return type honest", () => {
    createFeatureQueryParam<"true" | "false", boolean>(uniqueName(), {
      availableValues: ["true", "false"],
      defaultValue: "false",
      // @ts-expect-error — a string is not a boolean
      valueMapper: (value) => `${value}!`,
    });
  });

  it("narrows through isValid", () => {
    const value: unknown = "fr";

    if (feature.isValid(value)) {
      expectTypeOf(value).toEqualTypeOf<Language>();
    }
  });
});
