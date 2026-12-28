# 星历 · AI 发布日历

[浏览星历](https://sequstaror.github.io/starlitcalendar/) · [English](README.en.md)

## 关于星历

仰望星空，记录智能时代的每一次闪耀。
星历诞生于一个简单的想法，希望通过一张日历，轻松了解全球 AI 的每一次重要进展。

星历是一份独立维护的中英文 AI 发布日历。可以按日期回顾模型发布与产品更新，关注感兴趣的厂商，查看官方活动和模型下线计划。点击右上角的 EN 或中文即可切换语言。

**目前监控** 12 家厂商的 24 个官方来源，包括新闻中心、博客、部分 API 与模型日志、模型仓库创建记录、弃用公告和活动页面。点击右上角头像，打开「关于星历」即可查看各厂商的监控范围。

每次同步按北京时间回查含当天在内的最近 7 天，保留只标日期的原始公告日。新增 ChatGPT 更新日志、Anthropic 研究、Gemini 博客和 Codex CLI、Claude Code、Qwen Code 的 GitHub 正式版。失败后保留历史，下次从上次成功日期与七天起点中较早的一天开始。网页与订阅源只可回查上游仍提供的内容。

每轮另按上次检查时间复查最多 24 篇旧文，覆盖 Google、OpenAI、Anthropic、NVIDIA 和 Microsoft 的部分官方文章。带明确修订日期的编辑说明按原链接和修订日单独入历。同一篇同一天的修订合并，未注明日期的正文改动不会凭空生成一条新闻。

**尚未覆盖** 社交账号、Google DeepMind 和 Qwen 独立博客、DeepSeek 的 Hugging Face 仓库、Gemini CLI 及其他未接入的渠道。工具更新不统计预览版、夜间版和独立 SDK。

同步可能延迟，历史收录范围有限。请以原始公告中的时间和开放范围为准。优先使用人工整理的中文，缺少译文时在采集端离线翻译，机译仅供参考。关注、收藏和自定义壁纸仅保存在当前浏览器。品牌图标说明见 [LICENSE.txt](site/icons/LICENSE.txt)。

## 界面预览
<img width="2559" height="1406" alt="QQ_2026-12-21_13-20-53" src="https://github.com/user-attachments/assets/7ad37506-311a-427b-9975-0e5e30e68441" />
<img width="2559" height="1399" alt="QQ_2026-12-21_13-20-41" src="https://github.com/user-attachments/assets/9e711118-9d86-4ba0-a84c-1a4f57f90efb" />
<img width="2559" height="1404" alt="QQ_2026-12-21_13-23-44" src="https://github.com/user-attachments/assets/ca261b1f-93a6-4add-a2f4-b620fea00ecc" />


## 本地运行

使用 Python 3.12，在项目根目录依次运行

```sh
python collector/test_calendar.py
python collector/build.py
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

打开 http://127.0.0.1:8080/ 。使用 `python collector/build.py --sync` 可联网更新公开历史。临时 SQLite 文件不会部署。

## GitHub Pages

公开仓库使用 main 分支，在 Settings → Pages → Source 选择 GitHub Actions。首次可在 Actions → 星历更新与发布 中手动运行。此后工作流每小时第 8、23、38、53 分钟计划运行，调度可能延迟。工作流只发布 site 目录，历史记录有变化或跨日时写回 collector/history.json。所有来源均无法访问时终止部署，保留旧站。网站每 5 分钟检查公开数据，发现采集延迟后每 2 分钟重试。刷新按钮只读取已发布的数据。

## 自动翻译

工作流自动准备 Argos 英中模型。自行采集时可先运行以下命令，离线翻译只处理公开信息。模型加载失败时保留英文，下一轮重试。

```sh
python -m pip install --only-binary=:all: --target collector/.translation/lib -r collector/requirements.txt
python collector/localize.py
```

离线补译使用 [Argos Translate](https://github.com/argosopentech/argospm-index) 打包的 OPUS-MT 英中模型 1.9。原始模型由 Jörg Tiedemann 和 Santhosh Thottingal 等人开发，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。
