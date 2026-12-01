<p align="center"><img src="brand/noesis-mark.png" alt="NOESIS" width="120"></p>

# NOESIS

A browser-based, no-code way to do what people usually do in notebooks: load a CSV, clean it, train a model, check it honestly, and export it. Your data stays on your computer. Suggestions for the next step come from explicit, explainable rules, and training is shown live as it happens.

**Status:** the first five build phases are done: foundations, data in, prepare, train and finish, then a hardening pass. You can take a CSV through all fourteen screens to an exported model and predictions. Cross-browser testing, accessibility work and first-use help are still to come. **[What it does and what it cannot do yet](docs/capabilities.md)** lists the workflow, the features, the eleven models and the limits.

## What it does

- A guided wizard from CSV to exported model, with an Expert mode for people who want every parameter.
- Everything runs locally in the browser (Python in WebAssembly); nothing is uploaded. An optional local companion program is planned for speed, GPU use and larger files.
- Leakage protection built in: steps that learn from data cannot see the test rows, and every opening of the test set is logged.
- Live training views that match what the algorithm is really doing (neural network layers, tree growth, ensembles).
- Exports the model, a plain Python script, a notebook and a model card, and predicts for new rows on your computer.
- Reproducible: every result is tied to a hash of the data, the settings and the engine version.

## Where things are

| Path | What it holds |
|---|---|
| [docs/](docs/README.md) | Design documents, architecture decisions, research and the roadmap. Start with the index. |
| [experiments/engine-spike/](experiments/engine-spike/README.md) | The experiment that tested running Python in the browser, with results |
| [packages/schema/](packages/schema) | The pipeline JSON Schema |
| [docs/capabilities.md](docs/capabilities.md) | What the tool does and does not do today |
| `packages/*`, `apps/web` | Product code |
| [brand/](brand/README.md) | Logo mark and colour notes |
| [scripts/](scripts) | Repository tooling (link checker) |

## Roadmap

See [docs/planning/roadmap.md](docs/planning/roadmap.md) and the tech stack in [docs/architecture/tech-stack.md](docs/architecture/tech-stack.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE)
