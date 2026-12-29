# QueueIQ engineering guide

Work on queueiq-v2. Keep the root Streamlit V1 entrypoints, sample and weights compatible. Never publish, push or provision services without the owner's approval. Read docs/PLAN.md and docs/ARCHITECTURE.md before changing a contract.

- Use Python for inference and typed React for the browser. Keep pure domain logic separate from rendering. Pin the JS dependency tree with package-lock.json.
- Use media timestamps in seconds for video. Distinguish waiting, service and total dwell. A lost track is an unknown outcome. Never count people as servers.
- Label observed, inferred, replayed and simulated values. Do not invent accuracy or pilot metrics. Include source, sample size and limitations in reports.
- Keep frames on device by default. Never commit private recordings, credentials, session tokens or identifying logs. Check rights before publishing media or model weights.
- Run npm run check, npm run build and python -m unittest discover -s tests before handoff. Check a narrow and wide browser, replay seek, source switching and keyboard operation. Record regressions and update status in docs/PLAN.md.
- For a release verify docs/EVALUATION.md and SECURITY.md. Keep generated builds and local media outside Git.