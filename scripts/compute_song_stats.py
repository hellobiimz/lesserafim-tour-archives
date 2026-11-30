"""重算歌曲統計：讀 src/data/db.json，寫回 src/data/song-stats.json。
補完新場次的歌單（db.json 的 shows / items）後執行：
    python3 scripts/compute_song_stats.py
規則：只算「原創」與「原創（tape 播放）」；翻唱、VCR、Ment 不算。
all＝全部演出（正式巡迴＋見面會）；official＝只算正式巡迴。
"""
import json, collections, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DB = ROOT / 'src/data/db.json'
OUT = ROOT / 'src/data/song-stats.json'


def compute(db):
    shows = {s['id']: s for s in db['shows'] if s['status'] == '已演出'}
    per = collections.defaultdict(set)
    tape = collections.defaultdict(set)
    for i in db['items']:
        if not i['kind'].startswith('原創') or i['show'] not in shows:
            continue
        per[i['song']].add(i['show'])
        if 'tape' in i['kind']:
            tape[i['song']].add(i['show'])
    out = {}
    for scope in ('all', 'official'):
        rows = []
        for c in db['catalog']:
            sids = sorted((s for s in per[c['song']] if scope == 'all' or shows[s]['type'] == '正式巡迴'),
                          key=lambda s: shows[s]['date'])
            tours = sorted({shows[s]['tour'] for s in sids})
            r = dict(c)
            r['count'] = len(sids)
            r['first_date'] = shows[sids[0]]['date'] if sids else ''
            r['first_place'] = f"{shows[sids[0]]['city']}（{shows[sids[0]]['tour']}）" if sids else ''
            r['tours'] = ' / '.join(tours)
            r['n_tours'] = len(tours)
            r['tape_count'] = len([s for s in tape[c['song']] if s in sids])
            r['status'] = '還沒唱過' if not sids else ('重複唱' if len(tours) > 1 else '只在 1 個巡迴/活動')
            rows.append(r)
        out[scope] = rows
    return out


if __name__ == '__main__':
    db = json.loads(DB.read_text())
    OUT.write_text(json.dumps(compute(db), ensure_ascii=False))
    print('updated', OUT)
