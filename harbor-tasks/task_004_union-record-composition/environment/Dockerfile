FROM node:22-bookworm

ENV npm_config_manage_package_manager_versions=false
ENV PNPM_MANAGE_PACKAGE_MANAGER_VERSIONS=false

RUN apt-get update && apt-get install -y --no-install-recommends \
    git ca-certificates bash \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@latest

WORKDIR /workspace/repo

RUN git clone https://github.com/colinhacks/zod.git . && git checkout 9758cb66f47e82328f80ca59974dad0707f9ed48

RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); delete p.packageManager; fs.writeFileSync('package.json', JSON.stringify(p,null,2));"

RUN rm -f pnpm-lock.yaml pnpm-workspace.yaml && pnpm config set fetch-retries 5 && pnpm config set fetch-retry-mintimeout 20000 && pnpm config set fetch-retry-maxtimeout 120000 && pnpm install --ignore-scripts --no-frozen-lockfile

RUN npm install -g bun && printf '#!/usr/bin/env bash\nif [ "$1" = "run" ]; then shift; exec pnpm "$@"; elif [ "$1" = "exec" ]; then shift; [ "$1" = "--node" ] && shift; exec "$@"; else exec bun "$@"; fi\n' > /usr/local/bin/nub && chmod +x /usr/local/bin/nub

RUN pnpm build