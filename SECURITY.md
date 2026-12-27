# Security Policy

## Supported Versions

The following versions of InterviewAI are currently supported with security updates:

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | Yes                |
| < 0.1   | No                 |

## Reporting a Vulnerability

Please do not open public issues for security vulnerabilities. Public disclosure of vulnerabilities may put users at risk.

### How to Report

Report security vulnerabilities by emailing **kavirasu237@gmail.com**.

### What to Include in Your Report

- Description of the vulnerability and its impact
- Steps to reproduce the issue
- Affected versions
- Any suggested remediation (if applicable)
- Your name or handle for acknowledgment (optional)

### Response Timeline

- **48 hours**: We will acknowledge receipt of your report
- **7 days**: We will provide an initial assessment and communicate next steps

We appreciate the security research community's efforts to responsibly disclose vulnerabilities.

## Dependency Security

Install with `npm ci` to use the reviewed lockfile. The DOMPurify, KaTeX, and
PostCSS selector-parser overrides in `package.json` keep transitive dependencies
on patched versions while their parent packages still request older versions.
Browser tests cover the whiteboard, Mermaid conversion, and Mermaid math rendering
to check compatibility with these overrides.

### Patched braces dependency

`braces@3.0.3` is affected by
[GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm): deeply nested
brace patterns can exhaust the JavaScript stack. No patched release is available.

InterviewAI ships a locally patched build in
[`vendor/braces`](vendor/braces/README.md), installed as
`@interview-ai/braces@3.0.3-interview-ai.1`. The root `braces` dependency and
override route globbing/watcher consumers to this patched copy. Its MIT license
is retained in `vendor/braces/LICENSE`.

The patch limits brace/parenthesis nesting and AST traversal to 100 containers,
rejects cyclic parent references during expansion, and prevents options from
raising or disabling the depth cap. Regression tests exercise the installed
module, malicious patterns and ASTs, transitive consumers, normal filesystem
globs, and a process with a smaller JavaScript stack. Clean installs use the
repository's `install-links=true` npm setting.

Run `npm run audit:dependencies` against the official npm registry; CI also runs
this audit. The local patched build is not covered by the public registry advisory
feed, so the regression tests remain required even when the registry audit is
clean. Do not remove the patch until a fixed release passes those same tests.
