import { computed, effect, signal, useComputed } from "@preact/signals";
import { For, Show } from "@preact/signals/utils";
import type { ComponentChildren } from "preact";
import { render } from "preact";
import { type FeatureQueryParam, createFeatureQueryParam } from "../src";

/* ── the features under play ──────────────────────────────────────── */

const language = createFeatureQueryParam("language", {
  availableValues: ["en", "pt", "fr"] as const,
  defaultValue: "en",
});

const imageUpload = createFeatureQueryParam<"true" | "false", boolean>(
  "image-upload",
  {
    availableValues: ["true", "false"],
    defaultValue: "false",
    valueMapper: (value) => value === "true",
  }
);

const resolution = createFeatureQueryParam<
  "fullhd" | "4k",
  { width: number; height: number }
>("resolution", {
  availableValues: ["fullhd", "4k"],
  defaultValue: "4k",
  valueMapper: (value) =>
    value === "4k"
      ? { width: 3840, height: 2160 }
      : { width: 1920, height: 1080 },
});

const theme = createFeatureQueryParam("theme", {
  availableValues: ["light", "dark"] as const,
  defaultValue: "light",
});

// A flag driving the page itself: one effect, no component involved.
effect(() => {
  document.documentElement.dataset.theme = theme.raw$.value;
});

type AnyFeature = FeatureQueryParam<any, any>;

const features: AnyFeature[] = [language, imageUpload, resolution, theme];

/* ── log ──────────────────────────────────────────────────────────── */

interface LogLine {
  id: number;
  time: string;
  key: string;
  message: string;
}

let lineId = 0;
const log$ = signal<LogLine[]>([]);

const log = (key: string, message: string) => {
  const line = {
    id: ++lineId,
    time: new Date().toLocaleTimeString(),
    key,
    message,
  };
  log$.value = [line, ...log$.value].slice(0, 60);
};

/* ── a live view of localStorage ──────────────────────────────────── */

const storageVersion$ = signal(0);

const readStorage = (_version: number) =>
  Object.keys(localStorage)
    .sort()
    .map((key) => ({ key, value: localStorage.getItem(key) ?? "" }));

const storageRows$ = computed(() => readStorage(storageVersion$.value));

/** Every action goes through here, so the log and the storage view stay honest. */
const run = (key: string, message: string, action: () => void) => {
  action();
  storageVersion$.value++;
  log(key, message);
};

const storedLabel = (feature: AnyFeature, _version: number) => {
  if (!feature.storageKey) return "not persisted";
  return `storage: ${localStorage.getItem(feature.storageKey) ?? "—"}`;
};

/* ── components — bound to signals, rendered once ─────────────────── */

function ValueButton({
  feature,
  value,
}: {
  feature: AnyFeature;
  value: string;
}) {
  const buttonClass = useComputed(() =>
    feature.raw$.value === value ? "on" : ""
  );

  return (
    <button
      type="button"
      class={buttonClass}
      onClick={() =>
        run(feature.queryParamName, `update("${value}")`, () =>
          feature.update(value)
        )
      }
    >
      {value}
    </button>
  );
}

function FeatureCard({
  feature,
  note,
  values,
  extra,
}: {
  feature: AnyFeature;
  note: string;
  values: readonly string[];
  extra?: ComponentChildren;
}) {
  const mapped = useComputed(() => JSON.stringify(feature.signal$.value));
  const stored = useComputed(() => storedLabel(feature, storageVersion$.value));

  return (
    <div class="card">
      <h2>
        {feature.queryParamName}
        <span class="badge">{stored}</span>
      </h2>
      <p>{note}</p>
      <div class="value">
        raw$: <b>{feature.raw$}</b>
        {"\n"}signal$: <b>{mapped}</b>
      </div>
      <div class="row">
        {values.map((value) => (
          <ValueButton key={value} feature={feature} value={value} />
        ))}
        <button
          type="button"
          class="danger"
          onClick={() =>
            run(feature.queryParamName, "reset()", () => feature.reset())
          }
        >
          reset()
        </button>
      </div>
      {extra}
    </div>
  );
}

function UrlCard() {
  const search = location.search || "—";

  return (
    <div class="card full">
      <h2>
        the URL <span class="badge">{search}</span>
      </h2>
      <p>
        Reload with a param and it wins over everything stored. Drop the param
        and the stored value takes over — until an{" "}
        <code>init({"{ withReset: true }"})</code> throws it away.
      </p>
      <div class="row">
        <a href="?language=fr&image-upload=true&resolution=fullhd&theme=dark">
          <button type="button">reload with all three set</button>
        </a>
        <a href="?language=pt">
          <button type="button">reload with ?language=pt</button>
        </a>
        <a href="?language=klingon">
          <button type="button">reload with an invalid value</button>
        </a>
        <a href={location.pathname}>
          <button type="button">reload with no params</button>
        </a>
      </div>
      <div class="row" style="margin-top: 0.5rem">
        <button
          type="button"
          onClick={() =>
            run("init", "init() — URL, then storage, then default", () => {
              for (const feature of features) feature.init();
            })
          }
        >
          init()
        </button>
        <button
          type="button"
          class="danger"
          onClick={() =>
            run(
              "init",
              "init({ withReset: true }) — persisted values dropped",
              () => {
                for (const feature of features)
                  feature.init({ withReset: true });
              }
            )
          }
        >
          init({"{ withReset: true }"})
        </button>
      </div>
    </div>
  );
}

function LogCard() {
  return (
    <div class="card full">
      <h2>log</h2>
      <div class="log">
        <For each={log$} fallback={<div>nothing yet</div>}>
          {(line) => (
            <div>
              <span class="t">{line.time}</span>
              <span class="k">{line.key}</span>
              {line.message}
            </div>
          )}
        </For>
      </div>
    </div>
  );
}

function StorageCard() {
  return (
    <div class="card full">
      <h2>raw localStorage</h2>
      <table>
        <thead>
          <tr>
            <th>key</th>
            <th>raw value</th>
          </tr>
        </thead>
        <tbody>
          <For each={storageRows$}>
            {(row) => (
              <tr>
                <td>{row.key}</td>
                <td>{row.value}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

let renders = 0;

function App() {
  renders++;

  return (
    <div class="wrap">
      <h1>preact-signal-feature-query-param / playground</h1>
      <p class="sub">
        Component renders so far: <strong>{renders}</strong> — and it stays
        there. Every value below is a signal bound straight to the DOM.
      </p>
      <p class="hint">
        <strong>Try a reload:</strong> the three features were initialised from{" "}
        <code>location.search</code> before this app mounted. A value that came
        from the URL is persisted, so it survives the next reload — with the
        param gone from the address bar.
      </p>

      <div class="grid">
        <FeatureCard
          feature={language}
          values={["en", "pt", "fr"]}
          note="A plain string flag — availableValues and nothing else."
        />
        <FeatureCard
          feature={imageUpload}
          values={["true", "false"]}
          note='"true" / "false" in the URL, a real boolean in the app.'
          extra={
            <Show
              when={imageUpload.signal$}
              fallback={<p style="margin-top:0.7rem">Uploader hidden.</p>}
            >
              <p style="margin-top:0.7rem">
                Uploader visible — gated by &lt;Show&gt;.
              </p>
            </Show>
          }
        />
        <FeatureCard
          feature={resolution}
          values={["fullhd", "4k"]}
          note="Mapped to a structure the app can use directly."
        />
        <FeatureCard
          feature={theme}
          values={["light", "dark"]}
          note="Bound to <html data-theme> through a plain effect — this page repaints as you switch."
        />

        <UrlCard />
        <LogCard />
        <StorageCard />
      </div>
    </div>
  );
}

/* ── boot ─────────────────────────────────────────────────────────── */

for (const feature of features) {
  feature.init();
  log(feature.queryParamName, `init() → ${JSON.stringify(feature.peek())}`);
}

Promise.all(features.map((feature) => feature.afterInit())).then(() =>
  log("afterInit", "every feature resolved — safe to start the app")
);

render(<App />, document.getElementById("app") as HTMLElement);
