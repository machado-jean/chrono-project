# ADR 035 — Reuse the Pull Request CI on `main` when the content is identical

## Status

Proposed on 2026-12-15 and accepted on 2026-12-16, implemented in the `CI`
workflow (`.github/workflows/ci.yml`) and `scripts/Find-ReusablePrApproval.ps1`.

## Context

The project requires a Pull Request to `main`, an up-to-date branch before
merging, and squash merges. The `CI` workflow runs on the Pull Request and again
on the push to `main`, because the squash creates a new commit.
`PUBLISH_RELEASE.ps1` requires a successful `main` CI on the exact tagged commit.

With up-to-date branch protection, the `pull_request` event tests the Pull
Request merge commit against the current `main`. The squash commit has the same
file tree, byte for byte. The second quality gate repeats about 11 minutes of
work on already approved content, and in the v0.4.0 release it doubled the wait
between merging and publishing.

The content does not change, but time does: on 15 December 2026 a `semver`
advisory published between the PR #61 CI and the push to `main` made the `main`
CI fail only on the npm audit. That kind of check depends on the date, not on
the tree.

An earlier proposal (branch `chore/single-ci-release-flow`, October 2026) moved
provenance validation to the Pull Request and was dropped because it conflicted
with the `main` CI rule required by the publisher.

## Decision

- The Pull Request CI records the tested tree (`git rev-parse HEAD^{tree}` of the
  merge commit) in a run artifact, together with the PR number and the tested
  SHA.
- On a push to `main`, the workflow finds the commit's Pull Request, its latest
  successful `pull_request` run, and the matching artifact.
- If the `main` commit tree is identical to the recorded one and the PR run
  succeeded, the **Windows quality gate** job completes successfully without
  repeating build, tests, and E2E. It still runs the date-dependent checks,
  `npm audit --audit-level=low` and the documentation-index validation, both
  in seconds.
- On any mismatch, missing artifact, unsuccessful PR, or push without a PR, the
  job runs the full quality gate, as today.
- The job name and the `success` result on the `main` commit do not change, so
  `PUBLISH_RELEASE.ps1` and `Check-ReleaseCi.ps1` keep working unchanged. Tags
  still do not trigger the workflow.

## Implementation

- On `pull_request`, the final `Record tested tree` and `Upload tested tree`
  steps run only when every earlier step passed and publish the
  `ci-tested-tree` artifact (`tested-tree.json` with PR, head, tested SHA and
  tree), kept for 30 days.
- On a `push` to `main`, the `Check reusable Pull Request approval` step runs
  `scripts/Find-ReusablePrApproval.ps1`, which writes `reuse=true|false` and
  explains the decision in the job summary. It never fails the job: errors or
  missing evidence result in `reuse=false`.
- The npm audit now runs before `npm ci`, reading only `package-lock.json`, so
  it applies in both modes. The remaining steps have
  `if: steps.reuse.outputs.reuse != 'true'`.
- The workflow gained read permissions for `actions` and `pull-requests`.

## Compatibility and data

No impact on schema, migrations, `.chronoproject`, backups, directories,
updater, existing installations, or offline operation. It affects only the CI
workflow and the governance documentation.

## Consequences

- time between merging and publishing drops from about 11 minutes to about one
  minute when the content is identical;
- `main` history keeps one successful CI per commit, as the publisher requires;
- trust now relies on the integrity of the PR artifact, which stays in the
  repository and expires under the GitHub Actions retention; an expired artifact
  leads to the full quality gate;
- the workflow becomes more complex and needs read permission for `actions` and
  `pull-requests`.

## Alternatives considered

- **Keep the full quality gate on `main`:** simple, but repeats identical work
  and delays every release.
- **Skip the `main` CI entirely:** would leave the tagged commit without a `main`
  CI, breaking the publisher and the AGENTS.md §12.6 check.
- **Validate only the PR and publish from it:** the October proposal; it moves
  tag provenance away from `main`.

## Validation

- Test Pull Request: the `main` CI of the squash completes in reuse mode and
  records the compared tree and the PR run used in its summary.
- A `main` commit with a different tree (simulated with an outdated PR or a push
  without a PR): the full quality gate runs.
- `PUBLISH_RELEASE.ps1 -VerifyOnly` and `Check-ReleaseCi.ps1` approve a release
  whose `main` CI was reused.

## References

- [AGENTS.md §12.6](../../AGENTS.en.md)
- [Release runbook](../release-runbook.en.md)
- [Release process](../release-process.en.md)
