# 版本与发布

用 SemVer 标记包版本和 GitHub tag。修复用 patch，新能力用 minor，不兼容改动用 major。版本标识应在 `package.json`、文档安装地址、tag 和分发包中一致。

## 候选包与真机验收

1. 用固定上游提交和锁定依赖重建前端。运行测试、类型检查和 `npm pack --dry-run`。确认宿主入口、桌面客户端、许可证、构建资源与 Python 依赖清单在包内。
2. 用 `npm pack` 生成带版本名的 tarball。在实际 DSH Desktop 的测试配置中装入候选包。核对插件版本、启用状态和 GPTChat 面板入口。
3. 创建一条测试对话后装入下一个版本，确认 GPTChat 面板读到同一条对话。跑完[核心功能检查](testing.md)，记录 Desktop 版本、系统、通过的场景和待复核场景。
4. 发布时用最终 GitHub URL 重做安装检查。保留至少前一个版本的资产供回滚。

## GitHub Release

从完成验收的提交制作发布包。将实际版本替换到下面的 `VERSION`，并准备用户可读的 `RELEASE_NOTES.md`。

```bash
VERSION=1.6.0
npm pack
shasum -a 256 "dsh-gptchat-${VERSION}.tgz" > "dsh-gptchat-${VERSION}.tgz.sha256"
git tag -a "v${VERSION}" -m "dsh-gptchat ${VERSION}"
git push origin main "v${VERSION}"
gh release create "v${VERSION}" "dsh-gptchat-${VERSION}.tgz" "dsh-gptchat-${VERSION}.tgz.sha256" \
  --verify-tag --title "dsh-gptchat ${VERSION}" --notes-file RELEASE_NOTES.md
```

验收 GitHub 下载内容和本地 SHA-256 相同。更新与回滚均使用对应版本资产的固定地址。
