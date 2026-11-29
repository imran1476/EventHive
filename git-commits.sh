#!/usr/bin/env bash
# Creates ~14 meaningful commits (progressive development) under YOUR git identity.
# Usage:  bash git-commits.sh   then   git remote add origin <url> && git push -u origin main
set -e
[ -d .git ] || git init -b main
c() { msg="$1"; shift; git add -- "$@" 2>/dev/null || true; git commit -m "$msg" || true; }

c "chore: initialize project with TypeScript, tsup and gitignore" package.json package-lock.json tsconfig.json tsup.config.ts .gitignore .env.example
c "feat(config): add validated env config and pg connection pool with transactions" src/config
c "feat(db): add schema with CHECK/UNIQUE/FK constraints and auto init" src/database database
c "feat(core): add AppError, response helper, id parser and zod helpers" src/utils
c "feat(middleware): add JWT auth, RBAC, validation and centralized error handling" src/middleware src/types
c "feat(auth): implement signup and login endpoints" src/modules/auth
c "feat(events): implement create, list/search, get, update and delete endpoints" src/modules/event
c "feat(bookings): implement transactional booking, listing and cancellation" src/modules/booking
c "feat(app): wire express app, routes and server entry" src/app.ts src/server.ts
c "chore(deploy): add vercel config" vercel.json
c "test: add end-to-end smoke test for all endpoints" scripts
c "docs: add README with API documentation and setup guide" README.md
c "chore: add git helper script" git-commits.sh
git add -A && git commit -m "chore: final touches" || true
git log --oneline | cat
