# Password lock: do this first
The record and pick files (every `.json` in the top folder, and `PAPER_TESTS.md`) are scrambled in git. After cloning, before reading or saving any of them:

    bash auto/chat_unlock.sh

Then work normally: git scrambles them again when you commit. If it fails, stop and tell the user; never save one of these files from a copy that isn't unlocked.
- Job logs are scrambled too. Read one with `node auto/lock.mjs log <run id>`.
- This repo is public. Never print, commit or send the file key (`~/.deep_edge`), and never put picks, stakes or results in commit messages, workflow inputs, run names or unlocked files.
