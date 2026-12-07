# 版本与发布

用 SemVer 标记包版本和 GitHub tag。修复用 patch，新能力用 minor，不兼容改动用 major。版本标识应在 `package.json`、文档安装地址、tag 和分发包中一致。

## 发布前门槛

1. 用固定上游提交和锁定依赖重建前端。运行测试、类型检查和 `npm pack --dry-run`。确认宿主入口、桌面客户端、许可证、构建资源与 Python 依赖清单在包内。
2. 用 `npm pack` 生成带版本名的 tarball。在实际 DSH Desktop 的测试配置中装入候选包。核对插件版本、启用状态和 GPTChat 面板入口。
3. 创建一条测试对话后装入下一个版本，确认 GPTChat 面板读到同一条对话。跑完[核心功能检查](testing.md)，记录 Desktop 版本、系统、通过的场景和待复核场景。
4. 更新 `CHANGELOG.md`，并准备用户可读的 `RELEASE_NOTES.md`。
5. 发布后用 npm 包名 `dsh-gptchat`（以及 GitHub Release 资产）复核安装和更新。保留至少前一个版本的资产供回滚。

## npm 发布与 GitHub Release

从完成验收的提交发布。将实际版本替换到下面的 `VERSION`（示例为 `2.0.0`）。

- **正式版**（推送到默认的 `latest` tag，用户在 DSH 中输入 `dsh-gptchat` 即可安装并接收更新）：
  ```bash
  npm publish --access public
  ```
- **候选/测试版**（如 `x.y.z-rc.1`，务必指定 `--tag next`，避免覆盖 `latest`）：
  ```bash
  npm publish --tag next --access public
  ```

同步发布 GitHub Release（保留 `.tgz` 与 SHA-256 校验文件供离线安装和归档）：

```bash
VERSION=2.0.0
npm pack
shasum -a 256 "dsh-gptchat-${VERSION}.tgz" > "dsh-gptchat-${VERSION}.tgz.sha256"
git tag -a "v${VERSION}" -m "dsh-gptchat ${VERSION}"
git push origin HEAD "v${VERSION}"
gh release create "v${VERSION}" "dsh-gptchat-${VERSION}.tgz" "dsh-gptchat-${VERSION}.tgz.sha256" \
  --verify-tag --title "dsh-gptchat ${VERSION}" --notes-file RELEASE_NOTES.md
```

发布后先查询目标版本，再检查对应的 npm 分发标签。正式版检查 `latest`，候选版检查 `next`。

```bash
npm view "dsh-gptchat@${VERSION}" version
npm view dsh-gptchat dist-tags --json
```

目标版本必须存在，且对应标签指向该版本。GitHub 下载内容的 SHA-256 必须与本地校验文件一致。
