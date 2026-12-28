# Starlit Calendar · AI Release Calendar

[Open Starlit Calendar](https://sequstaror.github.io/starlitcalendar/) · [简体中文](README.md)

## About

*Looking up at the stars, we capture each bright moment in the age of AI.*

Starlit Calendar began with a simple idea. What if a single calendar could help you follow major AI developments around the world?

This independently maintained calendar lets you browse model launches and product updates by date, follow companies, and check upcoming events and retirement dates. Select **EN** or **中文** in the top bar to switch languages.

### What we track

The calendar checks 24 official sources from 12 companies. These include newsrooms, blogs, selected API and model changelogs, model repository creation dates, deprecation notices and event pages. Select the avatar in the top right, then **About**, to see coverage by company.

Each sync revisits the last seven Beijing calendar days, including today. Date-only posts keep their original dates. Additional sources include ChatGPT release notes, Anthropic Research, the Gemini blog and stable GitHub releases of Codex CLI, Claude Code and Qwen Code. Failed checks retain old data and extend the next lookback to the last successful day when available. Coverage depends on what each feed still exposes.

Each run also rotates through up to 24 older posts from Google, OpenAI, Anthropic, NVIDIA and Microsoft. Explicitly dated editorial notes appear separately, grouped by article and revision day. Undated edits do not create new dates.

### What we don’t track

Social posts, the standalone Google DeepMind and Qwen blogs, DeepSeek Hugging Face repositories and Gemini CLI are outside current coverage. Tool feeds exclude preview, nightly and separate SDK releases.

Updates may be delayed and historical coverage is limited. Check the original announcements for timing and availability. The collector uses offline machine translation where curated Chinese text is missing. Check the original for accuracy. Follows, bookmarks and custom wallpapers are stored in your current browser. See the [icon credits](site/icons/LICENSE.txt).

## Screenshots

<img width="2559" height="1406" alt="Starlit Calendar preview 1" src="https://github.com/user-attachments/assets/7ad37506-311a-427b-9975-0e5e30e68441" />
<img width="2559" height="1399" alt="Starlit Calendar preview 2" src="https://github.com/user-attachments/assets/9e711118-9d86-4ba0-a84c-1a4f57f90efb" />
<img width="2559" height="1404" alt="Starlit Calendar preview 3" src="https://github.com/user-attachments/assets/ca261b1f-93a6-4add-a2f4-b620fea00ecc" />

## Run locally

With Python 3.12 installed, run these commands from the repository root.

```sh
python collector/test_calendar.py
python collector/build.py
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

Open [the local preview](http://127.0.0.1:8080/). The default build uses the saved history. Run `python collector/build.py --sync` to fetch updates and refresh that history. The temporary SQLite database stays out of the deployment.

## GitHub Pages

Set **Settings → Pages → Source** to **GitHub Actions**. Run **星历更新与发布** under **Actions** to trigger a manual build on `main`. Scheduled checks run at minutes 8, 23, 38 and 53 of each hour, subject to scheduling delays.

Only the `site` directory is published. The workflow saves `collector/history.json` when the content changes or a new UTC day begins. If all sources fail, the previous deployment stays online. The site checks for published data every five minutes, or every two minutes if collection is delayed. Refresh checks the published data.

## Offline translation

The workflow installs the Argos English to Chinese model automatically. To enable it for local collection, run these commands first. If translation fails, the collector keeps the original and retries at the next sync.

```sh
python -m pip install --only-binary=:all: --target collector/.translation/lib -r collector/requirements.txt
python collector/localize.py
```

Offline translation uses the [Argos Translate](https://github.com/argosopentech/argospm-index) English–Chinese package 1.9, based on OPUS-MT by Jörg Tiedemann and Santhosh Thottingal. The original model is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
