# T11 固定回放

准备 DSH CLI（web profile）、本机 Chrome、含 playwright-core 的 npm 目录。将目标版本 dsh 放在 PATH 首位。OUT 是仓库外的绝对路径，两个批次子目录必须不存在。

```sh
node scripts/p1-t11/replay.mjs "$OUT/t10" "$DEPS" "$CHROME" t10
node scripts/p1-t11/replay.mjs "$OUT/points" "$DEPS" "$CHROME" points
node scripts/p1-t11/verify.mjs "$OUT/t10"
node scripts/p1-t11/verify.mjs "$OUT/points"
```

脚本新建临时 HOME 和 DSH_HOME，通过 link 安装当前仓库，启动回环 Web 宿主。每个案例、宽度、主题独立创建浏览器上下文，阻断站外 HTTP 和其他插件 POST，以固定 SSE 响应 Messages。面板输入固定为 T11。截取沙箱 iframe，记录可见文字、部分 SVG、内部尺寸和主题。截图瞬间用 CSS 隐藏宿主首次使用蒙层。登录、真实鼠标命中、模型选择、计费和宿主 API 转发不在验证范围内。

面板视口由脚本设置为 360 / 666 CSS px，沙箱实测 320 / 626 px。原型按 0 → 1 → 2 → 0 通过 DOM click 选择，各步检查 aria-pressed。verify 检查截图存在、读数、主题、尺寸、溢出、复位和四点对照。文字遮挡、图形语义和点位另看截图。此目录生成 P1 固定回放原始附件，不生成 T02 正式评分或费用行。
