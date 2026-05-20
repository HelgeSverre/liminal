default:
    @just --list

# Bin install target. Defaults to ~/.local/bin (user-writable, no sudo).
# Override with `BIN_DIR=/usr/local/bin just install` (needs sudo) or any other
# directory on your PATH.
BIN_DIR := env_var_or_default('BIN_DIR', env_var('HOME') / '.local/bin')

deps:
    pnpm install

# Build the CLI and symlink it into BIN_DIR so `liminal` is on your PATH.
install:
    pnpm -F liminal build
    mkdir -p {{BIN_DIR}}
    ln -sf "$(pwd)/packages/liminal/dist/cli.js" {{BIN_DIR}}/liminal
    chmod +x {{BIN_DIR}}/liminal
    @echo "installed → {{BIN_DIR}}/liminal ($({{BIN_DIR}}/liminal --version))"
    @case ":$PATH:" in *":{{BIN_DIR}}:"*) ;; *) echo "note: {{BIN_DIR}} is not on your PATH. add this to your shell profile:" ; echo "    export PATH=\"{{BIN_DIR}}:\$PATH\"" ;; esac

# Remove the symlinked CLI.
uninstall:
    rm -f {{BIN_DIR}}/liminal
    @echo "uninstalled liminal from {{BIN_DIR}}"

test:
    pnpm -F liminal test

test-watch:
    pnpm -F liminal test:watch

# Run a single vitest file or name filter: `just test-one parse` or `just test-one -t "drift"`
test-one *ARGS:
    pnpm -F liminal exec vitest run {{ARGS}}

typecheck:
    pnpm typecheck

dev:
    pnpm dev

build:
    pnpm build
