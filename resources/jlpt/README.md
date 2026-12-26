# JLPT N1–N5 试题资料索引

两辑《日本语能力测试官方试题集》各含五个级别的实考试题选编。2012 和 2018 是出版年份，不能据此推断原考试场次。参见 [JEES 书目](https://info.jees-jlpt.jp/faq/test_papers.html) 和 [JLPT 官方目录](https://www.jlpt.jp/e/samples/sampleindex.html)。

| 级别 | 分辑 | PDF | MP3 |
| --- | --- | ---: | ---: |
| N1 | 2012、2018 | 14 | 10 |
| N2 | 2012、2018 | 14 | 10 |
| N3 | 2012、2018 | 14 | 10 |
| N4 | 2012、2018 | 14 | 8 |
| N5 | 2012、2018 | 14 | 8 |
| 合计 | 10 套 | 70 | 46 |

每套有文字词汇、语法、阅读、听力题本、空白答题卡、参考答案和听力原文。每个 MP3 对应一道听力大题。第一辑的第 2 大题录音在官网存放于 `sample2017` 目录，按[官网历史快照](https://web.archive.org/web/20241229062815/http://www.jlpt.jp/e/samples/sampleindex.html)归入第一辑。

## 查找与校验

[文件清单](manifest.json)记录了官方地址、实际下载地址、相对路径、大小、SHA-256 和页数或音频时长。第一辑取自 JLPT Sensei 的公开下载页（如 [N3](https://jlptsensei.com/downloads/jlpt-n3-practice-test/)），第二辑取自 [jp-notes 公开存档](https://github.com/takosenpai2687/jp-notes/tree/88b3e350b7d4ed41648f1db731c97dddb6f1b377/raw/jlpt)。

将学习资料按清单的 `file` 路径放在项目的 `.local/JLPT/` 下。在项目根目录运行以下命令，可分别检查 N3 和全部级别。校验过程只读本地文件。

```sh
node resources/jlpt/verify.mjs N3
node resources/jlpt/verify.mjs
```

原始 PDF、MP3 和压缩包留在本地，未发布到 GitHub Pages。公开使用前请核对[主办方说明](https://www.jpfbj.cn/jp/sys/?p=4340)和 [JLPT 使用条款](https://www.jlpt.jp/e/policy.html#policy01)。
