# JLPT 分级词书数据

N4、N3、N2、N1 四本词书的文字改编自 [egg rolls 的 anki-jlpt-decks](https://github.com/5mdld/anki-jlpt-decks)，原作和改编版采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 许可。使用或分享时需标明作者、原作链接、许可和修改情况，限非商业用途。项目的 MIT 软件许可不适用于这四本词书。N5 沿用本项目的原文件和编号。

- 来源版本为 [2daa35b 的 notes.csv](https://github.com/5mdld/anki-jlpt-decks/blob/2daa35b4464277b07983223653277524095f8d0c/deck-source/notes.csv)。只使用文字，未复制字体、卡片模板、图片或录音。
- 按原作者的级别、频率组和排序字段排列，N3 至 N1 由高频到低频。按每课 20 条划分，末课保留余数。分级是学习参考，不能视为官方考试大纲。
- 去除注音标记，将外来语还原为片假名读音，词缀符号仅保留在词面。将词性缩写改为中文，整理简体中文释义和标签。保留同形词的不同读音或义项。
- 优先选取有上下文的日中例句，部分词条保留固定搭配或短语。排除反义词、关联词字段。[补充用例](examples.tsv)给 77 条缺少直接用例的词补写例句，也替换了部分较短的用例。数据做过格式校验与抽查，尚未逐词人工审校。

## 复现

网站构建直接使用已提交的 JSON。重新整理时，将上述版本的原始 UTF-8 文件按原字节保存为 `.local/words/notes.csv`，在仓库根目录使用 Python 3.11 执行以下命令。

```sh
python resources/wordbooks/build.py .local/words/notes.csv
npm test
npm run build
```

生成器校验来源文件的 SHA-256，并写入四本新词书和五级目录。更新词库时必须保留已发布的词条编号与原词的对应关系，新增词条使用新编号，避免复习记录错位。
