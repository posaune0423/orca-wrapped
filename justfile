export GOMAXPROCS := "2"
export RAYON_NUM_THREADS := "2"
export BUN_JSC_useConcurrentJIT := "false"

check:
    bun run biome lint .
    bun run biome format .
    bun run tsc --noEmit
    bun test tests
    just build

build:
    bun scripts/build.ts

accept: build
    bun scripts/accept.ts
    bun scripts/media.ts

verify-orca: build
    bun scripts/verify-orca.ts
