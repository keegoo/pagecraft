#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

INPUT="${1:?Usage: build-epub.sh <input.md|input-dir>}"
INPUT="${INPUT%/}"            # 去掉末尾斜杠，方便拼接相对路径
OUTPUT_DIR="$ROOT_DIR/epubs"

# 构建单个 .md 文件；成功返回 0，失败返回 1
build_one() {
  local input="$1"
  local output="$2"

  local args=(
    --css="$ROOT_DIR/styles/custom.css"
    --toc
    --toc-depth=2
  )

  # 如果书目录里有 metadata.yaml，带入 epub 元数据（书名/作者/版权等）
  local metadata="$(dirname "$input")/metadata.yaml"
  if [[ -f "$metadata" ]]; then
    args+=(--metadata-file="$metadata")
  fi

  # pandoc 3.14 的翻译文件只从数据目录加载；把仓库根目录指定为数据目录，
  # 它会自动找到 translations/zh.yaml
  if [[ -f "$ROOT_DIR/translations/zh.yaml" ]]; then
    args+=(--data-dir="$ROOT_DIR")
  fi

  mkdir -p "$(dirname "$output")"

  if pandoc "$input" "${args[@]}" -o "$output"; then
    echo "Generated: $output"
    return 0
  fi
  echo "Failed: $input" >&2
  return 1
}

if [[ -d "$INPUT" ]]; then
  # 目录模式：递归构建所有 .md，输出在 epubs/ 下保持相对目录结构
  # 例：books/transformer/Foo.md -> epubs/transformer/Foo.epub
  fail=0
  count=0
  while IFS= read -r -d '' file; do
    rel="${file#"$INPUT"/}"
    build_one "$file" "$OUTPUT_DIR/${rel%.md}.epub" && count=$((count + 1)) || fail=$((fail + 1))
  done < <(find "$INPUT" -type f -name '*.md' -print0 | sort -z)

  echo "Built $count epub(s) from $INPUT"
  if [[ "$fail" -gt 0 ]]; then
    echo "$fail file(s) failed to build" >&2
    exit 1
  fi
  exit 0
fi

if [[ -f "$INPUT" ]]; then
  # 单文件模式：输出保持原来的扁平命名
  build_one "$INPUT" "$OUTPUT_DIR/$(basename "${INPUT%.*}").epub"
  exit 0
fi

echo "Error: '$INPUT' is neither a file nor a directory" >&2
exit 1
