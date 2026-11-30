#!/usr/bin/env bash
# Phase 1 setup for Ubuntu 22.04 / 24.04 (and Debian-based distros like Linux Mint, Pop!_OS).
# Run once:  bash scripts/setup-ubuntu.sh
# It asks for your sudo password. Safe to re-run: it skips what is already installed.
set -euo pipefail

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$1"; }

say "Updating package lists and installing basics (git, curl, Python tools)"
sudo apt-get update
sudo apt-get install -y git curl ca-certificates gnupg build-essential \
  python3 python3-venv python3-pip

say "Installing Node.js 24 LTS through nvm (no sudo needed for npm afterwards)"
if [ ! -d "$HOME/.nvm" ]; then
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
fi
export NVM_DIR="$HOME/.nvm"
# shellcheck disable=SC1091
. "$NVM_DIR/nvm.sh"
nvm install 24
nvm alias default 24

say "Installing Docker Engine + Compose plugin (official Docker repository)"
if ! command -v docker >/dev/null 2>&1; then
  . /etc/os-release
  if [ "$ID" = "ubuntu" ] || [[ "${ID_LIKE:-}" == *ubuntu* ]]; then DISTRO="ubuntu"; else DISTRO="debian"; fi
  CODENAME="${UBUNTU_CODENAME:-$VERSION_CODENAME}"
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${DISTRO}/gpg" | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/${DISTRO} ${CODENAME} stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
sudo usermod -aG docker "$USER"   # lets you run docker without sudo (after logging out and in)

say "Installing VS Code and Blender (snap)"
if command -v snap >/dev/null 2>&1; then
  command -v code >/dev/null 2>&1 || sudo snap install code --classic
  command -v blender >/dev/null 2>&1 || sudo snap install blender --classic
else
  echo "snap not found: install VS Code from https://code.visualstudio.com and Blender from https://www.blender.org/download/"
fi

say "Done. Log out and back in (or reboot) so Docker works without sudo, then run: bash scripts/check-env.sh"
