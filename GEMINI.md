# Git Sync Workflow Rule

This project (`pixel-pc-builder-main`) is worked on across multiple computers and synced with GitHub (`https://github.com/Watdafak89/pixel-pc-builder.git`, branch `main`).

## Mandatory Git Rules
1. **Pull Before Editing:** Before making any code or content edits in `pixel-pc-builder-main`, always run `git pull origin main` first to ensure working on the latest version from GitHub.
2. **Commit & Push After Every Edit:** After completing any requested edits and verifying them, always stage the modified files, commit with a clear message, and push to `origin main` without waiting to be asked.
3. **Network Drive / RaiDrive Handling:** If the workspace is on a network mount (e.g., RaiDrive / Google Drive) where Git reports dubious ownership, pass `-c "safe.directory=*"` to Git commands. If `user.name` / `user.email` are unset locally, commit using `Watdafak89 <wat.overclock@gmail.com>`.
4. **Conflict Safety:** If `git pull` or `git push` reports a merge conflict or non-fast-forward rejection, stop and inform the user before force-pushing or discarding changes.
