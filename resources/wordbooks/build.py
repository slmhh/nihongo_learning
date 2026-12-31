"""Rebuild the distributed N4–N1 JSON books from the pinned egg rolls text export."""
import csv
import hashlib
import json
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / 'wordbooks'
SHA256 = '7237ce4079a9d5d2f380c1f58fd60ccdd6892387ea5220fc9e113ff14f999b5a'
SOURCE = ('改编自 egg rolls · https://github.com/5mdld/anki-jlpt-decks'
          ' · CC BY-NC 4.0 · https://creativecommons.org/licenses/by-nc/4.0/')
TITLES = {4: '初级', 3: '中级', 2: '中高级', 1: '高级'}
POS = {
    '名': '名词', 'イ形': 'い形容词', 'ナ形': 'な形容词', 'トタル形': 'タリ形容词',
    '副': '副词', '成句': '惯用语', '連語': '固定搭配', '接尾': '接尾词',
    '接頭': '接头词', '接': '接续词', '造': '构词成分', '連体': '连体词',
    '感': '感叹词', '代': '代词', '補動': '补助动词', '補動1': '五段补助动词',
    '副助': '副助词', '接助': '接续助词', '補形': '补助形容词', '終助': '终助词',
}
for group, stem in enumerate(['五段', '一段', 'サ变'], start=1):
    for kind in ['自', '他', '自他']:
        POS[f'{kind}動{group}'] = f'{stem}{kind}动词'
TAGS = {'カタカナ語': '外来语', 'オノマトペ': '拟声拟态词', '慣用句': '惯用语', '敬語': '敬语'}
KANA = re.compile('[ぁ-ゖァ-ヺ][ぁ-ゖァ-ヺー]*')
PREDICATE = re.compile(r'(ます|ません|です|でした|ない|だ|る|た|れる|く|す|う|む|つ|い|よう|[？！!?])$')


def clean(value):
    return unicodedata.normalize('NFC', value.strip()).replace('CO<sub>2</sub>', 'CO₂')


def example(row, word, edits):
    if word in edits:
        return edits[word]
    # Each block may be an example, a related word (関) or an antonym (対).
    pairs = [(row[i], row[i + 2]) for i in [12, 18, 24, 30]
             if not row[i - 1] and row[i] and row[i + 2]]
    if not pairs:
        raise ValueError(f'缺例句 {word}')
    def score(pair):
        ja, zh = pair
        return (ja != zh, bool(PREDICATE.search(ja)), word.strip('〜') in ja, min(len(ja), 14))
    ja, zh = max(pairs, key=score)
    if PREDICATE.search(ja) and len(ja) >= 5:
        if ja.endswith(('ですか', 'ますか', 'ませんか', 'でしたか')):
            ja += '？'
        elif not ja.endswith(('？', '！', '!', '?')):
            ja += '。'
        if not zh.endswith(('。', '？', '！', '!', '?', '…')):
            zh += '？' if ja[-1] in '?？' else '。'
    return ja, zh


def spelling(row):
    return re.sub(r'\[[^]]*\]|[\s　]|\(副\)', '', row[3])


def convert(row, level, number, edits):
    word = spelling(row)
    reading = row[6].strip('〜')
    # For loanwords the source often stores the etymology in the reading field.
    if not KANA.fullmatch(reading) or re.fullmatch('[ァ-ヺー]+', word):
        reading = word
    if not KANA.fullmatch(reading):
        raise ValueError((word, reading))
    tokens = re.sub('[⓪①②③④]', '', row[5]).split('・')
    pos = [POS[t] for t in tokens]
    if word == 'やってくる':
        pos = ['カ变自动词']
    tags = [f'N{level}']
    if level < 4:
        tags.append(row[1].split('-')[-1])
    tags += [name for key, name in TAGS.items() if '::' + key in row[-1]]
    tags.append(pos[0])
    ja, zh = example(row, word, edits)
    return dict(id=f'n{level}-{number:04}', word=word, reading=reading, meaning=row[7],
                lesson=(number - 1) // 20 + 1, pos='・'.join(pos),
                example_ja=ja, example_zh=zh, tags=list(dict.fromkeys(tags)), source=SOURCE)


def main(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA256:
        raise ValueError('请使用 README 所列的固定版本，避免改变已有词条编号。')
    with path.open(encoding='utf-8-sig', newline='') as handle:
        rows = [[clean(field) for field in row] for row in csv.reader(
            (line for line in handle if not line.startswith('#')), delimiter='\t')]
    with (HERE / 'examples.tsv').open(encoding='utf-8', newline='') as handle:
        edits = {word: (ja, zh) for word, ja, zh in csv.reader(handle, delimiter='\t')}
    counts = Counter(spelling(r) for r in rows if 'N5' not in r[1])
    for word in edits:
        if counts[word] != 1:
            raise ValueError(f'补充例句未匹配唯一词条 {word}')
    for level, title in TITLES.items():
        selected = [row for row in rows if f'-N{level}' in row[1]]
        selected.sort(key=lambda row: (row[1], float(row[35]), row[2]))
        entries = [convert(row, level, i, edits) for i, row in enumerate(selected, 1)]
        book = dict(version=1, book_id=f'jlpt-n{level}',
                    book_title=f'JLPT N{level} {title}词汇', entries=entries)
        output = OUTPUT / f'jlpt-n{level}-v1.json'
        output.write_text(json.dumps(book, indent=2, ensure_ascii=False) + '\n',
                          encoding='utf-8', newline='\n')
        print(output.name, len(entries), '词', entries[-1]['lesson'], '课')
    catalog = []
    for level in range(5, 0, -1):
        filename = f'jlpt-n{level}-v1.json'
        book = json.loads((OUTPUT / filename).read_text(encoding='utf-8'))
        catalog.append(dict(book_id=book['book_id'], book_title=book['book_title'],
                            level=f'N{level}', file=filename, count=len(book['entries']),
                            lessons=book['entries'][-1]['lesson']))
    (OUTPUT / 'catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n',
                                         encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
