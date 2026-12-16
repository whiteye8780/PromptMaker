FROM node:20-bookworm-slim AS verify

ENV DEBIAN_FRONTEND=noninteractive \
    RUSTUP_HOME=/usr/local/rustup \
    CARGO_HOME=/usr/local/cargo \
    PATH=/usr/local/cargo/bin:$PATH

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    build-essential \
    pkg-config \
    libssl-dev \
    libgtk-3-dev \
    libwebkit2gtk-4.1-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    && curl -fsSL https://sh.rustup.rs | sh -s -- -y --default-toolchain stable \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

RUN npm run lint && npm run typecheck && npm test && npm run build
RUN cargo fmt --manifest-path src-tauri/Cargo.toml -- --check \
    && cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings \
    && cargo test --manifest-path src-tauri/Cargo.toml
