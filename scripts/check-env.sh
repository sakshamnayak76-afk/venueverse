#!/usr/bin/env bash
# Prints the version of every Phase 1 tool. Anything marked MISSING still needs installing.
export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
check() { if command -v "$1" >/dev/null 2>&1; then printf '%-16s %s\n' "$1" "$($2 2>&1 | head -1)"; else printf '%-16s MISSING\n' "$1"; fi; }
check git      "git --version"
check python3  "python3 --version"
check node     "node --version"
check npm      "npm --version"
check docker   "docker --version"
check code     "code --version"
check blender  "blender --version"
if docker compose version >/dev/null 2>&1; then printf '%-16s %s\n' "compose" "$(docker compose version)"; else printf '%-16s MISSING\n' compose; fi
if docker info >/dev/null 2>&1; then echo "docker daemon    running, no sudo needed"; else echo "docker daemon    not reachable (log out/in after setup, or: sudo systemctl start docker)"; fi
