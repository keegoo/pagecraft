# pagecraft

Markdown 转 EPUB。

## 用法

构建单个文件：

```bash
~$ ./scripts/build-epub.sh "books/kubernetes/Kubernetes API Objects.md"
```

也可以传目录，递归构建目录下所有 `.md`：

```bash
~$ ./scripts/build-epub.sh books              # 构建全部书
~$ ./scripts/build-epub.sh books/transformer  # 只构建 transformer目录下的书
```

生成的 `.epub` 输出到 `epubs/` 目录：单文件模式输出 `epubs/<文件名>.epub`；目录模式保持相对目录结构，如 `books/transformer/Foo.md` → `epubs/transformer/Foo.epub`。
