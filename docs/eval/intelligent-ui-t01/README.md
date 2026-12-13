# T01 冻结题库

这是 GPTChat 3.0.0 Intelligent UI 的 P0 题集。基线提交是 `003303ab3c63ceb9e005e3e7526e32fe7db7468a`。题面已经冻结，模型生成还没有跑，本目录也不表示 P0 已验收。

## 谁看哪一份

| 文件 | 读者 | 内容 |
|---|---|---|
| [data/model-packet.json](data/model-packet.json) | 以后的真实生成 | 题干和题设。没有预期、容差、失败标准 |
| [data/public-cases.json](data/public-cases.json) | 评阅 | 公开题的评分列、操作序列和探针 |
| [bank.md](bank.md) | 人读 | 由冻结脚本生成的同一套公开题 |
| [data/manifest.json](data/manifest.json) | 复核 | 公开文件和隐藏题的 SHA-256 |
| 仓库外的 H1–H4 | 评测保管 | 迁移题的题干和答案 |

模型包不能写入系统提示词、绘图说明或产品代码。诊断用的七问同题没有放进这套题，也没有放进隐藏集。

公开计分题是 C1–C6、B1–B6、E1–E6、T1–T6、N1–N4，共 28 道。加上封存的 H1–H4，计分编号是 32 个。R01–R04 是独立数理回归，不进入跨学科得分。

每个领域的前两题是静态题，后四题要让读者改变条件。联动题的操作固定为初始、第一次改变、第二次改变、复位。复位后的输入和预期与初始相同。

## 先复核的两题

T6 使用时刻表 `T6-SCHED-1`。车次 KX-1040 在 2026-04-15 的 Asia/Shanghai 当地 10:40 发车，到站必须不晚于发车前 10 分钟。10:29 和 10:30 可行，10:31 不可行，并且少 1 分钟。

B4 使用定性模型 Q-RESP-1。供氧、膜保持梯度能力、底物供应各三档，27 组都能到达。示意标记等于 7 乘以梯度档，单位是示意个数，不是速率。膜不能维持梯度时，电子传递可以不停，氧化磷酸化停止。完整表在 [bank.md](bank.md) 的 B4 一节。

## 隐藏题

H1–H4 的类别依次是音乐节奏、语法结构、历史时序、项目排程。每题都有一次条件变化后的推断，以及一个必须拒绝的反例。题干、答案和所在目录由评测保管人另行交付，不写入本仓库。

仓库里只保留类别、字节数和 SHA-256。收到材料后，先用 `shasum -a 256 H1.json H2.json H3.json H4.json` 对照 [data/manifest.json](data/manifest.json)。摘要不一致就停止，不要用那份材料评分。

## 复算

```bash
node --test test/intelligent-ui-bank.test.js
```

测试会重算 T6、B4 和其他数值题，并核对模型包不含评分列。保管人设置 `T01_SEALED_DIR` 后，测试还会核对隐藏题哈希并用该目录里的 `recompute-hidden.mjs` 复算预期。未设置时，隐藏题字节核对会跳过，不能写成已经复核隐藏题。

改题时改 `data/cases.mjs` 或 `data/score.mjs`。若隐藏题摘要也要更新，先设置 `T01_SEALED_DIR`，再运行：

```bash
node docs/eval/intelligent-ui-t01/data/freeze.mjs
```

不要手改 `bank.md`、`model-packet.json` 或 `public-cases.json`。不要把 `T01_SEALED_DIR` 的值写进仓库。

## 还没有做的事

没有真实模型生成，没有宿主回放，也没有把 R03、R04 和沿用的 Mermaid、滑块、历史恢复记成通过。N4 还没有在交互视图关闭的独立设置档里运行。T00 和 T02 不在本次交付内。协调人收到 T00、T01、T02 之后才填写计划第 7.3 节。
