---
title: "Serialization with Serde"
---

# Rust Serde Tutorial：理解 Rust 的序列化与反序列化框架

## 什么是 Serde？

Serde 是 Rust 生态中最重要的序列化和反序列化框架之一。

它的名字来自两个英文单词：

- Serialization：序列化
- Deserialization：反序列化

所谓序列化，就是将程序中的数据结构转换成某种可以存储、传输或交换的格式。

例如，我们在 Rust 中定义一个结构体：

```rust
struct User {
    name: String,
    age: u32
}
```

创建一个实例：

```rust
let user = User {
    name: String::from("Alice"),
    age: 30
};
```

这个对象存在于 Rust 程序的内存中。

但是，如果我们希望：

- 将它保存到 JSON 文件
- 通过 HTTP API 发送给其他服务
- 将它写入数据库
- 转换成 YAML 或 TOML
- 从网络接收 JSON 并还原成 Rust 对象

就需要解决一个问题：

**如何将 Rust 的数据结构与外部数据格式进行转换？**

这正是 Serde 解决的问题。

例如，将上面的 User 对象序列化成 JSON：

```json
{
  "name": "Alice",
  "age": 30
}
```

反过来，也可以将 JSON 转换回 Rust 对象。

```rust
let user: User = serde_json::from_str(json_string)?;
```

这里需要注意：

Serde 本身并不负责 JSON、YAML 或 TOML 的具体解析。

Serde 提供的是一套通用的序列化和反序列化框架，而具体的数据格式由不同的实现 crate 提供。

例如：

| Crate | 用途 |
|---|---|
| serde | 核心序列化框架 |
| serde_json | JSON 支持 |
| serde_yaml | YAML 支持 |
| toml | TOML 支持 |
| bincode | 二进制序列化 |
| postcard | 面向嵌入式等场景的紧凑二进制序列化 |

这意味着，同一个 Rust struct 可以使用不同的格式进行序列化，而不需要为每种格式重新编写转换逻辑。

---

## 为什么需要一个独立的序列化框架？

在理解 Serde 之前，我们先思考一个设计问题。

假设没有 Serde。

我们需要自己编写 JSON 序列化代码：

```rust
struct User {
    name: String,
    age: u32
}

fn user_to_json(user: &User) -> String {
    format!(
        "{{\"name\":\"{}\",\"age\":{}}}",
        user.name,
        user.age
    )
}
```

这段代码看起来很简单。

但很快就会遇到问题：

- 字符串里面有双引号怎么办？
- 字符串里面有换行符怎么办？
- 如何处理嵌套 struct？
- 如何处理 Vec？
- 如何处理 Option？
- 如何处理 enum？
- 如何处理 HashMap？
- 如何处理不同的数据格式？

例如：

```rust
let user = User {
    name: String::from("Alice \"The Developer\""),
    age: 30
};
```

简单使用 format! 就可能生成不合法的 JSON。

当然，我们可以不断增加代码，逐一解决这些问题。

但是，如果 JSON、YAML、TOML 都需要支持，就会出现另一个问题：

每种格式都需要一套独立的转换实现。

这会导致大量重复代码。

Serde 的设计思想就是将这两个问题分开：

**数据结构如何描述，与数据格式如何编码，是两个不同的问题。**

Serde 将其拆分为两个部分：

```text
          Rust Data Structure
                   |
                   |
              Serde Traits
                   |
          +--------+--------+
          |                 |
          v                 v
       JSON Format      YAML Format
          |                 |
          v                 v
      serde_json       serde_yaml
```

Rust 类型只需要实现 Serde 定义的 trait。

不同格式的 crate 负责将这些数据转换成对应的格式。

这就是 Serde 最重要的设计思想：

**Data Model 与 Data Format 解耦。**

---

## Serde 的两个核心 Trait

Serde 的核心是两个 trait：

```rust
Serialize
Deserialize
```

它们分别负责两个方向。

### Serialize

Serialize 负责：

```text
Rust Data Structure -> External Data Format
```

例如：

```rust
#[derive(Serialize)]
struct User {
    name: String,
    age: u32
}
```

有了 Serialize，我们就可以把 User 转换成 JSON：

```rust
let json = serde_json::to_string(&user)?;
```

结果：

```json
{"name":"Alice","age":30}
```

### Deserialize

Deserialize 负责相反的方向：

```text
External Data Format -> Rust Data Structure
```

例如：

```rust
#[derive(Deserialize)]
struct User {
    name: String,
    age: u32
}
```

然后：

```rust
let json = r#"{"name":"Alice","age":30}"#;

let user: User = serde_json::from_str(json)?;
```

现在，user 就是一个普通的 Rust struct 实例。

### 为什么它们是两个独立的 Trait？

你可能会问：

为什么不把 Serialize 和 Deserialize 合并成一个 trait？

因为这两个方向并不总是对称的。

例如：

一个密码字段可以允许序列化，但不希望反序列化。

或者某个字段在序列化时需要计算，而在反序列化时不需要。

因此，Serde 将两个方向独立设计。

你可以只实现其中一个：

```rust
#[derive(Serialize)]
struct PublicUser {
    name: String
}
```

也可以同时实现：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,
    age: u32
}
```

这种设计让数据转换具有更大的灵活性。

---

## Serde 的核心设计：Data Model

这是理解 Serde 最重要的部分。

我们前面提到：

Serde 希望让数据结构与数据格式解耦。

那么，Serde 如何实现这一点？

答案是：Serde 定义了一套通用的数据模型，称为 Serde Data Model。

它定义了常见的数据类型，例如：

- Boolean
- Signed Integer
- Unsigned Integer
- Floating Point
- String
- Bytes
- Option
- Unit
- Sequence
- Map
- Struct
- Enum

例如：

```rust
struct User {
    name: String,
    age: u32
}
```

Serde 并不要求 JSON crate 理解 Rust 的 User 类型。

相反，它通过一套统一的接口描述 User：

```text
Struct: User
    |
    +-- Field: name
    |       |
    |       +-- String: "Alice"
    |
    +-- Field: age
            |
            +-- Unsigned Integer: 30
```

JSON serializer 只需要理解这些通用的数据类型，然后将它们转换成 JSON。

YAML serializer 也只需要理解同一套数据模型，然后转换成 YAML。

这样，Serde 就建立了一个中间抽象层。

```text
                  Rust Types
                      |
                      v
              Serde Data Model
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
         JSON        YAML        TOML
```

这和编译器中的中间表示（Intermediate Representation，IR）有一些相似之处。

编译器不需要为每一种源语言和每一种目标机器都实现一套直接转换逻辑。

它可以通过统一的中间表示降低复杂度。

Serde 使用类似的思想解决数据格式转换问题。

---

## Derive Macro：为什么只写一行代码就能序列化？

到目前为止，我们看到的代码都是：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,
    age: u32
}
```

为什么只需要这一行 derive，就能让 User 支持序列化和反序列化？

这是因为 Serde 提供了 derive macro。

Rust 的 derive macro 可以根据一个 struct 或 enum 的定义，自动生成相应的 trait 实现代码。

例如：

```rust
#[derive(Serialize)]
struct User {
    name: String,
    age: u32
}
```

可以从概念上理解为编译器帮我们生成了类似这样的代码：

```rust
impl Serialize for User {
    fn serialize<S>(
        &self,
        serializer: S
    ) -> Result<S::Ok, S::Error>
    where
        S: Serializer
    {
        // Serialize the name field
        // Serialize the age field
        // Build a serialized struct
    }
}
```

这里是为了理解而简化的示意代码，不是 Serde 实际生成的完整实现。

实际生成的代码会处理：

- 每个字段的类型
- 字段名称
- 嵌套数据结构
- 泛型约束
- 序列化属性
- 错误处理

因此，derive macro 极大减少了手写 Serialize 和 Deserialize 实现的工作量。

### 需要启用 derive feature

Serde 的 derive 功能需要启用相应的 Cargo feature。

Cargo.toml：

```toml
[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

然后：

```rust
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
struct User {
    name: String,
    age: u32
}
```

注意：

Serialize 和 Deserialize 是两个 trait。

derive(Serialize, Deserialize) 则是使用两个 derive macro，为 User 自动生成这两个 trait 的实现。

---

## 一个完整的 JSON 示例

现在我们把前面介绍的知识组合起来。

Cargo.toml：

```toml
[package]
name = "serde-demo"
version = "0.1.0"
edition = "2024"

[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

main.rs：

```rust
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug)]
struct User {
    name: String,
    age: u32
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let user = User {
        name: String::from("Alice"),
        age: 30
    };

    // Serialize Rust struct into JSON
    let json = serde_json::to_string(&user)?;

    println!("JSON: {}", json);

    // Deserialize JSON into Rust struct
    let restored: User = serde_json::from_str(&json)?;

    println!("User: {:?}", restored);

    Ok(())
}
```

输出：

```text
JSON: {"name":"Alice","age":30}
User: User { name: "Alice", age: 30 }
```

这里有几个值得注意的地方。

首先：

```rust
serde_json::to_string(&user)
```

它返回：

```rust
Result<String, serde_json::Error>
```

因为序列化也可能失败。

其次：

```rust
serde_json::from_str::<User>(&json)
```

或者使用类型推断：

```rust
let restored: User = serde_json::from_str(&json)?;
```

它将 JSON 字符串转换成 User。

这里的泛型参数 User 告诉 serde_json：

最终希望得到什么 Rust 类型。

---

## Serde Attributes：控制序列化行为

derive macro 已经非常方便。

但实际开发中，我们经常希望控制字段在序列化和反序列化时的行为。

Serde 提供了一套 attributes。

它们通常以以下形式出现：

```rust
#[serde(...)]
```

### rename：修改字段名称

假设 Rust 中的字段使用 snake_case：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    first_name: String
}
```

默认 JSON：

```json
{
  "first_name": "Alice"
}
```

如果希望 JSON 使用 camelCase：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    #[serde(rename = "firstName")]
    first_name: String
}
```

结果：

```json
{
  "firstName": "Alice"
}
```

也可以在 struct 层面统一指定命名规则：

```rust
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct User {
    first_name: String,
    last_name: String
}
```

结果：

```json
{
  "firstName": "Alice",
  "lastName": "Smith"
}
```

常见的命名规则包括：

- snake_case
- camelCase
- PascalCase
- kebab-case
- SCREAMING_SNAKE_CASE

### skip：忽略某个字段

有时我们不希望某个字段出现在 JSON 中。

例如：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,

    #[serde(skip)]
    password: String
}
```

序列化结果：

```json
{
  "name": "Alice"
}
```

password 不会被序列化。

需要注意，skip 会同时影响序列化和反序列化。

反序列化时，被跳过的字段会使用 Default::default()。

如果类型没有 Default 实现，就需要提供其他默认值处理方式。

### skip_serializing：只在序列化时忽略

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,

    #[serde(skip_serializing)]
    password: String
}
```

这样：

- 序列化时不输出 password。
- 反序列化时仍然可以读取 password。

### skip_deserializing：只在反序列化时忽略

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,

    #[serde(skip_deserializing)]
    internal_id: u64
}
```

这样：

- 序列化时会输出 internal_id。
- 反序列化时忽略输入中的 internal_id，并使用默认值。

### default：提供默认值

假设 JSON 中没有 age 字段：

```json
{
  "name": "Alice"
}
```

但是 Rust struct 要求 age：

```rust
struct User {
    name: String,
    age: u32
}
```

默认情况下，反序列化会失败。

可以使用：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,

    #[serde(default)]
    age: u32
}
```

如果 JSON 中缺少 age，就使用 u32 的默认值，也就是 0。

也可以指定自定义默认值：

```rust
fn default_age() -> u32 {
    18
}

#[derive(Serialize, Deserialize)]
struct User {
    name: String,

    #[serde(default = "default_age")]
    age: u32
}
```

现在，如果 JSON 缺少 age，就会调用 default_age()。

### skip_serializing_if：满足条件时忽略字段

例如：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,

    #[serde(skip_serializing_if = "Option::is_none")]
    nickname: Option<String>
}
```

当 nickname 是 None 时，序列化结果不会包含 nickname。

如果：

```rust
let user = User {
    name: String::from("Alice"),
    nickname: None
};
```

结果：

```json
{
  "name": "Alice"
}
```

如果 nickname 是 Some("Ally")，则会正常输出。

---

## Option 和 Serde

Option 是 Rust 中非常常见的数据类型。

它表示一个值可能存在，也可能不存在。

```rust
enum Option<T> {
    Some(T),
    None
}
```

例如：

```rust
struct User {
    name: String,
    nickname: Option<String>
}
```

Serde 默认支持 Option。

例如：

```rust
let user = User {
    name: String::from("Alice"),
    nickname: None
};
```

默认 JSON：

```json
{
  "name": "Alice",
  "nickname": null
}
```

注意：

Option::None 默认会序列化为 JSON null，而不是自动省略字段。

如果希望 None 时不输出字段，需要：

```rust
#[serde(skip_serializing_if = "Option::is_none")]
```

这是一个很常见的实际开发场景。

---

## Enum 的序列化

Serde 不仅支持 struct，也支持 enum。

例如：

```rust
#[derive(Serialize, Deserialize, Debug)]
enum Status {
    Active,
    Disabled
}
```

默认情况下，JSON 会使用字符串表示 unit variant：

```rust
let status = Status::Active;

let json = serde_json::to_string(&status)?;
```

结果：

```json
"Active"
```

如果 enum 带有数据：

```rust
#[derive(Serialize, Deserialize)]
enum Message {
    Text(String),
    Number(i32)
}
```

那么：

```rust
let message = Message::Text(String::from("Hello"));
```

默认 JSON 表示为：

```json
{
  "Text": "Hello"
}
```

Serde 支持多种 enum 表示形式。

### Externally Tagged

这是默认形式：

```rust
#[derive(Serialize, Deserialize)]
enum Message {
    Text(String),
    Number(i32)
}
```

JSON：

```json
{
  "Text": "Hello"
}
```

### Internally Tagged

```rust
#[derive(Serialize, Deserialize)]
#[serde(tag = "type")]
enum Message {
    Text { content: String },
    Number { value: i32 }
}
```

JSON：

```json
{
  "type": "Text",
  "content": "Hello"
}
```

### Adjacently Tagged

```rust
#[derive(Serialize, Deserialize)]
#[serde(tag = "type", content = "data")]
enum Message {
    Text(String),
    Number(i32)
}
```

JSON：

```json
{
  "type": "Text",
  "data": "Hello"
}
```

### Untagged

```rust
#[derive(Serialize, Deserialize)]
#[serde(untagged)]
enum Value {
    Integer(i64),
    Text(String)
}
```

JSON：

```json
42
```

或者：

```json
"Hello"
```

这种模式不会额外添加 enum variant 的名称。

但要注意，untagged enum 在反序列化时需要根据数据内容判断匹配哪个 variant。如果多个 variant 的数据结构相似，可能产生歧义。

---

## Serde 如何支持不同的数据格式？

现在我们回到 Serde 最初的设计思想。

假设有一个 User：

```rust
#[derive(Serialize, Deserialize)]
struct User {
    name: String,
    age: u32
}
```

这个 User 并不关心最终使用 JSON 还是 YAML。

只要有相应的数据格式 crate，就可以进行转换。

### JSON

Cargo.toml：

```toml
serde_json = "1"
```

代码：

```rust
let json = serde_json::to_string(&user)?;
```

### YAML

Cargo.toml：

```toml
serde_yaml = "0.9"
```

代码：

```rust
let yaml = serde_yaml::to_string(&user)?;
```

### TOML

Cargo.toml：

```toml
toml = { version = "0.8", features = ["serde"] }
```

代码：

```rust
let toml = toml::to_string(&user)?;
```

同一个 Rust 类型，不需要修改 struct 定义，就可以使用不同的格式。

```text
                    User
                     |
                     |
                  Serialize
                     |
          +----------+----------+
          |          |          |
          v          v          v
         JSON       YAML       TOML
```

这就是 Serde 最有价值的设计之一。

---

## Deserialize 时的数据验证

Serde 的 Deserialize 主要负责：

**将外部数据转换为符合 Rust 类型定义的数据结构。**

但它不自动负责所有业务逻辑验证。

例如：

```rust
#[derive(Deserialize)]
struct User {
    name: String,
    age: u32
}
```

输入：

```json
{
  "name": "Alice",
  "age": "thirty"
}
```

Serde 会发现 age 的类型不匹配，并返回错误。

因为 Rust 定义的是 u32，而 JSON 提供的是字符串。

但是，如果输入：

```json
{
  "name": "Alice",
  "age": 200
}
```

Serde 不会报错。

因为 200 是合法的 u32。

但如果业务规则要求年龄不能超过 150，就需要额外验证。

例如：

```rust
#[derive(Deserialize)]
struct User {
    name: String,
    age: u32
}

fn validate_user(user: &User) -> Result<(), String> {
    if user.age > 150 {
        return Err(String::from("Age cannot exceed 150"));
    }

    Ok(())
}
```

然后：

```rust
let user: User = serde_json::from_str(json)?;

validate_user(&user)?;
```

这体现了一个重要区别：

- Deserialize：验证数据能否转换成指定 Rust 类型。
- Business Validation：验证数据是否符合业务规则。

两者不应该混为一谈。

---

## 自定义 Serialize 和 Deserialize

Derive macro 可以覆盖大部分常见场景。

但是，有时我们需要完全控制序列化和反序列化行为。

这时就可以手动实现 Serialize 和 Deserialize trait。

例如，我们希望将一个 Rust 类型序列化成字符串。

```rust
use serde::{Serialize, Serializer};

struct UserId(u64);

impl Serialize for UserId {
    fn serialize<S>(
        &self,
        serializer: S
    ) -> Result<S::Ok, S::Error>
    where
        S: Serializer
    {
        serializer.serialize_str(&self.0.to_string())
    }
}
```

现在：

```rust
let id = UserId(123);

let json = serde_json::to_string(&id)?;
```

输出：

```json
"123"
```

虽然 UserId 内部保存的是 u64，但我们自定义了序列化行为，让它输出 JSON string。

### 自定义 Deserialize

反序列化需要稍微复杂一些。

Serde 提供了 Visitor Pattern 来实现自定义反序列化。

例如：

```rust
use serde::de::{self, Visitor};
use serde::{Deserialize, Deserializer};
use std::fmt;

struct UserId(u64);

impl<'de> Deserialize<'de> for UserId {
    fn deserialize<D>(
        deserializer: D
    ) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>
    {
        struct UserIdVisitor;

        impl<'de> Visitor<'de> for UserIdVisitor {
            type Value = UserId;

            fn expecting(
                &self,
                formatter: &mut fmt::Formatter
            ) -> fmt::Result {
                formatter.write_str("a string containing a user ID")
            }

            fn visit_str<E>(
                self,
                value: &str
            ) -> Result<UserId, E>
            where
                E: de::Error
            {
                let id = value.parse::<u64>()
                    .map_err(E::custom)?;

                Ok(UserId(id))
            }
        }

        deserializer.deserialize_str(UserIdVisitor)
    }
}
```

现在：

```rust
let id: UserId = serde_json::from_str("\"123\"")?;
```

就可以得到：

```rust
UserId(123)
```

Visitor 是 Serde 反序列化设计中的重要组成部分。

它允许不同的数据格式将解析出来的值交给一个统一的访问者处理。

例如：

```text
JSON Parser
    |
    v
Deserializer
    |
    v
Visitor
    |
    v
UserId
```

对于大多数日常开发，derive macro 已经足够。

只有在需要特殊数据转换规则时，才需要考虑手动实现这些 trait。

---

## Serialize 和 Deserialize 的生命周期

在 Serde 中，你可能经常看到这样的代码：

```rust
impl<'de> Deserialize<'de> for MyType {
    // ...
}
```

这里的 `'de` 是一个生命周期参数。

它代表 deserialization lifetime。

为什么反序列化需要生命周期？

因为反序列化时，数据可能来自一个已经存在的字符串或字节缓冲区。

例如：

```rust
#[derive(Deserialize)]
struct User<'a> {
    name: &'a str
}
```

这里的 name 是一个字符串引用，而不是拥有所有权的 String。

Serde 可以让反序列化后的对象直接引用输入数据中的字符串，而不需要额外复制。

但是，这意味着：

User 的生命周期不能超过原始输入数据的生命周期。

例如：

```rust
let json = String::from(r#"{"name":"Alice"}"#);

let user: User = serde_json::from_str(&json)?;
```

user 中的 name 引用的是 json 内部的数据。

因此，json 必须比 user 活得更久。

如果不需要这种零拷贝能力，通常直接使用 String 会更简单：

```rust
#[derive(Deserialize)]
struct User {
    name: String
}
```

这里 User 自己拥有 name 的字符串数据。

### DeserializeOwned

Serde 还提供了一个非常有用的 trait：

```rust
DeserializeOwned
```

它可以理解为：

对于任意输入数据生命周期，都可以反序列化出一个不借用输入数据的拥有所有权的类型。

在很多 API 和通用工具函数中，你会看到：

```rust
T: DeserializeOwned
```

它通常意味着：

调用方不需要担心返回对象引用了输入缓冲区。

这是理解 Serde 泛型 API 时非常值得掌握的概念。

---

## Serde 与 JSON Parser 的关系

这里我们进一步理解一下：

Serde 本身并不是 JSON parser。

例如：

```rust
let user: User = serde_json::from_str(json)?;
```

这段代码背后涉及两个不同的组件：

- serde_json：负责读取和解析 JSON。
- Serde：提供统一的 Deserialize 接口，让解析结果能够构造成 User。

可以简化理解为：

```text
                 JSON String
                      |
                      v
                serde_json
                      |
                      v
                 Deserializer
                      |
                      v
              Deserialize Trait
                      |
                      v
                    User
```

反方向也是类似的：

```text
                   User
                    |
                    v
             Serialize Trait
                    |
                    v
                 Serializer
                    |
                    v
               serde_json
                    |
                    v
                JSON String
```

这里需要注意：

Serde 的 Serializer 和 Deserializer 是 trait。

具体的 JSON Serializer、JSON Deserializer 则由 serde_json 实现。

这就是为什么 Serde 可以支持 JSON、YAML、TOML 等不同的数据格式。

---

## Serde 的设计优势与局限

### 优势

**统一的接口**

只需要为类型实现 Serialize 和 Deserialize，就可以支持多种数据格式。

**丰富的类型支持**

Serde 支持 struct、enum、tuple、sequence、map、Option、泛型等常见 Rust 类型。

**强大的 derive macro**

大部分序列化和反序列化代码都可以自动生成。

**性能**

Serde 的设计允许静态分发，并且在适当场景下支持零拷贝反序列化。

它并不是通过一个通用的动态对象树来处理所有数据，因此可以获得较好的性能。

**生态成熟**

Rust 中大量常用 crate 都支持 Serde。

例如：

- HTTP 客户端和服务端框架
- 数据库驱动
- 配置文件解析
- 消息队列
- Kubernetes 生态
- 各种 API SDK

### 局限

**不同格式的表达能力不完全一致**

例如，JSON 不支持原生二进制数据类型，也不支持 YAML 那样的所有数据表达形式。

因此，同一个 Rust 类型在不同格式中可能有不同的表示效果。

**Deserialize 不等于完整的数据验证**

它主要验证数据是否符合 Rust 类型要求，而不是验证所有业务约束。

**复杂的自定义反序列化有一定学习成本**

Visitor、生命周期、泛型和 trait bounds 组合在一起时，代码可能比较复杂。

**版本兼容性需要谨慎处理**

如果一个外部 API 的 JSON Schema 发生变化，Rust struct 的定义和 Deserialize 行为可能需要相应调整。

---

## 总结：应该如何理解 Serde？

回顾一下整个教程。

Serde 并不是一个 JSON 库。

它是 Rust 生态中一个通用的序列化和反序列化框架。

它的核心设计是：

```text
                  Rust Types
                      |
                      v
              Serialize / Deserialize
                      |
                      v
                Serde Data Model
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
         JSON        YAML        TOML
```

最重要的几个概念：

| 概念 | 含义 |
|---|---|
| Serde | Rust 的序列化与反序列化框架 |
| Serialize | 将 Rust 数据转换成外部数据格式 |
| Deserialize | 将外部数据格式转换成 Rust 数据 |
| Data Model | Serde 定义的通用数据类型模型 |
| Derive Macro | 自动生成 Serialize / Deserialize 实现 |
| Serializer | 将数据编码为特定格式的组件 |
| Deserializer | 从特定格式读取并构造数据的组件 |
| Visitor | 自定义反序列化过程的访问者接口 |
| DeserializeOwned | 不借用输入数据的反序列化能力 |

如果只记住一个设计思想，我建议记住：

**Serde 将 Rust 数据结构与具体数据格式分离，通过统一的 Serialize 和 Deserialize trait，让同一个 Rust 类型可以使用不同的数据格式进行转换。**

这也是它能够成为 Rust 生态基础设施的重要原因。

---

## 延伸阅读

如果希望进一步了解 Serde 的设计和实现，可以阅读以下官方资料：

- Serde 官网：https://serde.rs/
- Serde Data Model：https://serde.rs/data-model.html
- Serialize Trait：https://docs.rs/serde/latest/serde/trait.Serialize.html
- Deserialize Trait：https://docs.rs/serde/latest/serde/trait.Deserialize.html
- Serde Attributes：https://serde.rs/attributes.html
- Custom Serialization：https://serde.rs/custom-serialization.html
- Custom Deserialization：https://serde.rs/custom-de-serialization.html
- serde_json：https://docs.rs/serde_json/latest/serde_json/
