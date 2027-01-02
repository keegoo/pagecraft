#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SEND_SCRIPT="$ROOT_DIR/scripts/send-to-kindle.mjs"

usage() {
  cat <<'EOF'
Usage: build-epub.sh [--send] <input.md|input-dir>

  <input.md|input-dir>  单个 .md 文件，或递归包含 .md 的目录
  -s, --send            每个 epub 构建成功后发送到 Kindle（读取 scripts/.env 的 SMTP 配置）
  -h, --help            显示本帮助
EOF
}

SEND=0
INPUT=""
for arg in "$@"; do
  case "$arg" in
    -s|--send) SEND=1 ;;
    -h|--help) usage; exit 0 ;;
    -*)
      echo "Unknown option: $arg" >&2
      usage >&2
      exit 2
      ;;
    *)
      if [[ -n "$INPUT" ]]; then
        echo "Too many arguments: $arg" >&2
        usage >&2
        exit 2
      fi
      INPUT="$arg"
      ;;
  esac
done

[[ -n "$INPUT" ]] || { usage >&2; exit 2; }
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

# 发送单个 epub 到 Kindle；失败时中止脚本（密码/网络错误时避免反复重试）
send_one() {
  local epub="$1"
  echo "Sending to Kindle: $epub"
  node "$SEND_SCRIPT" "$epub"
}

if [[ -d "$INPUT" ]]; then
  # 目录模式：递归构建所有 .md，输出在 epubs/ 下保持相对目录结构
  # 例：books/transformer/Foo.md -> epubs/transformer/Foo.epub
  fail=0
  count=0
  while IFS= read -r -d '' file; do
    rel="${file#"$INPUT"/}"
    output="$OUTPUT_DIR/${rel%.md}.epub"
    if build_one "$file" "$output"; then
      count=$((count + 1))
      if [[ "$SEND" -eq 1 ]]; then
        send_one "$output"
      fi
    else
      fail=$((fail + 1))
    fi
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
  output="$OUTPUT_DIR/$(basename "${INPUT%.*}").epub"
  build_one "$INPUT" "$output"
  if [[ "$SEND" -eq 1 ]]; then
    send_one "$output"
  fi
  exit 0
fi

echo "Error: '$INPUT' is neither a file nor a directory" >&2
exit 1
