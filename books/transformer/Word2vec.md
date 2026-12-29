---
title: "Word2Vec"
---

# Word2Vec Tutorial：从词语共现到词向量

## Prompt

> 写一个关于word2vec的tutorial：
>
> 1.  tuturial没有长度限制，以讲明白为准则
> 2.  数学公式使用LaTex，delimiter用\$符号
> 3.  如果有任何代码，请用morden javascript
> 4.  生成markdown文件
> 5.  请把我的这个prompt也加入到tutorial中开始的位置

------------------------------------------------------------------------

## 目录

1.  [为什么需要 Word2Vec](#1-为什么需要-word2vec)
2.  [从 one-hot 到分布式表示](#2-从-one-hot-到分布式表示)
3.  [分布式语义假说：上下文如何表达词义](#3-分布式语义假说上下文如何表达词义)
4.  [Word2Vec 到底是什么](#4-word2vec-到底是什么)
5.  [先理解训练任务：预测上下文或预测中心词](#5-先理解训练任务预测上下文或预测中心词)
6.  [CBOW：用上下文预测中心词](#6-cbow用上下文预测中心词)
7.  [Skip-gram：用中心词预测上下文](#7-skip-gram用中心词预测上下文)
8.  [模型结构与参数矩阵](#8-模型结构与参数矩阵)
9.  [Softmax：如何把分数变成概率](#9-softmax如何把分数变成概率)
10. [为什么需要 Negative Sampling](#10-为什么需要-negative-sampling)
11. [Negative Sampling 的目标函数](#11-negative-sampling-的目标函数)
12. [训练过程：参数究竟如何更新](#12-训练过程参数究竟如何更新)
13. [一个完整的小例子](#13-一个完整的小例子)
14. [关键超参数与训练技巧](#14-关键超参数与训练技巧)
15. [训练完成后，哪个矩阵才是词向量](#15-训练完成后哪个矩阵才是词向量)
16. [词向量为什么会出现语义关系](#16-词向量为什么会出现语义关系)
17. [Word2Vec 的局限性](#17-word2vec-的局限性)
18. [与 TF-IDF、BM25、Embedding 和 Transformer
    的关系](#18-与-tf-idfbm25embedding-和-transformer-的关系)
19. [现代
    JavaScript：构造训练样本的教学示例](#19-现代-javascript构造训练样本的教学示例)
20. [常见误解与总结](#20-常见误解与总结)

------------------------------------------------------------------------

## 1. 为什么需要 Word2Vec

假设我们有这样一个语料库：

-   The cat sits on the mat.
-   The dog sits on the rug.
-   The cat likes milk.
-   The dog likes bones.

计算机读到的是字符串。它并不会天然知道：

-   `cat` 和 `dog` 都是动物；
-   `cat` 和 `dog` 在某些语境下可以互换；
-   `milk` 和 `bones` 都可能是动物喜欢的东西；
-   `cat` 与 `dog` 的语义有相似之处。

如果想让机器学习算法处理文本，首先需要把词转换成数值表示。

最直接的方法是给词典中的每个词分配一个唯一编号，再用 one-hot
向量表示它。例如词典为：

`[cat, dog, milk, bones]`

那么：

$$
\text{cat} = [1,0,0,0]
$$

$$
\text{dog} = [0,1,0,0]
$$

这解决了"如何用数字表示词"的问题，却没有解决"如何表达词与词之间的关系"。

`cat` 和 `dog` 的 one-hot 向量之间没有任何特殊联系。它们的欧氏距离与
`cat` 和 `milk` 的距离完全相同。

我们希望得到一种表示，使得语义或使用方式相近的词，在向量空间中也比较接近。Word2Vec
正是为此而设计的一类经典方法。

## 2. 从 one-hot 到分布式表示

### 2.1 One-hot 表示

假设词典中有 $V$ 个词。每个词都可以表示为一个 $V$
维向量，其中只有对应位置为 1，其余位置为 0。

第 $i$ 个词的 one-hot 向量可以写成：

$$
\mathbf{x}_i = [0,\ldots,0,1,0,\ldots,0]
$$

它的维度等于词典大小 $V$。

这种表示有几个问题：

1.  **维度很高。** 如果词典有 100,000 个词，每个词就是 100,000 维。
2.  **极度稀疏。** 只有一个元素为 1，其余元素都是 0。
3.  **没有语义结构。** 不同词的 one-hot
    向量彼此正交，无法直接表达相似性。

### 2.2 分布式表示（Distributed Representation）

另一种思路是：不再让一个维度专门代表一个词，而是让多个维度共同表达一个词的特征。

例如，我们可以用一个 4 维向量表示词：

$$
\mathbf{v}_{cat} = [0.21,-0.35,0.72,0.18]
$$

$$
\mathbf{v}_{dog} = [0.19,-0.29,0.68,0.24]
$$

$$
\mathbf{v}_{car} = [-0.61,0.44,0.03,-0.52]
$$

这些数字本身通常没有可直接解释的名称。我们不能简单地说第一维就是"动物属性"、第二维就是"大小"。它们是模型在训练过程中学出来的潜在特征。

如果 `cat` 和 `dog`
的向量方向接近，就意味着模型从语料中学到了它们具有相似的上下文分布。

这类表示叫作**稠密向量（dense vector）**或**分布式表示**。Word2Vec
的核心产物就是这样的词向量。

## 3. 分布式语义假说：上下文如何表达词义

Word2Vec 背后的重要直觉来自分布式语义假说（distributional hypothesis）：

> 一个词的意义，可以从它经常出现的上下文中得到线索。

例如：

-   `cat` 经常与 `pet`、`milk`、`fur`、`meow` 一起出现；
-   `dog` 经常与 `pet`、`bone`、`fur`、`bark` 一起出现；
-   `car` 经常与 `road`、`engine`、`drive`、`wheel` 一起出现。

`cat` 和 `dog`
虽然不是同一个词，但它们的上下文有不少重合之处。模型如果学习"哪些词会出现在相似上下文中"，就有机会学到它们的语义相似性。

### 3.1 用上下文分布理解相似性

可以把每个词想象成一个很长的上下文统计向量。

例如，假设只观察以下上下文词：

`pet, milk, bone, road, engine`

那么可能得到：

  目标词     pet   milk   bone   road   engine
  -------- ----- ------ ------ ------ --------
  cat         10      8      0      0        0
  dog          9      0      7      0        0
  car          0      0      0     10        8

`cat` 和 `dog` 的上下文统计模式比它们与 `car` 的模式更相似。

实际语料中的上下文维度远不止几个词，而且统计数据非常稀疏。Word2Vec
试图通过一个预测任务，学习出低维、稠密的表示，而不是直接保存庞大的上下文统计表。

### 3.2 Word2Vec 并不是字典

Word2Vec
不会读取词典定义，也不会理解词语背后的真实世界概念。它学习的是语料中的统计规律。

因此：

-   如果语料中 `bank` 经常出现在金融上下文，它可能学到金融相关的关联；
-   如果语料中 `bank` 经常出现在河流上下文，它也可能学到河岸相关的关联；
-   如果两种语境都很多，传统 Word2Vec 通常会把它们压缩进同一个词向量。

这也预示了它的一个重要限制：传统 Word2Vec
为每个词类型学习一个固定向量，无法根据句子动态改变词义。

## 4. Word2Vec 到底是什么

Word2Vec 不是一个单一、固定的网络结构名称，而是 Google 在 2013
年前后提出并广泛传播的一组高效词向量学习方法。最常见的两种训练架构是：

1.  **CBOW（Continuous Bag of Words）**
2.  **Skip-gram**

它们的共同目标是：

**利用词与词在文本中共同出现的规律，训练一个模型，使每个词对应一个低维稠密向量。**

一个容易混淆的地方是：Word2Vec
不是先计算每个词的语义，再把语义编码成向量。实际过程恰好相反：

1.  初始化一组随机参数；
2.  从语料中生成大量训练样本；
3.  让模型完成预测任务；
4.  根据预测误差调整参数；
5.  训练结束后，把模型中的某组参数当作词向量。

换句话说，**词向量是训练预测任务时顺带学出来的参数**。

## 5. 先理解训练任务：预测上下文或预测中心词

考虑一句话：

`the quick brown fox jumps over the lazy dog`

假设我们关注 `fox`，并把窗口大小设为 2。

以 `fox` 为中心，左右各取两个词：

`quick brown [fox] jumps over`

这里：

-   `fox` 是中心词（center word）；
-   `quick`、`brown`、`jumps`、`over` 是上下文词（context words）；
-   窗口大小为 2，表示中心词左右最多各取两个词。

Word2Vec 把自然语言转换成大量类似的训练关系。

两种架构的区别在于预测方向：

-   CBOW：用周围的上下文预测中心词；
-   Skip-gram：用中心词预测周围的上下文。

可以先记住这个对照：

  架构        输入           预测目标
  ----------- -------------- --------------
  CBOW        多个上下文词   中心词
  Skip-gram   中心词         多个上下文词

## 6. CBOW：用上下文预测中心词

### 6.1 训练样本

句子：

`the quick brown fox jumps over the lazy dog`

窗口大小为 2，围绕 `fox` 构造的一个样本是：

$$
(\text{quick},\text{brown},\text{jumps},\text{over}) \rightarrow \text{fox}
$$

也就是说，模型看到周围的词，尝试猜出中间的词。

### 6.2 网络结构

假设词典大小为 $V$，词向量维度为 $N$。

CBOW 的简化结构如下：

1.  每个上下文词用 one-hot 向量表示；
2.  通过输入嵌入矩阵查出每个上下文词的向量；
3.  对这些向量求和或取平均；
4.  将结果映射到词典大小的输出空间；
5.  用 Softmax 得到每个词成为中心词的概率。

设上下文词的输入向量为：

$$
\mathbf{v}_{w_1},\mathbf{v}_{w_2},\ldots,\mathbf{v}_{w_C}
$$

其中 $C$ 是上下文词的数量。

CBOW 通常将它们取平均：

$$
\mathbf{h} = \frac{1}{C}\sum_{i=1}^{C}\mathbf{v}_{w_i}
$$

然后计算词典中每个候选词的分数，并预测中心词。

### 6.3 CBOW 的直觉

如果模型经常看到：

`the, quick, brown, jumps, over`

并且中间经常是
`fox`，那么训练会逐渐调整相关词向量和输出参数，让这种上下文更容易预测出
`fox`。

CBOW
把多个上下文词合并为一个表示，因此训练通常比较快。它对高频词往往表现得比较稳定，但由于上下文被聚合，局部词序信息会被弱化。

## 7. Skip-gram：用中心词预测上下文

Skip-gram 与 CBOW 的方向相反。

### 7.1 训练样本

仍然使用：

`the quick brown fox jumps over the lazy dog`

窗口大小为 2。围绕 `fox` 可以构造多个训练对：

$$
(\text{fox},\text{quick})
$$

$$
(\text{fox},\text{brown})
$$

$$
(\text{fox},\text{jumps})
$$

$$
(\text{fox},\text{over})
$$

每个训练对的含义都是：给定中心词 `fox`，预测某个上下文词。

### 7.2 网络结构

Skip-gram 的输入是中心词的 one-hot
向量。模型通过嵌入矩阵得到中心词向量，再计算词典中各个候选上下文词的概率。

对于一个中心词 $w_c$，其上下文词为 $w_o$，模型希望：

$$
P(w_o \mid w_c)
$$

尽可能大。

对于中心词周围的多个上下文词，训练目标就是让这些实际出现的词都获得较高概率。

### 7.3 Skip-gram 的直觉

假设 `fox` 经常出现在 `quick`、`brown`、`jumps`、`over` 等词附近。

训练会不断强化这样的关系：输入 `fox`
时，模型应该倾向于预测这些上下文词。

如果 `dog` 也经常出现在与 `fox` 类似的上下文中，那么训练可能让 `dog` 与
`fox` 的向量逐渐变得相似。

### 7.4 CBOW 和 Skip-gram 的取舍

  特性         CBOW                           Skip-gram
  ------------ ------------------------------ ------------------------
  预测方向     上下文 → 中心词                中心词 → 上下文
  训练样本     一个上下文集合对应一个中心词   一个中心词对应多个词对
  训练速度     通常较快                       通常较慢
  对低频词     通常相对不占优势               常能学到更有用的表示
  上下文处理   聚合上下文                     分别预测上下文

原始 Word2Vec 工作中，Skip-gram
尤其受到关注，因为它在不少任务上能为低频词学习到较好的表示。不过实际效果取决于语料、参数和任务，不应把这个结论理解为绝对规律。

## 8. 模型结构与参数矩阵

这是理解 Word2Vec 最关键的部分之一。

### 8.1 输入嵌入矩阵

假设：

-   词典大小为 $V$；
-   词向量维度为 $N$。

定义输入嵌入矩阵：

$$
W \in \mathbb{R}^{V \times N}
$$

每一行对应一个词的输入向量。

例如：

$$
W =
\begin{bmatrix}
- & \mathbf{v}_{cat} & - \\
- & \mathbf{v}_{dog} & - \\
- & \mathbf{v}_{milk} & - \\
\vdots & \vdots & \vdots
\end{bmatrix}
$$

这里的示意矩阵表示：`cat`、`dog`、`milk` 等词各自对应一行长度为 $N$
的向量。

### 8.2 One-hot 乘矩阵，本质上就是查表

假设 `dog` 是词典中的第 $i$ 个词，它的 one-hot 向量为
$\mathbf{x}_{dog}$。

那么：

$$
\mathbf{h} = \mathbf{x}_{dog} W
$$

由于 $\mathbf{x}_{dog}$ 只有一个位置为 1，矩阵乘法的结果就是选出 $W$
的第 $i$ 行。

因此，实际实现中不需要真的构造一个巨大的 one-hot
向量再做乘法。可以直接通过词的整数 ID 查表：

`embedding = W[wordId]`

这也是 Embedding 层的基本思想。

### 8.3 输出权重矩阵

完整的 Softmax 版本还需要一个输出矩阵：

$$
W' \in \mathbb{R}^{N \times V}
$$

如果输入向量为 $\mathbf{v}_{w}$，则输出层计算：

$$
\mathbf{z} = \mathbf{v}_{w} W'
$$

其中 $\mathbf{z}$ 是长度为 $V$
的分数向量（logits），每个位置对应一个候选词。

再通过 Softmax，把分数转化为概率。

注意：输入矩阵 $W$ 和输出矩阵 $W'$
是两套不同的参数。它们在训练中都会更新。

## 9. Softmax：如何把分数变成概率

模型输出的是一组实数分数：

$$
\mathbf{z} = [z_1,z_2,\ldots,z_V]
$$

这些分数本身不是概率。Softmax 将它们转换为总和为 1 的概率分布：

$$
P(w_i \mid w_c) =
\frac{\exp(z_i)}
{\sum_{j=1}^{V}\exp(z_j)}
$$

其中：

-   $z_i$ 是候选词 $w_i$ 的 logit；
-   $\exp(z_i)$ 保证分子为正；
-   分母对所有候选词求和，使概率总和为 1。

如果真实上下文词是 `brown`，训练就会希望：

$$
P(\text{brown}\mid\text{fox})
$$

尽可能高。

### 9.1 交叉熵损失

假设真实目标词为 $w_o$，模型预测它的概率为 $P(w_o\mid w_c)$。

单个训练样本的负对数似然损失为：

$$
L = -\log P(w_o \mid w_c)
$$

如果预测概率很高，损失就小；如果预测概率很低，损失就大。

例如：

-   预测概率为 0.9：损失约为 0.105；
-   预测概率为 0.1：损失约为 2.303；
-   预测概率为 0.01：损失约为 4.605。

模型通过降低损失，逐步学会从中心词预测上下文词。

### 9.2 为什么完整 Softmax 很贵

每次预测都要计算词典中全部 $V$ 个候选词的分数和归一化概率。

如果：

-   词典大小 $V = 500,000$；
-   向量维度 $N = 300$；

那么每个预测都涉及规模约为 $V \times N$ 的计算。

Skip-gram 又会为一个中心词产生多个上下文预测任务，因此计算成本很高。

这促使 Word2Vec 使用更高效的训练目标，例如 Hierarchical Softmax 和
Negative Sampling。

## 10. 为什么需要 Negative Sampling

### 10.1 从"预测整个词典"转向"区分真实与噪声"

完整 Softmax 的思路是：

> 给定中心词，在整个词典里找出正确的上下文词。

Negative Sampling 改变了训练问题：

> 给定中心词和一个候选词，判断它们是否构成真实的中心词---上下文词关系。

每个正样本来自真实文本。例如：

$$
(\text{fox},\text{quick})
$$

模型应该判断它是一个真实词对。

然后随机抽取一些负样本，例如：

$$
(\text{fox},\text{airplane})
$$

如果 `airplane` 并没有出现在 `fox`
的对应上下文中，这个词对就被当作噪声样本。模型需要降低它被判定为真实词对的概率。

需要注意：负样本并不意味着这两个词在语言学上绝对没有关系，只是说它不是当前训练语料中这个中心词对应的真实上下文样本。

### 10.2 Sigmoid 函数

Negative Sampling 使用 Sigmoid 将一个分数转化为 0 到 1 之间的值：

$$
\sigma(x) = \frac{1}{1+\exp(-x)}
$$

对于中心词向量 $\mathbf{v}_c$ 和候选上下文词向量
$\mathbf{u}_o$，先计算点积：

$$
s = \mathbf{v}_c^\top \mathbf{u}_o
$$

再计算：

$$
P(D=1\mid w_c,w_o) = \sigma(\mathbf{v}_c^\top\mathbf{u}_o)
$$

这里 $D=1$ 表示模型认为这个词对是真实样本。

点积越大，Sigmoid 输出越接近 1；点积越小，输出越接近 0。

## 11. Negative Sampling 的目标函数

假设：

-   一个正样本是 $(w_c,w_o)$；
-   负采样数量为 $K$；
-   负样本为 $w_1^-,\ldots,w_K^-$；
-   $\mathbf{v}_{w_c}$ 是中心词的输入向量；
-   $\mathbf{u}_{w_o}$ 是正样本上下文词的输出向量；
-   $\mathbf{u}_{w_i^-}$ 是负样本的输出向量。

单个正样本的目标函数可以写为：

$$
\log \sigma(\mathbf{u}_{w_o}^{\top}\mathbf{v}_{w_c})
+
\sum_{i=1}^{K}
\log \sigma(-\mathbf{u}_{w_i^-}^{\top}\mathbf{v}_{w_c})
$$

训练时通常最小化它的相反数，也就是损失：

$$
L =
-\log \sigma(\mathbf{u}_{w_o}^{\top}\mathbf{v}_{w_c})
-
\sum_{i=1}^{K}
\log \sigma(-\mathbf{u}_{w_i^-}^{\top}\mathbf{v}_{w_c})
$$

这两个部分分别在做什么？

### 11.1 正样本部分

$$
-\log \sigma(\mathbf{u}_{w_o}^{\top}\mathbf{v}_{w_c})
$$

模型希望正样本的点积变大：

$$
\mathbf{u}_{w_o}^{\top}\mathbf{v}_{w_c} \uparrow
$$

点积越大，Sigmoid 越接近 1，正样本损失越小。

### 11.2 负样本部分

$$
-\log \sigma(-\mathbf{u}_{w_i^-}^{\top}\mathbf{v}_{w_c})
$$

模型希望负样本的点积变小：

$$
\mathbf{u}_{w_i^-}^{\top}\mathbf{v}_{w_c} \downarrow
$$

这样负样本的 Sigmoid 判别值就会更接近 0，负样本损失也会变小。

### 11.3 为什么这比完整 Softmax 高效

完整 Softmax 要对全部 $V$ 个词计算分数。

Negative Sampling 每个正样本只处理：

-   1 个正样本；
-   $K$ 个负样本。

因此每次更新主要涉及 $K+1$ 个候选词，而不是整个词典。

例如词典有 500,000 个词，负采样数量 $K=5$，一次训练只需处理 6
个候选词，而不是 500,000 个候选词。

这显著降低了训练成本。

### 11.4 负样本如何抽取

经典 Word2Vec
实现中，负样本通常不是完全均匀随机抽取，而是根据词频构造噪声分布：

$$
P_n(w) = \frac{f(w)^{3/4}}{\sum_{w'}f(w')^{3/4}}
$$

其中 $f(w)$ 表示词频。

为什么使用 $3/4$ 次幂？

-   如果完全按照词频采样，高频词会占据过多负样本；
-   如果完全均匀采样，极低频词又可能被抽得过多；
-   使用 $3/4$ 次幂是一种折中，使分布比原始词频更平缓。

这是一种经验上效果良好的设计，并不是唯一可能的负采样分布。

## 12. 训练过程：参数究竟如何更新

到这里，我们已经知道 Word2Vec 有两组核心向量：

-   输入向量 $\mathbf{v}_{w_c}$；
-   输出向量 $\mathbf{u}_{w_o}$。

它们通过点积决定词对的分数：

$$
s = \mathbf{u}_{w_o}^{\top}\mathbf{v}_{w_c}
$$

训练的任务就是调整这些向量，使真实词对的点积倾向于变大，负样本词对的点积倾向于变小。

### 12.1 从一个正样本开始

假设正样本是：

`(fox, quick)`

并且模型当前的向量为：

$$
\mathbf{v}_{fox} = [0.2,0.1]
$$

$$
\mathbf{u}_{quick} = [0.3,-0.2]
$$

点积为：

$$
s = 0.2 \times 0.3 + 0.1 \times (-0.2) = 0.04
$$

Sigmoid 输出：

$$
\sigma(0.04) \approx 0.510
$$

模型只有约 0.51 的信心认为这是一个真实词对。对于正样本，我们希望它更高。

### 12.2 梯度更新的直觉

对正样本，损失为：

$$
L^+ = -\log \sigma(\mathbf{u}^{\top}\mathbf{v})
$$

它对两个向量的梯度分别是：

$$
\frac{\partial L^+}{\partial \mathbf{v}}
=
(\sigma(\mathbf{u}^{\top}\mathbf{v})-1)\mathbf{u}
$$

$$
\frac{\partial L^+}{\partial \mathbf{u}}
=
(\sigma(\mathbf{u}^{\top}\mathbf{v})-1)\mathbf{v}
$$

使用学习率 $\eta$ 做梯度下降：

$$
\mathbf{v} \leftarrow \mathbf{v} -
\eta\frac{\partial L^+}{\partial \mathbf{v}}
$$

$$
\mathbf{u} \leftarrow \mathbf{u} -
\eta\frac{\partial L^+}{\partial \mathbf{u}}
$$

由于 $\sigma(s)-1$ 是负数，更新会让两个向量朝着增加点积的方向移动。

对于负样本，更新方向相反，模型会降低对应词向量的点积。

### 12.3 训练不是直接"把相似词拉近"这么简单

这点很重要。

Word2Vec 的训练目标并没有直接写成：

> 让同义词的向量距离变小。

它实际优化的是词对预测任务。相似词向量是大量上下文预测约束共同作用后形成的结果。

一个词会同时与很多上下文词发生关系。训练会在这些关系之间寻找一个能够降低整体损失的向量空间结构。

## 13. 一个完整的小例子

假设语料库只有下面几句话：

1.  `the cat likes milk`
2.  `the dog likes bones`
3.  `the cat sleeps`
4.  `the dog sleeps`

我们先做最简单的 Skip-gram，窗口大小设为 1。

### 13.1 生成训练对

对句子 `the cat likes milk`：

-   `(the, cat)`
-   `(cat, the)`
-   `(cat, likes)`
-   `(likes, cat)`
-   `(likes, milk)`
-   `(milk, likes)`

对句子 `the dog likes bones`：

-   `(the, dog)`
-   `(dog, the)`
-   `(dog, likes)`
-   `(likes, dog)`
-   `(likes, bones)`
-   `(bones, likes)`

其余句子也会产生类似的训练对。

### 13.2 模型从这些样本中学到了什么

`cat` 和 `dog` 都会与 `the`、`likes`、`sleeps` 等词共同出现。

训练过程中，它们的输入向量会受到相似的预测约束。模型可能逐渐形成相似的向量表示。

而 `milk` 和 `bones` 都出现在 `likes`
附近，也可能获得某些相似的上下文特征。

但不要期待这个极小语料一定能得到稳定、符合常识的语义空间。Word2Vec
需要足够大、足够有代表性的语料，才能学习到可靠的统计规律。

### 13.3 训练样本并不等于句子

训练时，Word2Vec
通常不会把整句话作为一个整体输入神经网络。它会把文本切分成词，再根据滑动窗口产生很多局部训练样本。

这使模型能够从大量句子中积累局部共现关系。

## 14. 关键超参数与训练技巧

Word2Vec 的表现很大程度上取决于训练数据和超参数。

### 14.1 向量维度（Embedding Dimension）

常见维度包括 100、200、300 等。

维度越大：

-   模型容量通常越大；
-   能表达的潜在关系可能更多；
-   参数量和训练成本也更高；
-   在语料不足时更容易学到不稳定的表示。

维度不是越大越好，需要结合语料规模和下游任务选择。

### 14.2 Context Window

窗口决定一个中心词周围哪些词会被视为上下文。

窗口较小：

-   更关注局部搭配和句法关系；
-   例如 `New York`、`strong coffee` 这样的近距离关系。

窗口较大：

-   更容易捕捉较宽泛的主题或语义关联；
-   但也可能引入较多不相关词。

窗口大小通常是左右各自允许的最大距离，而不是总词数。

### 14.3 Dynamic Window

一些经典实现会在最大窗口范围内随机选择实际窗口大小。

例如最大窗口为 5，某次训练可能实际使用
3。这样近距离词对出现的机会通常更高，远距离词对出现的机会较低。

它可以减少固定窗口边缘位置带来的机械性偏差。

### 14.4 Negative Samples 数量

负采样数量 $K$ 越大，每个正样本需要区分的噪声词越多：

-   较小的 $K$ 训练成本低；
-   较大的 $K$ 可能提供更充分的负样本约束；
-   过大则增加计算量，收益可能逐渐降低。

常见设置会根据数据规模在几个到十几个之间调整。

### 14.5 高频词下采样（Subsampling）

像 `the`、`a`、`of`、`and` 这样的高频词在文本中出现得非常多。

它们对某些语义关系的贡献有限，却可能产生大量训练样本。

Word2Vec
可以随机丢弃一部分高频词。经典实现常用与词频相关的丢弃概率，例如：

$$
P_{\text{discard}}(w)
=
1-\sqrt{\frac{t}{f(w)}}
$$

其中：

-   $f(w)$ 是词 $w$ 的相对频率；
-   $t$ 是一个设定的频率阈值。

具体实现会对概率做边界处理。这个公式表达的核心思想是：词越常见，越有可能被丢弃。

下采样可以减少无信息量的高频词对训练的影响，也能加快训练。

### 14.6 最低词频阈值（Minimum Count）

只出现一两次的词很难学到稳定向量。训练前通常会过滤低于最低词频阈值的词。

这会缩小词典，降低内存和计算成本，但也意味着被过滤的词无法获得训练后的词向量。

### 14.7 Epoch 与 Learning Rate

一个 epoch 表示模型完整遍历一次训练语料。

学习率控制每次参数更新的幅度：

$$
\theta \leftarrow \theta - \eta\nabla_\theta L
$$

学习率太大，训练可能不稳定；太小，收敛可能很慢。

经典 Word2Vec
训练通常会逐渐降低学习率，让模型先快速学习，再逐步细化参数。

## 15. 训练完成后，哪个矩阵才是词向量

这是一个非常常见的问题。

完整模型有两套矩阵：

$$
W \in \mathbb{R}^{V\times N}
$$

$$
W' \in \mathbb{R}^{N\times V}
$$

其中：

-   $W$ 是输入嵌入矩阵；
-   $W'$ 是输出权重矩阵。

训练结束后，最常见的做法是取 $W$ 的每一行，作为对应词的词向量。

也可以考虑：

-   只使用输入向量；
-   只使用输出向量；
-   将输入、输出向量组合起来，例如求和或拼接。

具体选择取决于训练方法和下游任务。经典应用中，通常直接使用输入嵌入矩阵。

### 15.1 为什么训练时有两套向量？

因为训练任务本身包含两个角色：

-   中心词作为输入；
-   上下文词作为预测目标。

模型分别为这两个角色学习向量。

两套向量都参与优化，但它们不必完全相同。它们分别服务于输入和输出计算。

### 15.2 词向量是随机初始化后逐渐学出来的

训练开始时，矩阵中的值通常是小的随机数。

例如：

$$
\mathbf{v}_{play}^{(0)}
=
[0.02,-0.01,0.04,\ldots]
$$

这里上标 $(0)$ 表示初始状态。

随着训练样本不断进入模型，梯度更新会改变向量：

$$
\mathbf{v}_{play}^{(0)}
\rightarrow
\mathbf{v}_{play}^{(1)}
\rightarrow
\mathbf{v}_{play}^{(2)}
\rightarrow
\cdots
$$

最终得到训练后的向量：

$$
\mathbf{v}_{play}^{*}
$$

所以，词向量不是由 Tokenizer
根据词本身计算出来的固定编码，而是模型从语料中通过训练学习到的参数。

## 16. 词向量为什么会出现语义关系

### 16.1 用余弦相似度比较向量

词向量通常使用余弦相似度衡量方向上的接近程度：

$$
\operatorname{cosine}(\mathbf{a},\mathbf{b})
=
\frac{\mathbf{a}^{\top}\mathbf{b}}
{\|\mathbf{a}\|\|\mathbf{b}\|}
$$

其取值范围为 $[-1,1]$：

-   接近 1：方向相近；
-   接近 0：近似正交；
-   接近 -1：方向相反。

例如，如果 `cat` 和 `dog`
的余弦相似度较高，说明它们在学到的向量空间中方向接近。

但高相似度不一定表示严格同义。它也可能代表主题相关、语法角色相似或上下文分布相近。

### 16.2 经典词向量算术

Word2Vec 曾因一些有趣的向量关系而受到关注，例如：

$$
\mathbf{v}_{king}
-
\mathbf{v}_{man}
+
\mathbf{v}_{woman}
\approx
\mathbf{v}_{queen}
$$

它展示了某些语义关系可能对应向量空间中的方向差异。

这不是一个对所有词都成立的数学定律。它依赖训练语料、模型、词频、向量质量和评价方式。

### 16.3 为什么向量会学到这些结构

可以用一个直觉理解：

如果许多词在语料中具有相似的上下文分布，训练任务就会对它们施加相似的预测约束。

如果一组词之间存在较稳定的关系，并且这种关系在上下文分布中反复体现，向量空间就可能形成可被线性运算捕捉的结构。

不过，Word2Vec
并没有显式地把"性别""国家""首都"等概念写入训练目标。它们是统计学习过程中可能涌现出来的规律。

## 17. Word2Vec 的局限性

Word2Vec 很重要，但它不是现代语言表示的终点。

### 17.1 一个词只有一个固定向量

例如 `bank`：

-   `I deposited money at the bank.`
-   `We sat on the river bank.`

传统 Word2Vec 为两处 `bank` 提供同一个向量。

它无法根据上下文判断当前究竟是"银行"还是"河岸"。

现代上下文语言模型（例如 BERT 一类模型）则会根据句子上下文生成不同的
token 表示。

### 17.2 无法自然表示未登录词

如果一个词在训练词典中不存在，传统 Word2Vec 通常无法直接给它查出词向量。

FastText 通过字符 n-gram
等方式改善了这个问题：一个词的表示可以由其子词片段组合而成。

### 17.3 词序信息有限

CBOW 会把上下文词聚合起来，Skip-gram
也主要学习中心词与附近词的共现关系。

它们并不像现代 Transformer
那样，显式地通过位置编码和注意力机制建模复杂的序列结构。

### 17.4 依赖训练语料

如果语料包含偏见、错误或特定领域的倾向，词向量也可能学到这些统计关联。

词向量不是客观真理，而是训练数据和目标函数共同塑造的结果。

### 17.5 词向量不等于完整语言理解

Word2Vec
能学习有用的词语关联，但它本身并不具备完整的句法分析、逻辑推理、指令理解或对话能力。

## 18. 与 TF-IDF、BM25、Embedding 和 Transformer 的关系

这些技术都与文本表示或检索有关，但解决的问题并不完全相同。

### 18.1 Word2Vec 与 TF-IDF

TF-IDF 通常为文档中的词构造稀疏向量。它关注一个词在文档中的重要程度：

$$
\operatorname{TFIDF}(t,d)
=
\operatorname{TF}(t,d)\times\operatorname{IDF}(t)
$$

Word2Vec 则为词学习稠密向量，重点是词在上下文中的分布关系。

  对比         TF-IDF                             Word2Vec
  ------------ ---------------------------------- --------------------------
  表示对象     通常是文档中的词项权重或文档向量   词向量
  向量类型     稀疏                               稠密
  主要依据     词频与逆文档频率                   词的上下文预测任务
  语义相似性   不直接表达                         可间接体现
  典型用途     关键词、文本检索、基线分类         词表示、相似词、下游特征

### 18.2 Word2Vec 与 BM25

BM25
是经典的信息检索排序函数。它根据查询词在文档中的出现情况、词项稀有程度和文档长度等因素，对文档进行相关性排序。

BM25
通常不需要先训练一个稠密词向量空间。它主要解决关键词检索与排序问题。

Word2Vec
学习的是词的稠密表示。它可以用于语义相似度或作为其他模型的输入，但并不直接等同于
BM25。

### 18.3 Word2Vec 与现代 Embedding 模型

今天所说的
Embedding，通常泛指把文本、图片、音频或其他对象映射到稠密向量空间的模型或过程。

Word2Vec 可以看作词 Embedding 的经典早期方法。

现代文本 Embedding 模型可能基于 Transformer，并能把：

-   一个词；
-   一个句子；
-   一个段落；
-   一篇文档；

编码为向量。

因此，Word2Vec 是 Embedding
技术发展史中的重要一环，但"Embedding"并不等于 Word2Vec。

### 18.4 Word2Vec 与 Transformer

Word2Vec 的词向量通常是静态的：一个词对应一个固定向量。

Transformer 中的 token embedding
通常只是模型表示的起点。经过多层自注意力和前馈网络后，每个 token
会得到融合上下文信息的表示。

可以粗略对比：

  ----------------------------------------------------------------------------------------
  特性                     Word2Vec                 Transformer 表示
  ------------------------ ------------------------ --------------------------------------
  表示对象                 词类型                   输入序列中的 token

  是否依赖上下文动态变化   否                       是，经过上下文层后会变化

  训练目标                 预测中心词或上下文词等   依模型而定，例如掩码预测或自回归预测

  典型用途                 词相似度、传统 NLP 特征  语言理解、生成、检索、问答等
  ----------------------------------------------------------------------------------------

要特别注意：Transformer 也有输入 Embedding 矩阵，但它不是
Word2Vec。二者都可能使用查表式嵌入参数，训练目标和整体网络结构却有明显区别。

## 19. 现代 JavaScript：构造训练样本的教学示例

下面用现代 JavaScript 展示 Skip-gram
的一个核心步骤：根据句子和窗口大小生成中心词---上下文词训练对。

这段代码只负责生成训练样本，不是完整的 Word2Vec
训练器。真正的训练器还需要词典构建、向量初始化、负采样、损失计算和梯度更新等步骤。

### 19.1 生成 Skip-gram 训练对

``` javascript
function generateSkipGramPairs(tokens, windowSize) {
  const pairs = []

  for (let centerIndex = 0; centerIndex < tokens.length; centerIndex++) {
    const centerWord = tokens[centerIndex]

    const start = Math.max(0, centerIndex - windowSize)
    const end = Math.min(tokens.length - 1, centerIndex + windowSize)

    for (let contextIndex = start; contextIndex <= end; contextIndex++) {
      if (contextIndex === centerIndex) {
        continue
      }

      pairs.push({
        center: centerWord,
        context: tokens[contextIndex]
      })
    }
  }

  return pairs
}

const sentence = 'the quick brown fox jumps over the lazy dog'
const tokens = sentence.split(' ')

const pairs = generateSkipGramPairs(tokens, 2)

console.log(pairs)
```

对于 `fox`，生成的相关训练对包括：

``` javascript
[
  { center: 'fox', context: 'quick' },
  { center: 'fox', context: 'brown' },
  { center: 'fox', context: 'jumps' },
  { center: 'fox', context: 'over' }
]
```

### 19.2 生成 CBOW 样本

CBOW 的一个样本由多个上下文词和一个中心词组成：

``` javascript
function generateCbowSamples(tokens, windowSize) {
  const samples = []

  for (let centerIndex = 0; centerIndex < tokens.length; centerIndex++) {
    const context = []

    const start = Math.max(0, centerIndex - windowSize)
    const end = Math.min(tokens.length - 1, centerIndex + windowSize)

    for (let contextIndex = start; contextIndex <= end; contextIndex++) {
      if (contextIndex === centerIndex) {
        continue
      }

      context.push(tokens[contextIndex])
    }

    if (context.length > 0) {
      samples.push({
        context,
        target: tokens[centerIndex]
      })
    }
  }

  return samples
}

const cbowSamples = generateCbowSamples(tokens, 2)

console.log(cbowSamples)
```

例如，其中一个样本可能是：

``` javascript
{
  context: ['quick', 'brown', 'jumps', 'over'],
  target: 'fox'
}
```

### 19.3 建立词典

训练模型之前，需要把词转换成整数 ID：

``` javascript
function buildVocabulary(tokens) {
  const wordToId = new Map()
  const idToWord = []

  for (const word of tokens) {
    if (wordToId.has(word)) {
      continue
    }

    const id = idToWord.length
    wordToId.set(word, id)
    idToWord.push(word)
  }

  return { wordToId, idToWord }
}

const vocabulary = buildVocabulary(tokens)

console.log(vocabulary.wordToId.get('fox'))
console.log(vocabulary.idToWord)
```

真实项目中通常还会：

-   统计每个词的频率；
-   过滤低频词；
-   对高频词进行下采样；
-   处理标点、大小写和特殊符号；
-   根据词频建立负采样分布。

### 19.4 初始化 Embedding 矩阵

下面展示如何初始化一个简单的稠密嵌入矩阵。为了方便理解，这里使用普通
JavaScript 数组，而不是高性能张量库。

``` javascript
function createEmbeddingMatrix(vocabSize, dimensions) {
  const scale = 0.5 / dimensions

  return Array.from(
    { length: vocabSize },
    () => Array.from(
      { length: dimensions },
      () => (Math.random() * 2 - 1) * scale
    )
  )
}

const vocabSize = vocabulary.idToWord.length
const dimensions = 4

const embeddings = createEmbeddingMatrix(vocabSize, dimensions)

console.log(embeddings)
```

矩阵形状是：

$$
W \in \mathbb{R}^{V\times N}
$$

每一行对应一个词，每一列是一个潜在维度。

这里的随机初始化仅用于说明思路。严肃实现还需要考虑随机种子、数值稳定性、初始化方案和训练效率。

### 19.5 查找某个词的向量

``` javascript
function getWordVector(word, wordToId, embeddings) {
  const wordId = wordToId.get(word)

  if (wordId === undefined) {
    throw new Error(`Unknown word: ${word}`)
  }

  return embeddings[wordId]
}

const foxVector = getWordVector(
  'fox',
  vocabulary.wordToId,
  embeddings
)

console.log(foxVector)
```

这正是 Embedding 查表的基本形式：词先转换成整数 ID，再通过 ID
找到矩阵中的对应行。

### 19.6 计算余弦相似度

``` javascript
function dot(a, b) {
  if (a.length !== b.length) {
    throw new Error('Vector dimensions must match')
  }

  return a.reduce((sum, value, index) => {
    return sum + value * b[index]
  }, 0)
}

function norm(vector) {
  return Math.sqrt(dot(vector, vector))
}

function cosineSimilarity(a, b) {
  const denominator = norm(a) * norm(b)

  if (denominator === 0) {
    return 0
  }

  return dot(a, b) / denominator
}
```

训练好的 Word2Vec
模型可以用类似的函数比较词向量。不过上面随机初始化的向量还没有经过训练，计算出来的相似度没有语义意义。

### 19.7 从教学代码到完整训练器，还缺少什么

一个可用的 Skip-gram with Negative Sampling（SGNS）训练器至少需要：

1.  构建词典并统计词频；
2.  将文本转换为 token ID；
3.  生成中心词---上下文词正样本；
4.  根据噪声分布抽取负样本；
5.  维护输入矩阵和输出矩阵；
6.  计算正样本和负样本的损失；
7.  计算梯度并更新相关向量；
8.  多轮遍历语料，并逐渐调整学习率；
9.  导出词向量和词典。

生产级实现还需要优化内存访问、批处理、并行训练、随机数生成和数值稳定性。上面的代码刻意只展示数据准备和向量查表，避免把一个教学示例误认为完整、高效的
Word2Vec 实现。

## 20. 常见误解与总结

### 20.1 Word2Vec 是不是把每个词直接变成一个随机向量？

不是。

训练开始时向量通常是随机初始化的，但之后会通过大量训练样本和梯度更新逐步调整。最终向量反映了模型从语料中学到的统计关系。

### 20.2 一个 token 就一定对应一个词向量吗？

在传统 Word2Vec
中，词典里的一个词条通常对应一个向量。但自然语言中的"词"如何切分，取决于预处理和分词方案。

Word2Vec 本身不等同于现代 Transformer 使用的子词 Tokenizer。

### 20.3 Word2Vec 是否直接计算两个词的语义相似度？

不是。

它训练的是上下文预测任务。训练完成后，我们可以使用余弦相似度等方法比较学到的词向量。

### 20.4 CBOW 和 Skip-gram 到底有什么区别？

记住这两句话就够了：

-   CBOW：根据上下文猜中心词；
-   Skip-gram：根据中心词猜上下文。

### 20.5 Negative Sampling 是不是在找真正的反义词？

不是。

负样本是从噪声分布中抽取的候选词，用来帮助模型区分真实训练词对与随机噪声词对。它们不一定是反义词，也不一定在语义上毫无关系。

### 20.6 Word2Vec 的核心思想

整个方法可以浓缩为以下过程：

1.  **文本切分：** 将语料转换成词序列。
2.  **构造上下文：** 使用滑动窗口确定词之间的局部关系。
3.  **建立预测任务：** CBOW 预测中心词，Skip-gram 预测上下文词。
4.  **参数化表示：** 为每个词维护可训练的稠密向量。
5.  **优化目标：** 通过 Softmax 或 Negative Sampling
    等方法降低预测损失。
6.  **导出向量：** 取训练后的嵌入矩阵，作为词向量使用。

最值得记住的一句话是：

**Word2Vec
并不是先理解词语再生成向量，而是通过学习词语在上下文中的预测关系，让向量空间逐渐呈现出语言中的统计与语义结构。**

------------------------------------------------------------------------

## 延伸阅读

-   Mikolov et al. (2013), *Efficient Estimation of Word Representations
    in Vector Space*.
-   Mikolov et al. (2013), *Distributed Representations of Words and
    Phrases and their Compositionality*.
-   Goldberg and Levy (2014), *word2vec Explained: deriving Mikolov et
    al.'s negative-sampling word-embedding method*.
-   Rong (2014), *word2vec Parameter Learning Explained*.

这些论文和讲解材料有助于进一步理解 Word2Vec
的训练目标、负采样和参数更新细节。
