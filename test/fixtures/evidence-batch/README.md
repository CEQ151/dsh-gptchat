# 证据批次样例（虚构）

这是 T02 的虚构样例批，也可以直接复制成新批次的模板。全部数值都是编造的，只用来演示格式、脱敏和重算；没有发起过任何模型请求，截图是静态 HTML 的模拟渲染，不是 DSH 界面。字段与口径见 [t02-evidence-format.md](../../../docs/plans/p0/t02-evidence-format.md)。

| 样本 | 演示内容 |
|---|---|
| `S01-visit-window` | 通过：两段式生成，两次状态变化和一次复位都与独立真值一致 |
| `S02-visit-window-stale` | 产品缺陷：切换排队后读数不更新，失败环节记 `state`，构成硬阻断 |
| `S03-visit-window-upstream-error` | 外部故障：上游 502，用量与时延缺失，记空值并带原因码 |

## 用作模板

1. 把整个目录复制为 `<evidence-root>/<run-id>/`，删掉 `SYN/` 下的三条样例，把 `manifest.json` 的 `synthetic` 改为 `false`，填写 `baseline` 与 `config`。真实批次里不能有 `synthetic` 样本，工具会拒绝。
2. 按 `<组>/<case-id>/<attempt>/` 放样本：`input.json`、`events.json`、`review.json`、`screens/index.json` 与截图；收到回答时加 `output.txt`，逐字节保存原始围栏。`build_sha` 写 40 位提交号，`send_wall_time` 写到毫秒并带时区。
3. 生成结果表和校验和，再自检：

```bash
node scripts/evidence-batch.mjs derive   <batch-dir> > <batch-dir>/results.csv
node scripts/evidence-batch.mjs checksums <batch-dir> > <batch-dir>/checksums.sha256
node scripts/evidence-batch.mjs check    <batch-dir>
node scripts/evidence-batch.mjs aggregate <batch-dir>
```

`results.csv` 完全由样本目录重算得到，不要手改；`check` 会逐字段比对。虚构批必须加 `--allow-synthetic`，且不得计分。

## 样例里省略了什么

- 截图只保留了关键状态（排队切到 15 分钟之后，或错误提示）。真实批次里，每个被评阅的状态都要有 360 / 666 × 明 / 暗四个环境的截图，文件名为 `宽度-主题-状态.png`。
- `output.txt` 里的围栏是显式标注的占位，故意不可执行，以免被当成现行接口示例。
- `S03` 没有收到回答，所以没有 `output.txt`。
