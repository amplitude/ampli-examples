# Check a missing event with Ampli in GitHub Actions

This directory is a template for a separate private test repository. The workflow is inactive here. The TypeScript file is scanner input. It doesn't run the application or send an event.

1. Use a clean Git clone with a writable origin, a POSIX shell, Git 2.23+, GitHub Actions, and support for restricted environment secrets. Use a dedicated Node.js TypeScript Ampli v2 source with just one event, `Report Saved`, no properties and default scan settings. From the private repository root, use [Ampli CLI](https://amplitude.com/docs/sdks/ampli/ampli-cli) to run `ampli pull --omit-api-keys --path ./src/ampli` for that source on its main plan branch. Confirm the generated method is `ampli.reportSaved`. Review and commit the project ampli.json and generated wrapper. Never commit your home directory's credentials.
2. Restrict the GitHub environment `ampli-test` to the new branch `ampli-check`. Only trusted maintainers should be able to push or change workflows. Store an approved [Amplitude Data API token](https://amplitude.com/docs/sdks/ampli/validate-in-ci) as the environment secret `AMPLI_TOKEN`. It has global account permissions. Use an isolated repository without release triggers.
3. Check that all target paths and the branch are unused. Run `git switch -c ampli-check` and `mkdir -p .github/workflows`. Copy ampli.yml to .github/workflows/ampli.yml and report.ts.txt to src/report.ts in the private repository. Keep this template outside the scan.
4. Run each command group separately and wait for **Check Ampli tracking** on each commit.

```sh
git add .github/workflows/ampli.yml src/report.ts
git commit -m "Check report tracking with Ampli"
git push -u origin ampli-check
```

The first run should find one call. Remove the TypeScript file from the scan.

```sh
git mv src/report.ts src/report.txt
git commit -m "Remove the only TypeScript call for Report Saved"
git push
```

Check that the log identifies Report Saved as missing. A failed login doesn't demonstrate a missing call. Restore the file.

```sh
git mv src/report.txt src/report.ts
git commit -m "Restore report tracking"
git push
```

Expect the event to pass again. The CLI checks the plan version in the project configuration. This workflow omits --update. Run your usual ingestion tests separately.
