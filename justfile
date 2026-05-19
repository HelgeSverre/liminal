default:
    @just --list

install:
    pnpm install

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
