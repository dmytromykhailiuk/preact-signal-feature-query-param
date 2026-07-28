import { useComputed } from "@preact/signals";
import { Show } from "@preact/signals/utils";
import { act, cleanup, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFeatureQueryParam } from "../src";
import { setSearch, uniqueName } from "./helpers";

const renders = vi.fn();

beforeEach(() => {
  setSearch("");
  localStorage.clear();
  renders.mockClear();
});

afterEach(cleanup);

describe("binding a feature into a component", () => {
  it("updates the DOM without re-rendering the component", () => {
    const feature = createFeatureQueryParam(uniqueName("lang"), {
      availableValues: ["en", "fr", "de"],
      defaultValue: "en",
    });

    function Label() {
      renders();
      return <span>{feature.signal$}</span>;
    }

    const { container } = render(<Label />);
    expect(container.textContent).toBe("en");
    expect(renders).toHaveBeenCalledTimes(1);

    act(() => {
      feature.update("fr");
    });

    expect(container.textContent).toBe("fr");
    expect(renders).toHaveBeenCalledTimes(1); // the text node changed, not the component
  });

  it("drives an attribute the same way", () => {
    const name = uniqueName("theme");
    const feature = createFeatureQueryParam(name, {
      availableValues: ["light", "dark"],
      defaultValue: "light",
    });

    function Themed() {
      renders();
      return <div data-theme={feature.signal$} />;
    }

    const { container } = render(<Themed />);
    const div = container.firstElementChild as HTMLElement;
    expect(div.getAttribute("data-theme")).toBe("light");

    act(() => {
      feature.init({ search: `${name}=dark` });
    });

    expect(div.getAttribute("data-theme")).toBe("dark");
    expect(renders).toHaveBeenCalledTimes(1);
  });

  it("gates a branch through Show, on a mapped boolean", () => {
    const name = uniqueName("upload");
    const feature = createFeatureQueryParam<"true" | "false", boolean>(name, {
      availableValues: ["true", "false"],
      defaultValue: "false",
      valueMapper: (value) => value === "true",
    });

    function Uploader() {
      renders();
      return (
        <Show when={feature.signal$} fallback={<p>hidden</p>}>
          <p>upload</p>
        </Show>
      );
    }

    const { container } = render(<Uploader />);
    expect(container.textContent).toBe("hidden");

    act(() => {
      feature.update("true");
    });

    expect(container.textContent).toBe("upload");
    expect(renders).toHaveBeenCalledTimes(1);
  });

  it("composes with a local computed", () => {
    const name = uniqueName("resolution");
    const feature = createFeatureQueryParam<"fullhd" | "4k", { width: number; height: number }>(
      name,
      {
        availableValues: ["fullhd", "4k"],
        defaultValue: "fullhd",
        valueMapper: (value) =>
          value === "4k" ? { width: 3840, height: 2160 } : { width: 1920, height: 1080 },
      },
    );

    function Camera() {
      renders();
      const label = useComputed(() => `${feature.signal$.value.width}px`);
      return <span>{label}</span>;
    }

    const { container } = render(<Camera />);
    expect(container.textContent).toBe("1920px");

    act(() => {
      feature.update("4k");
    });

    expect(container.textContent).toBe("3840px");
    expect(renders).toHaveBeenCalledTimes(1);
  });
});
