---
title: "YAML Parsing with Saphyr"
---

# YAML Parsing with Saphyr

> 一份面向 Rust 初学者的 Saphyr 入门教程
>
> 阅读时间：约 30 分钟
>
> 目标：理解 Saphyr 的设计思路，掌握 YAML 的读取、解析、访问、修改、序列化、文件处理和多文档处理。

---

# 认识 Saphyr

## Saphyr 是什么？

Saphyr 是一个使用 Rust 编写的 YAML 解析和处理库。

它提供了 YAML 1.2 的解析能力，可以帮助我们在 Rust 程序中：

- 读取 YAML 字符串。
- 解析 YAML 文件。
- 访问 YAML 中的各种数据。
- 修改 YAML 数据。
- 将 YAML 数据重新转换成 YAML 字符串。
- 处理包含多个 YAML documents 的文件。

一个典型的使用过程是：

```text
YAML String
    |
    v
Saphyr Parser
    |
    v
Vec<Yaml>
    |
    v
Read / Inspect / Modify
    |
    v
YamlEmitter
    |
    v
YAML String
```

这里有一个非常重要的设计思想：

**Saphyr 不要求你预先定义 Rust struct。**

它会将 YAML 解析成一种通用的数据结构 `Yaml`。

你可以在运行时检查 YAML 节点究竟是：

- String
- Integer
- Floating-point number
- Boolean
- Null
- Sequence
- Mapping

这让 Saphyr 非常适合处理结构不固定的 YAML 文件。

## Saphyr 与 Serde 有什么区别？

Rust 生态中有两个容易混淆的概念：

**Saphyr**

直接将 YAML 转换成 Saphyr 自己定义的 `Yaml` 数据结构。

```text
YAML
  |
  v
Yaml
```

**Serde**

Serde 是一个通用的序列化和反序列化框架。

通过 Serde，我们可以将 YAML 转换成自己定义的 Rust struct。

```text
YAML
  |
  v
Serde Deserializer
  |
  v
Rust Struct
```

两者的主要区别：

| 比较 | Saphyr | Serde |
|---|---|---|
| 是否需要定义 struct | 不需要 | 通常需要 |
| 中间数据结构 | Yaml | 目标 Rust 类型 |
| 是否适合动态 YAML | 非常适合 | 可以，但取决于目标类型 |
| 是否可以读取任意 YAML | 可以 | 可以通过动态 Value 类型 |
| 主要用途 | 解析和操作 YAML 节点 | Rust 类型与数据格式之间的转换 |

注意：Saphyr 本身不是 Serde 的 YAML 后端。

如果你的目标是直接将 YAML 映射到 Rust struct，应该考虑 Serde 生态中的 YAML 实现。

如果你的目标是动态读取和操作 YAML，则可以直接使用 Saphyr。

---

# YAML 的基本数据结构

在开始使用 Saphyr 之前，先认识 YAML 本身。

YAML 主要包含三种基本数据结构。

## Scalar

Scalar 是单个值。

例如：

```yaml
name: Alice
age: 30
height: 1.72
enabled: true
description: null
```

这里：

- Alice 是 String。
- 30 是 Integer。
- 1.72 是 Floating-point number。
- true 是 Boolean。
- null 是 Null。

## Sequence

Sequence 是一个有序列表。

类似其他编程语言中的 Array 或 Vec。

例如：

```yaml
languages:
  - Rust
  - Ruby
  - Python
```

对应的数据结构：

```text
Sequence
  |
  +-- Rust
  +-- Ruby
  +-- Python
```

Sequence 中的每个元素可以是不同的数据类型。

例如：

```yaml
items:
  - Rust
  - 123
  - true
  - 3.14
```

## Mapping

Mapping 是键值对集合。

类似其他编程语言中的 Hash、Dictionary 或 Map。

例如：

```yaml
person:
  name: Alice
  age: 30
  active: true
```

它包含三个 key-value pairs：

```text
Mapping
  |
  +-- name: Alice
  |
  +-- age: 30
  |
  +-- active: true
```

Mapping 的 value 可以是 Scalar、Sequence 或另一个 Mapping。

例如：

```yaml
application:
  name: demo
  settings:
    enabled: true
    retries: 3
  tags:
    - development
    - testing
```

这里存在嵌套的 Mapping 和 Sequence。

## YAML 与 JSON 的关系

实际上，YAML 和 JSON 在数据结构上有很多相似之处。

例如：

YAML：

```yaml
name: Alice
age: 30
languages:
  - Rust
  - Python
```

JSON：

```json
{
  "name": "Alice",
  "age": 30,
  "languages": [
    "Rust",
    "Python"
  ]
}
```

两者都可以表达：

- String
- Number
- Boolean
- Null
- Array
- Object

但是 YAML 还提供了额外的语法能力，例如：

- Anchors
- Aliases
- Tags
- 多文档
- Block Scalars

Saphyr 的目标是提供 YAML 原生解析能力，而不仅仅是处理 JSON 的一个子集。

---

# 安装 Saphyr

在 Cargo.toml 中添加：

```toml
[dependencies]
saphyr = "0.3"
```

也可以使用：

```bash
cargo add saphyr
```

这里的 `0.3` 是 Cargo 的版本要求，不是要求必须安装 `0.3.0`。

实际解析的版本会记录在 Cargo.lock 中。

如果你需要检查当前安装的版本：

```bash
cargo tree -i saphyr
```

## 第一个 Saphyr 程序

创建一个简单的 Rust 程序：

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() {
    let input = "name: Alice\nage: 30";

    let docs = Yaml::load_from_str(input).unwrap();

    println!("{:?}", docs);
}
```

运行：

```bash
cargo run
```

这里：

```rust
use saphyr::{LoadableYamlNode, Yaml};
```

导入了两个东西：

- `Yaml`：Saphyr 的核心 YAML 数据类型。
- `LoadableYamlNode`：提供 YAML 加载方法的 trait。

接下来：

```rust
Yaml::load_from_str(input)
```

将 YAML 字符串解析成 YAML 数据结构。

注意它返回的不是单个 `Yaml`，而是：

```rust
Vec<Yaml>
```

为什么？

因为 YAML 支持在一个输入流中包含多个 documents。

即使你的 YAML 只有一个 document，Saphyr 也会使用 Vec 来统一表示。

后面我们会详细介绍多文档处理。

---

# YAML Deserialization：解析 YAML

## 从字符串解析

最常见的使用方式：

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() {
    let input = r#"
name: Alice
age: 30
enabled: true
"#;

    let docs = Yaml::load_from_str(input).unwrap();

    let doc = &docs[0];

    println!("{:?}", doc);
}
```

这里使用了 Rust 的 Raw String：

```rust
r#"..."
```

它允许我们直接写多行字符串，不需要手动处理换行符和大量转义字符。

解析完成后：

```rust
let docs = Yaml::load_from_str(input).unwrap();
```

`docs` 的类型是：

```rust
Vec<Yaml>
```

然后：

```rust
let doc = &docs[0];
```

获取第一个 document。

## 为什么返回 Vec<Yaml>？

因为一个 YAML 文件可以包含多个 documents。

例如：

```yaml
---
name: Alice
age: 30
---
name: Bob
age: 25
```

这里实际上包含两个 documents。

Saphyr 会返回：

```text
Vec<Yaml>
  |
  +-- Yaml document 1
  |
  +-- Yaml document 2
```

所以：

```rust
docs[0]
```

是第一个 document。

```rust
docs[1]
```

是第二个 document。

## 解析时发生了什么？

假设输入：

```yaml
name: Alice
age: 30
```

Saphyr 会：

1. 读取 YAML 文本。
2. 识别 Mapping。
3. 识别 name 和 age 两个 key。
4. 解析对应的 Scalar。
5. 创建内部 Yaml 数据结构。
6. 返回 document 集合。

你不需要提前定义任何 Rust struct。

这是 Saphyr 和基于 Serde 的强类型反序列化方式的一个重要区别。

---

# 认识 Yaml 数据结构

这是学习 Saphyr 最重要的部分。

Saphyr 使用一个叫 `Yaml` 的 enum 表示 YAML 节点。

它的核心结构可以概念性地理解为：

```rust
enum Yaml {
    Representation(...),
    Value(...),
    Sequence(...),
    Mapping(...),
    Tagged(...),
    Alias(...),
    BadValue,
}
```

实际定义还包含生命周期参数：

```rust
Yaml<'input>
```

这里先重点认识几个常见的 variant。

## Value

Value 表示一个已经解析的 Scalar。

例如：

```yaml
name: Alice
age: 30
enabled: true
```

对应的 Value 可能是：

```text
Value(String("Alice"))
Value(Integer(30))
Value(Boolean(true))
```

Value 内部的 Scalar 类型包括：

- String
- Integer
- Floating-point
- Boolean
- Null

## Sequence

Sequence 表示 YAML 列表。

例如：

```yaml
languages:
  - Rust
  - Python
  - Ruby
```

对应：

```text
Yaml::Sequence
    |
    +-- Yaml::Value("Rust")
    |
    +-- Yaml::Value("Python")
    |
    +-- Yaml::Value("Ruby")
```

## Mapping

Mapping 表示 YAML 键值对。

例如：

```yaml
person:
  name: Alice
  age: 30
```

对应：

```text
Yaml::Mapping
    |
    +-- name -> Alice
    |
    +-- age  -> 30
```

Saphyr 的 Mapping 使用保持插入顺序的 Map 实现。

这意味着遍历 Mapping 时，可以保留 YAML 文件中 key 的插入顺序。

## Tagged

Tagged 表示带有 YAML Tag 的节点。

例如：

```yaml
value: !custom 123
```

这里：

```yaml
!custom
```

就是一个自定义 Tag。

Saphyr 会保留这个 Tag，并将其表示为 Tagged 节点。

## Representation

Representation 保存 Scalar 的原始文本表示。

例如：

```yaml
value: "123"
```

它可以保留原始字符串表示、Scalar Style 和相关 Tag 信息。

这是一个相对高级的功能。

初学阶段主要关注 Value、Sequence 和 Mapping 即可。

## BadValue

BadValue 表示无法正常解析的 Scalar 值，或者某些内部操作后的特殊状态。

它不应该被当作普通业务数据使用。

遇到它时，应该进一步检查 YAML 内容和解析过程。

---

# 如何访问 YAML 数据

理解 Yaml enum 之后，接下来学习如何读取数据。

## 通过 Key 访问 Mapping

例如：

```yaml
person:
  name: Alice
  age: 30
  active: true
```

Rust：

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() {
    let input = r#"
person:
  name: Alice
  age: 30
  active: true
"#;

    let docs = Yaml::load_from_str(input).unwrap();

    let doc = &docs[0];

    let person = &doc["person"];
    let name = &person["name"];
    let age = &person["age"];

    println!("{:?}", name);
    println!("{:?}", age);
}
```

这里：

```rust
doc["person"]
```

表示通过 Mapping 的 key 获取对应的 value。

然后：

```rust
person["name"]
```

继续访问嵌套 Mapping。

这种写法非常直观。

## 访问 Sequence

例如：

```yaml
languages:
  - Rust
  - Ruby
  - Python
```

Rust：

```rust
let docs = Yaml::load_from_str(input).unwrap();

let doc = &docs[0];

let languages = &doc["languages"];

println!("{:?}", languages[0]);
println!("{:?}", languages[1]);
println!("{:?}", languages[2]);
```

这里：

```rust
languages[0]
```

获取第一个元素。

```rust
languages[1]
```

获取第二个元素。

注意：Sequence 的索引从 0 开始，和 Rust Vec 一样。

## 链式访问

你也可以直接使用链式索引：

```rust
let name = &doc["person"]["name"];

let first_language = &doc["languages"][0];
```

这对于简单的 YAML 结构非常方便。

不过，如果 YAML 的结构不确定，建议使用后面介绍的安全访问方法。

## 为什么不能直接假设数据存在？

考虑下面的 YAML：

```yaml
person:
  name: Alice
```

如果你访问：

```rust
let age = &doc["person"]["age"];
```

但 age 实际上不存在。

这时，Saphyr 的普通索引访问可能返回 `BadValue`，而不是自动产生一个有意义的错误。

所以不能简单地认为：

```rust
let age = doc["person"]["age"].as_integer().unwrap();
```

永远安全。

更好的方式是：

- 先检查节点类型。
- 再检查 key 是否存在。
- 最后读取具体值。

---

# 处理不同的 YAML 数据类型

Saphyr 提供了一系列方法，用于检查和提取 Yaml 中的数据。

这些方法是入门阶段最值得掌握的 API。

## 读取 String

YAML：

```yaml
name: Alice
```

Rust：

```rust
let name = &doc["name"];

if let Some(value) = name.as_str() {
    println!("Name: {}", value);
}
```

`as_str()` 返回：

```rust
Option<&str>
```

为什么不是直接返回 String？

因为它返回的是对现有字符串的引用，不需要额外复制字符串。

如果节点不是 String，则返回 None。

## 读取 Integer

YAML：

```yaml
age: 30
```

Rust：

```rust
let age = &doc["age"];

if let Some(value) = age.as_integer() {
    println!("Age: {}", value);
}
```

返回类型：

```rust
Option<i64>
```

注意：Saphyr 使用 i64 表示解析后的整数，不是自动匹配你想要的 i32、u32 或 usize。

如果你需要其他整数类型，可以再使用 Rust 的转换方法。

例如：

```rust
let age: Option<i32> = age
    .as_integer()
    .and_then(|value| i32::try_from(value).ok());
```

## 读取 Floating-point

YAML：

```yaml
height: 1.72
```

Rust：

```rust
let height = &doc["height"];

if let Some(value) = height.as_floating_point() {
    println!("Height: {}", value);
}
```

返回：

```rust
Option<f64>
```

## 读取 Boolean

YAML：

```yaml
enabled: true
```

Rust：

```rust
let enabled = &doc["enabled"];

if let Some(value) = enabled.as_bool() {
    println!("Enabled: {}", value);
}
```

返回：

```rust
Option<bool>
```

## 检查 Null

YAML：

```yaml
description: null
```

或者：

```yaml
description: ~
```

Rust：

```rust
let description = &doc["description"];

if description.is_null() {
    println!("Description is null");
}
```

## 检查节点类型

Saphyr 提供了这些常用方法：

```rust
value.is_string()
value.is_integer()
value.is_floating_point()
value.is_boolean()
value.is_null()
value.is_sequence()
value.is_mapping()
value.is_tag_node()
```

例如：

```rust
let value = &doc["age"];

if value.is_integer() {
    println!("age is an integer");
} else if value.is_string() {
    println!("age is a string");
} else {
    println!("unexpected type");
}
```

这些方法返回 bool。

## 读取 Sequence

假设 YAML：

```yaml
languages:
  - Rust
  - Ruby
  - Python
```

Rust：

```rust
let languages = &doc["languages"];

if let Some(items) = languages.as_vec() {
    for item in items {
        if let Some(language) = item.as_str() {
            println!("{}", language);
        }
    }
}
```

`as_vec()` 返回一个 Option。

实际内部数据是 Sequence，可以理解为 Vec。

## 读取 Mapping

假设：

```yaml
person:
  name: Alice
  age: 30
```

Rust：

```rust
let person = &doc["person"];

if let Some(mapping) = person.as_mapping() {
    for (key, value) in mapping {
        println!("{:?}: {:?}", key, value);
    }
}
```

`as_mapping()` 返回 Mapping 的引用。

你可以通过遍历获得所有 key-value pairs。

## 一个完整的读取示例

YAML：

```yaml
application:
  name: demo
  enabled: true
  replicas: 3
  version: 1.25

  tags:
    - development
    - testing
    - rust
```

Rust：

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() {
    let input = r#"
application:
  name: demo
  enabled: true
  replicas: 3
  version: 1.25
  tags:
    - development
    - testing
    - rust
"#;

    let docs = Yaml::load_from_str(input).unwrap();

    let doc = &docs[0];
    let app = &doc["application"];

    let name = app["name"].as_str().unwrap();
    let enabled = app["enabled"].as_bool().unwrap();
    let replicas = app["replicas"].as_integer().unwrap();
    let version = app["version"].as_floating_point().unwrap();

    println!("Name: {}", name);
    println!("Enabled: {}", enabled);
    println!("Replicas: {}", replicas);
    println!("Version: {}", version);

    if let Some(tags) = app["tags"].as_vec() {
        for tag in tags {
            println!("Tag: {}", tag.as_str().unwrap());
        }
    }
}
```

这个例子已经包含了大部分日常 YAML 读取操作。

---

# 如何处理 YAML 错误

在真实程序中，不应该到处使用 unwrap()。

例如：

```rust
let docs = Yaml::load_from_str(input).unwrap();
```

如果 YAML 格式错误，程序就会 panic。

更好的做法是使用 Result。

## 使用 Result

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let input = "name: Alice\nage: 30";

    let docs = Yaml::load_from_str(input)?;

    println!("{:?}", docs);

    Ok(())
}
```

这里：

```rust
?
```

会将错误向上传播。

如果解析成功，程序继续执行。

如果解析失败，main 返回错误。

## 区分解析错误和数据类型错误

这里有一个很重要的区别。

第一种：YAML 语法错误。

例如：

```yaml
name: Alice
  age: 30
```

缩进可能不符合 YAML 语法。

这种情况属于解析阶段的错误。

第二种：YAML 语法正确，但数据类型不符合预期。

例如：

```yaml
age: thirty
```

这段 YAML 本身没有问题。

但是：

```rust
let age = doc["age"].as_integer();
```

返回的是：

```rust
None
```

原因是：

- YAML 成功解析了。
- 但 age 实际是 String。
- 你却希望将它作为 Integer 读取。

所以：

**Result 主要处理解析过程中的错误，而 Option 经常用于处理节点类型不匹配或数据不存在的情况。**

这是理解 Saphyr API 非常重要的一点。

## 一个更安全的读取模式

```rust
let age = doc["age"]
    .as_integer()
    .ok_or("age must be an integer")?;
```

这里：

1. `as_integer()` 尝试读取整数。
2. 成功返回 Some(i64)。
3. 失败返回 None。
4. `ok_or()` 将 None 转换成 Err。
5. `?` 将错误返回给调用者。

这样就不需要使用 unwrap()。

---

# YAML Serialization：生成 YAML

前面介绍了 YAML Deserialization。

现在反过来看看如何生成 YAML。

Saphyr 提供了：

```rust
YamlEmitter
```

用于将 Yaml 数据结构转换成 YAML 字符串。

## 最简单的 Serialization

```rust
use saphyr::{LoadableYamlNode, Yaml, YamlEmitter};

fn main() {
    let input = r#"
name: Alice
age: 30
"#;

    let docs = Yaml::load_from_str(input).unwrap();

    let doc = &docs[0];

    let mut output = String::new();

    let mut emitter = YamlEmitter::new(&mut output);

    emitter.dump(doc).unwrap();

    println!("{}", output);
}
```

核心部分：

```rust
let mut output = String::new();
```

创建一个空字符串，用于保存生成的 YAML。

接下来：

```rust
let mut emitter = YamlEmitter::new(&mut output);
```

创建一个 YAML Emitter。

最后：

```rust
emitter.dump(doc).unwrap();
```

将 Yaml 对象转换成 YAML 文本，并写入 output。

## 为什么使用 &mut String？

因为 Emitter 需要修改 output。

这里：

```rust
&mut output
```

表示可变借用。

Emitter 可以在不获取 output 所有权的情况下，将生成的内容写入这个字符串。

## 为什么 Emitter 需要 mut？

因为 dump() 会改变 Emitter 内部的状态。

因此：

```rust
let mut emitter
```

表示允许修改 emitter。

## 输出 YAML

例如：

```yaml
name: Alice
age: 30
```

最终会被写入：

```rust
output
```

然后你可以：

```rust
println!("{}", output);
```

也可以：

```rust
std::fs::write("output.yaml", output).unwrap();
```

将结果保存到文件。

## Serialization 的完整过程

```text
Yaml Object
    |
    v
YamlEmitter
    |
    v
String
    |
    v
output.yaml
```

注意：

Saphyr 的主要处理对象是自己的 Yaml 数据结构。

它并不是通过 Serde Serialize trait 自动序列化任意 Rust struct 的。

如果你的输入是普通 Rust struct，并且希望直接生成 YAML，可以考虑使用支持 Serde 的 YAML 序列化库。

---

# 处理 YAML 文件

前面我们使用的是字符串。

但在实际程序中，YAML 通常保存在文件中。

Rust 可以使用标准库的 std::fs 读取和写入文件。

## 读取 YAML 文件

假设有一个文件：

config.yaml

```yaml
application:
  name: demo
  enabled: true
  replicas: 3
```

Rust：

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let input = std::fs::read_to_string("config.yaml")?;

    let docs = Yaml::load_from_str(&input)?;

    let doc = &docs[0];

    println!("{:?}", doc);

    Ok(())
}
```

这里：

```rust
std::fs::read_to_string()
```

读取文件内容，并返回 String。

接下来：

```rust
Yaml::load_from_str(&input)
```

将字符串解析成 Yaml 数据结构。

## 写入 YAML 文件

假设我们已经获得了一个 Yaml 对象。

```rust
use saphyr::{LoadableYamlNode, Yaml, YamlEmitter};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let input = std::fs::read_to_string("config.yaml")?;

    let docs = Yaml::load_from_str(&input)?;

    let doc = &docs[0];

    let mut output = String::new();

    let mut emitter = YamlEmitter::new(&mut output);

    emitter.dump(doc)?;

    std::fs::write("output.yaml", output)?;

    Ok(())
}
```

这个程序完成了：

1. 读取 config.yaml。
2. 解析 YAML。
3. 获取第一个 document。
4. 将 Yaml 对象重新序列化。
5. 写入 output.yaml。

## 为什么重新序列化后的文件可能不一样？

这里有一个值得注意的地方。

Saphyr 的主要目标是正确解析和表达 YAML 数据。

它不是一个专门用于保持原始文件格式的文本编辑器。

因此，重新生成 YAML 时：

- 缩进可能发生变化。
- Scalar 的引号风格可能变化。
- 空白和排版可能变化。
- 注释不应该被默认认为会原样保留。

如果你的需求是修改 YAML 的某个字段，同时要求保留原文件中的所有注释、空格和格式，那么需要特别考虑这种需求，而不能简单地把普通解析和重新序列化等同于文本级别的无损编辑。

---

# YAML 多文档处理

这是 YAML 一个比较有意思的特性。

一个 YAML 文件可以包含多个独立的 documents。

通过：

```yaml
---
name: Alice
age: 30
---
name: Bob
age: 25
---
name: Charlie
age: 35
```

三个 `---` 分隔的部分，分别表示三个 documents。

## 为什么 YAML 支持多个 Documents？

YAML 不只是配置文件格式。

它也可以用来表达一组独立的数据对象。

例如，一个文件中可以存放：

- 多个用户。
- 多个配置对象。
- 多个部署资源。
- 多个独立的数据记录。

每个 document 都有自己的根节点。

## Saphyr 如何处理多文档？

还记得之前的代码吗？

```rust
let docs = Yaml::load_from_str(input)?;
```

它返回：

```rust
Vec<Yaml>
```

这正是为了支持多个 documents。

例如：

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() {
    let input = r#"
---
name: Alice
age: 30
---
name: Bob
age: 25
---
name: Charlie
age: 35
"#;

    let docs = Yaml::load_from_str(input).unwrap();

    println!("Documents: {}", docs.len());

    for (index, doc) in docs.iter().enumerate() {
        let name = doc["name"].as_str().unwrap();

        let age = doc["age"].as_integer().unwrap();

        println!("Document {}", index + 1);
        println!("Name: {}", name);
        println!("Age: {}", age);
    }
}
```

输出：

```text
Documents: 3

Document 1
Name: Alice
Age: 30

Document 2
Name: Bob
Age: 25

Document 3
Name: Charlie
Age: 35
```

## 只处理第一个 Document

如果你只需要第一个 document：

```rust
let docs = Yaml::load_from_str(input)?;

let first = &docs[0];
```

不过，在处理不可信输入时，应该先判断 Vec 是否为空：

```rust
if let Some(first) = docs.first() {
    println!("{:?}", first);
}
```

## 分别序列化多个 Documents

假设我们需要将所有 documents 分别输出。

可以这样：

```rust
use saphyr::{LoadableYamlNode, Yaml, YamlEmitter};

fn main() {
    let input = r#"
---
name: Alice
---
name: Bob
"#;

    let docs = Yaml::load_from_str(input).unwrap();

    for doc in &docs {
        let mut output = String::new();

        let mut emitter = YamlEmitter::new(&mut output);

        emitter.dump(doc).unwrap();

        println!("---");
        println!("{}", output);
    }
}
```

这里每个 document 都会单独进行序列化。

如果你希望重新生成一个包含多个 documents 的 YAML 文件，可以根据需要将每个输出拼接起来，并使用 `---` 作为 document separator。

---

# YAML Anchors、Aliases 和 Tags

到这里，我们已经掌握了 YAML 的基础数据结构。

接下来认识三个稍微高级一点的 YAML 功能。

## Anchors

Anchor 是 YAML 中用于给一个节点定义名称的机制。

例如：

```yaml
defaults: &defaults
  retries: 3
  enabled: true
```

这里：

```yaml
&defaults
```

就是一个 Anchor。

它为当前节点定义了一个可被引用的名称。

## Aliases

Alias 可以引用之前定义的 Anchor。

例如：

```yaml
defaults: &defaults
  retries: 3
  enabled: true

development:
  <<: *defaults

production:
  <<: *defaults
```

这里：

```yaml
*defaults
```

表示引用前面定义的 Anchor。

它的一个典型用途是减少重复配置。

需要注意：

Saphyr 当前文档将 Alias 标记为尚未完全支持的功能。

因此，不要因为 YAML 规范支持 Anchors 和 Aliases，就假设所有相关行为在 Saphyr 中都已经完整实现。

对于依赖复杂 Alias 行为的场景，应先验证实际版本的支持程度。

## Tags

YAML 允许给节点附加 Tag。

例如：

```yaml
value: !custom 123
```

这里：

```yaml
!custom
```

就是一个用户自定义 Tag。

Saphyr 会将它表示为：

```rust
Yaml::Tagged(tag, node)
```

可以通过：

```rust
value.get_tagged_node()
```

获取被标记的节点。

例如：

```rust
if let Some(node) = value.get_tagged_node() {
    println!("{:?}", node);
}
```

Saphyr 对用户自定义 Tag 采取比较保守的处理方式。

它不会根据 Tag 自动创建任意 Rust 对象。

例如：

```yaml
value: !custom 123
```

其中的 123 仍然可以被识别为整数。

Tag 本身则作为额外的信息保留。

## YAML Core Schema Tags

YAML 还定义了一些标准 Tag：

```yaml
name: !!str Alice
age: !!int 30
enabled: !!bool true
```

例如：

- `!!str`：String
- `!!int`：Integer
- `!!float`：Floating-point
- `!!bool`：Boolean
- `!!null`：Null

Saphyr 可以识别 YAML Core Schema Tags。

如果显式指定的类型和内容不匹配，例如：

```yaml
age: !!int hello
```

解析过程会遇到 BadValue。

这有助于发现数据类型不一致的问题。

---

# Yaml 与 YamlOwned

这一部分涉及 Rust 的一个重要概念：

**Ownership 和 Borrowing。**

Saphyr 提供了两种主要的 YAML 数据类型：

```rust
Yaml
```

以及：

```rust
YamlOwned
```

## Yaml

Yaml 是一个可能借用输入数据的类型。

它带有生命周期参数：

```rust
Yaml<'input>
```

这意味着：

Yaml 中的部分字符串数据可以直接引用原始输入。

例如：

```rust
let input = String::from("name: Alice");

let docs = Yaml::load_from_str(&input)?;
```

这里 docs 中的 Yaml 数据可能借用 input 的内容。

因此，只要 Yaml 仍然需要这些借用数据，原始 input 就必须保持有效。

这种方式可以减少不必要的字符串复制。

## YamlOwned

YamlOwned 则不依赖原始输入的生命周期。

它拥有自己的数据。

例如：

```rust
let owned: YamlOwned = ...;
```

它不需要一直借用原始 YAML 字符串。

适用于：

- 希望将 YAML 数据长期保存。
- 不希望数据结构依赖输入字符串的生命周期。
- 希望将 YAML 数据传递到其他上下文。

当然，Owned 版本可能需要额外的内存分配和数据复制。

## 两者的区别

| 比较 | Yaml | YamlOwned |
|---|---|---|
| 是否借用输入 | 可以 | 不需要 |
| 生命周期参数 | 有 | 无需依赖输入生命周期 |
| 数据所有权 | 部分数据可能属于输入 | 自己拥有数据 |
| 字符串复制 | 可以减少 | 可能需要复制 |
| 适用场景 | 解析后直接处理 | 需要脱离输入长期保存 |

初学阶段，优先使用普通的 Yaml 即可。

当你真正遇到生命周期管理问题时，再考虑 YamlOwned。

## MarkedYaml

Saphyr 还提供：

```rust
MarkedYaml
```

以及：

```rust
MarkedYamlOwned
```

它们除了保存 YAML 数据，还会保存节点在原始输入中的位置信息。

这对于错误诊断、编辑器和 YAML 分析工具非常有用。

例如，你可能希望知道：

```yaml
application:
  replicas: invalid
```

其中 `invalid` 出现在原始文件的哪一行、哪一列。

这类需求就可以利用带有 Marker 的 YAML 节点。

---

# 总结：建立完整的知识体系

恭喜你，已经完成了 Saphyr 的入门学习。

最后，我们把整个知识体系重新梳理一次。

## Saphyr 的核心 API

| API | 用途 |
|---|---|
| `Yaml` | 核心 YAML 数据类型 |
| `LoadableYamlNode` | 提供 YAML 加载方法的 trait |
| `Yaml::load_from_str()` | 从字符串解析 YAML |
| `as_str()` | 获取 String |
| `as_integer()` | 获取 Integer |
| `as_floating_point()` | 获取 Floating-point |
| `as_bool()` | 获取 Boolean |
| `as_vec()` | 获取 Sequence |
| `as_mapping()` | 获取 Mapping |
| `is_null()` | 检查是否为 Null |
| `is_sequence()` | 检查是否为 Sequence |
| `is_mapping()` | 检查是否为 Mapping |
| `get_tagged_node()` | 获取 Tagged 节点的内容 |
| `YamlEmitter` | YAML 序列化器 |
| `dump()` | 将 Yaml 对象写入输出 |

## 最常用的代码模板

### YAML Deserialization

```rust
use saphyr::{LoadableYamlNode, Yaml};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let input = std::fs::read_to_string("config.yaml")?;

    let docs = Yaml::load_from_str(&input)?;

    let doc = docs.first().ok_or("No YAML document found")?;

    let name = doc["name"]
        .as_str()
        .ok_or("name must be a string")?;

    println!("Name: {}", name);

    Ok(())
}
```

### YAML Serialization

```rust
use saphyr::{LoadableYamlNode, Yaml, YamlEmitter};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let input = std::fs::read_to_string("config.yaml")?;

    let docs = Yaml::load_from_str(&input)?;

    let doc = docs.first().ok_or("No YAML document found")?;

    let mut output = String::new();

    let mut emitter = YamlEmitter::new(&mut output);

    emitter.dump(doc)?;

    std::fs::write("output.yaml", output)?;

    Ok(())
}
```

## 最重要的几个概念

如果只记住几个知识点，我建议记住下面这些：

**第一：Yaml 是 enum。**

它可以表示不同类型的 YAML 节点。

**第二：YAML 的三个基本结构是 Scalar、Sequence 和 Mapping。**

它们分别对应单个值、列表和键值对集合。

**第三：load_from_str 返回 Vec<Yaml>。**

因为一个 YAML 输入流可以包含多个 documents。

**第四：as_xxx() 通常返回 Option。**

因为 YAML 节点的实际类型可能和你预期的类型不一致。

**第五：YamlEmitter 负责 Serialization。**

它将 Saphyr 的 Yaml 数据结构重新转换成 YAML 文本。

**第六：Yaml 和 YamlOwned 的区别在于数据所有权。**

一个可以借用原始输入，另一个拥有自己的数据。

---

# 睡前回顾

今天我们认识了 Saphyr。

它的核心思想其实非常简单：

先将 YAML 解析成一种通用的数据结构，然后通过 Rust API 访问和操作这些数据。

你可以把它理解成：

```text
YAML
  |
  v
Parser
  |
  v
Yaml
  |
  +---- Inspect
  |
  +---- Read
  |
  +---- Modify
  |
  v
YamlEmitter
  |
  v
YAML
```

如果你已经理解了这个流程，那么 Saphyr 最核心的设计思想就已经掌握了。

最后记住一个区别：

Serde 更关注 Rust 类型和数据格式之间的映射。

Saphyr 更关注 YAML 本身的解析、表示和操作。

两者解决的问题有交集，但并不是同一个东西。
