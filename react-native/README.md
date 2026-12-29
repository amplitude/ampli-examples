# CocoaPods Core for the React Native examples

[CocoaPods Core 1.17.0](https://rubygems.org/gems/cocoapods-core/versions/1.17.0)
requires ActiveSupport below 8. All four apps use the upstream merge of
[Core #790](https://github.com/CocoaPods/Core/pull/790) to allow ActiveSupport
8.0.5.2, which fixes [GHSA-8474-xrp6-wh69](https://github.com/advisories/GHSA-8474-xrp6-wh69).

## Checking the pin

Semgrep 1.189.0's local lockfile parser skips the Git-sourced gem without
reporting an error. After `bundle install`, run the following in each
`AmpliApp` directory. The commit must match the revision in `Gemfile.lock`.

```sh
bundle check
git -C "$(bundle info --path cocoapods-core)" rev-parse HEAD
bundle exec pod --version
```

On December 28, 2026, the installed Core revision
[`192be1a`](https://github.com/CocoaPods/Core/commit/192be1ad00bc6b5744183bbea4cd4d71e87a8c5b)
matched all four lockfiles. Each bundle passed `bundle check` and loaded CocoaPods 1.17.0.
The [changes since 1.17.0](https://github.com/CocoaPods/Core/compare/1.17.0...192be1ad00bc6b5744183bbea4cd4d71e87a8c5b)
also replace the REST client with Ruby's Net::HTTP and normalize podspec JSON.
[OSV](https://google.github.io/osv.dev/post-v1-query/) returned no matches
for that commit. [GitHub's reviewed advisories](https://api.github.com/advisories?ecosystem=rubygems&affects=cocoapods-core%401.17.0)
returned no matches for the released gem.

When CocoaPods ships with a Core release that supports patched ActiveSupport,
remove the Git dependency in all four Gemfiles, update the lockfiles and
verify that the scanner reports `cocoapods-core` again.
