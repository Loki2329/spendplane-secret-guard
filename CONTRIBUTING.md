# Contributing

This is a dependency-free Manifest V3 extension. Source is plain JavaScript with no build step. Run `npm test` before proposing a change.

## Add a detection rule

1. Add a precise, global regular expression and a stable lowercase `id`, readable `label`, and numbered `placeholder` to `src/rules.js`.
2. Prefer provider-specific prefixes. If a format is generic, require nearby provider context in `keywords` or include an assignment name in the expression. Use `src/detector.js` only when validation needs a custom check, such as entropy for environment variable values.
3. Add a runtime-built fake positive to `positives` in `tests/detector.test.js`, plus an assertion that common prose and false-positive samples remain clear.
4. Do not add realistic credentials to source, tests, documentation, screenshots, or commit messages. Construct fake material at runtime.
5. Keep all source local. The network API check in the test suite must continue to pass.
