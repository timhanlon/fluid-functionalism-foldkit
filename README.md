# Fluid Functionalism Foldkit & Effect UI

A port of [Micka Touillaud](https://x.com/micka_design)'s [Fluid Functionalism](https://www.fluidfunctionalism.com/) to **Effect UI** (`@effect/ui` / `@effect/ui-kit`) and **Foldkit** (`@foldkit/ui`), completed mostly by GPT-6.1 Sol, with some input from Opus 5.5.

Thanks to Micka for his blessing to release this, and Devin Jameson for his encouragement and feedback.

Demo site is at [fff.timhanlon.com](https://fff.timhanlon.com).

## Layout

Components are split into two flavours — similar to upstream's Radix and Base UI — with framework-neutral CSS, DOM behaviour, and state shared between them:

- `registry/effect-ui/` — Effect UI components (`@effect/ui-kit`)
- `registry/foldkit/` — Foldkit components (`@foldkit/ui`)
- `registry/shared/` — framework-neutral styles, DOM behaviour, and state
- `registry/starter-effect-ui/` & `registry/starter/` — starter templates for each flavour

## Caveats

- The Effect UI flavour currently depends on preview builds of `@effect/ui` and `@effect/ui-kit` from `pkg.pr.new`
- For a jank-free Foldkit experience, you’ll need to patch Foldkit - see [PR #1711](https://github.com/foldkit/foldkit/pull/1711) & a [repro courtesy of Opus 5.5](https://github.com/timhanlon/foldkit-perf)
- The Foldkit Breadcrumb, ColorPicker, Combobox, and Dropdown components require a patch to Foldkit UI (included under `patches/`)
- I have not read the code yet
