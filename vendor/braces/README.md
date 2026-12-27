# InterviewAI patched braces

This private package provides a locally patched copy of `braces@3.0.3`, installed
as `braces` through the root dependency and `$braces` override. It is named
`@interview-ai/braces` with version `3.0.3-interview-ai.1` to distinguish it from
the affected release and installs from this repository.

The patch guards brace and parenthesis nesting, AST recursion, cyclic parent
references, and the hard depth cap. See `LICENSE` for the dependency's MIT
license.

The root `.npmrc` sets `install-links=true` so clean installs pack this local
dependency into `node_modules` consistently. Run `npm ci` after changing these
files.

## Replacing the patch

Once a fixed `braces` release passes the application's security regression tests,
replace the local dependency with that release, remove the override and this
directory, regenerate the lockfile, and run the audit, unit tests, browser tests,
and build. Do not drop the guards solely because an advisory no longer matches a
version number.
