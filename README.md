# 星历 · AI 发布日历

[浏览星历](https://sequstaror.github.io/starlitcalendar/) 

「关于星历」

仰望星空，记录智能时代的每一次闪耀。
星历诞生于一个简单的想法，希望通过一张日历，轻松了解全球 AI 的每一次重要进展。

星历是独立动态整理的非官方网站，汇总 12 家厂商的公开信息。日期精度和开放范围以原始公告为准。官方信息源可能暂时不可访问，历史收录范围有限。部分中文内容由浏览器翻译。关注、收藏和自定义壁纸仅保存在当前浏览器。品牌图标说明见 [LICENSE.txt](site/icons/LICENSE.txt)。

## 本地预览
<img width="2559" height="1406" alt="QQ_2026-12-21_13-20-53" src="https://github.com/user-attachments/assets/7ad37506-311a-427b-9975-0e5e30e68441" />
<img width="2559" height="1399" alt="QQ_2026-12-21_13-20-41" src="https://github.com/user-attachments/assets/9e711118-9d86-4ba0-a84c-1a4f57f90efb" />
<img width="2559" height="1404" alt="QQ_2026-12-21_13-23-44" src="https://github.com/user-attachments/assets/ca261b1f-93a6-4add-a2f4-b620fea00ecc" />


使用 Python 3.12，在项目根目录依次运行

```sh
python collector/test_calendar.py
python collector/build.py
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

打开 http://127.0.0.1:8080/ 。使用 `python collector/build.py --sync` 可联网更新公开历史。临时 SQLite 文件不会部署。

## GitHub Pages

公开仓库使用 main 分支，在 Settings → Pages → Source 选择 GitHub Actions。首次可在 Actions → 星历更新与发布 中手动运行。此后工作流每小时第 13、43 分钟计划运行，调度可能延迟。工作流只发布 site 目录，历史记录有变化或跨日时写回 collector/history.json。所有来源均无法访问时终止部署，保留旧站。网站的刷新按钮只读取已发布的数据。
