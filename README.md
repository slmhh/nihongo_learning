# 日语小步

[打开网页版](https://slmhh.github.io/nihongo_learning/) · [N5 词书 JSON](https://slmhh.github.io/nihongo_learning/wordbooks/jlpt-n5-v1.json)

手机和电脑可直接打开网页版。将 N5 词书保存到设备后，在「我的词书」中选择「导入词书」，核对 43 课、860 个词条后确认导入。原来在本机预览地址保存的学习记录不会自动迁到线上。

面向日语初学者的中文网页应用，采用 React、Vite 和 IndexedDB。安装依赖和构建时建议用 Node.js 22.13 或更高版本。运行网页不需要 Python、数据库服务或 API 密钥。

## N5 在线做题

打开[在线做题](https://slmhh.github.io/nihongo_learning/#exam)，选择第一辑（2012 年版，89 题）或第二辑（2018 年版，91 题）。两辑均为官方试题集，年份为出版年。点击题面可以放大。听力按小题播放，可以暂停、拖动和重听。用答题卡跳题，刷新后可继续。

交卷前可以跳到首道漏答题。交卷后显示总分、分项答对数和正确率，默认优先列出错题。可按错题、未答或全部筛选，每页 10 题，点击任意一题回看题本、录音和正确答案。每题 1 分，错答和未答计 0 分，练习分数不能换算成正式 JLPT 成绩。每套试卷在本浏览器保留最近一次答卷，确认重做后会替换该卷记录。

题本和录音由浏览器按需从 [jp-notes 存档](https://github.com/takosenpai2687/jp-notes/tree/88b3e350b7d4ed41648f1db731c97dddb6f1b377/raw/jlpt/N5)获取，按[资料清单](resources/jlpt/manifest.json)验证后缓存到本机。加载失败时可点「导入试卷」，选择保留 `N5/年份/文件名` 结构的 N5 或全级别 ZIP。每辑需有 01 至 04 题本和 08 目录中的四段音频。压缩包只在本机读取，不会上传。

## 发布更新

推送到 `main` 后，[GitHub Actions](https://github.com/slmhh/nihongo_learning/actions/workflows/pages.yml) 会按锁文件安装依赖、运行单元测试、构建网页，再将构建结果及 [N5 词书](wordbooks/jlpt-n5-v1.json) 发布到 GitHub Pages。测试或构建失败时保留上一版站点。也可以在该工作流中选择 `main` 手动重新部署。

## 本机使用

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

在浏览器打开 [日语小步](http://127.0.0.1:4173/)。首次访问直接开始第一课。开发时用 `npm run dev` 启动热更新。发布时只需要将 `dist/` 内容放到静态网站服务器，保留 `audio/` 子目录。请通过 HTTP 或 HTTPS 打开，不要双击 HTML 文件。

### 在手机上试用

电脑和手机连接同一个可信任的局域网。在电脑上完成构建后运行 `npm run phone`，用手机浏览器打开终端输出的 **Network** 地址并收藏。该命令会监听所有本机网络接口的 4174 端口，按 Ctrl+C 停止。正式长期使用建议将构建产物托管到固定的 HTTPS 地址。

**进度保存在当前设备、浏览器和站点地址中。** 端口、主机名或协议变化都会切换到独立的存储空间。电脑与手机不会同步。清理网站数据、使用无痕模式可能导致进度丢失。建议避免在多个标签页同时练习。

## 怎么学

- **今日学习** 有七课。先学假名和词卡，再点字块拼写。首页优先恢复未完成的练习，然后推荐到期复习和下一课。顶部音量键切换静音，头像查看每日记录，齿轮打开设置。
- **五十音** 支持平假名、片假名、浊音、半浊音、拗音。点字听发音或选行练习。静音时可按罗马字选假名，之后从复习页补听。
- **我的词书** 可以选择 CSV 或 JSON 文件，先预览，再确认。可下载[最小模板](wordbooks/template-v1.csv)，或参考[完整规范](词书导入格式规范.md)。内置的[首周词书](wordbooks/starter-v1.json)编号为 `starter-week`，重复导入会合并到同一本书。
- **背单词** 列表默认每页 5 个词，可切换到 10、20 或 50 个。点击上、下一页翻页，或输入页码后按回车跳转。搜索和筛选会回到第一页。学习仍按课次取新词，每轮最多 5 个。可查看例句、记笔记。一个字块可以重复点，点退格或答案区可撤销。
- **复习** 每轮最多 6 个到期词，先交完所有答案再核对。新词次日复习，独立首答正确后间隔 3、7、7 天。答错或看提示的词次日再练。错词和自由练习不改变排期。

## 测试

```sh
npm test
npm run build
npm run test:e2e
```

单元测试覆盖导入、七课内容、日历日期、复习、补练和 N5 试卷的题号、听力范围及评分。浏览器测试启动独立预览和临时用户配置，默认使用已安装的 Chrome。使用 Edge 可以把环境变量 `TEST_BROWSER` 设为 `msedge`。测试用独立的浏览器时间模拟跨天，不修改系统时间。

完整的试卷媒体测试会读取 `.local/JLPT-N5.zip`（或 `.local/JLPT-N1-N2-N3-N4-N5.zip`）和 `.local/JLPT/N5/2012/01-文字词汇.pdf`。缺少这些本地资料时，仅跳过相应的媒体测试。

## 内容和素材

- [JLPT N1–N5 试题资料索引](resources/jlpt/README.md)收录两辑官方试题集的文件来源和校验信息。题本与听力保存在本地，未打包到网页中。
- [策划书](日语小步-产品策划书.md)与[词书校验规则](wordbooks/wordbook-v1.schema.json)在项目中保留。导入时先校验结构，再校验跨记录引用和已有编号。
- [插画原图、生成工具与完整提示词](artwork/PROMPTS.md)和浏览器使用的 [首页 WebP](public/rain.webp)、[词卡 WebP](public/illustrations.webp)分别保存。
- [内置音频](public/audio/)使用 pyopenjtalk-plus 合成并做了静音裁剪、音量归一化和 MP3 编码。HTS Voice “Mei” 由 MMDAgent Project Team 发布，© 2009–2013 Nagoya Institute of Technology，见[原许可说明](public/audio/Mei-license.txt)和 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。这些是合成音，正式发布前建议逐条人工校音。
- 自带音频覆盖假名单元、首周词条、抽测词和模板词。外部图片和音频默认关闭，可在设置中对可信词书开启。其他单词若没有可用录音，尝试浏览器日语语音，设备不支持时仍能做文字练习。
