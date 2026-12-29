"""Build the player catalog from the WBC workbook and curated legend cards."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
from collections import defaultdict
from contextlib import closing
from pathlib import Path
from tempfile import NamedTemporaryFile

from openpyxl import load_workbook

XLSX        = Path(__file__).parent / "source" / "wbc_roster.xlsx"
LEGEND_FILE = XLSX.with_name("legends.json")
NATIONS     = Path(__file__).parent.parent / "data" / "nations.json"
LOCK_FILE   = XLSX.with_name("catalog.lock.json")
OUTPUT      = Path(__file__).parent.parent / "players-all.js"
OUTPUT_JSON = Path(__file__).parent.parent / "data" / "players.json"

PITCHER_POS = {"SP", "RP", "CP", "SP/RP", "P"}

NAT_TO_FLAG = {
    "台灣": "🇹🇼", "日本": "🇯🇵", "韓國": "🇰🇷", "美國": "🇺🇸",
    "多明尼加": "🇩🇴", "委內瑞拉": "🇻🇪", "古巴": "🇨🇺", "波多黎各": "🇵🇷",
}
POS_AV = {
    "C": "🛡️", "1B": "💪", "2B": "⚡", "3B": "🔥", "SS": "⚡",
    "LF": "🏃", "CF": "💨", "RF": "💥", "OF": "🏃", "DH": "💣",
    "SP": "🎯", "RP": "⚡", "CP": "🔒", "SP/RP": "🌟", "P": "⚾",
    "INF": "🧤", "UT": "🔧",
}

# Positional defense baseline (batters only)
DEF_BY_POS = {
    "C": 85, "SS": 82, "2B": 80, "CF": 78, "3B": 76,
    "LF": 73, "RF": 73, "1B": 68, "OF": 74, "DH": 60,
    "INF": 76, "UT": 73,
}

# Manual defense overrides for elite defenders (keyed by English player name)
# These ensure famous defensive players get appropriate defense stats
# regardless of their batting OVR
DEF_OVERRIDES: dict[str, int] = {
    # ── Catchers ──────────────────────────────────────────────────────────────
    "Yadier Molina":        96,   # 歷史最強守備捕手之一
    "Ivan Rodriguez":       97,   # 名人堂・13 座 MLB 黃金手套・史上最強守備捕手
    "Martín Maldonado":     90,   # 以守備/接球見長
    "J.T. Realmuto":        88,
    "Salvador Perez":       86,
    # ── Shortstops ────────────────────────────────────────────────────────────
    "Omar Vizquel":         97,   # 史上最強守備游擊手之一・11 座黃金手套
    "Hayato Sakamoto":      94,   # 日本最強守備游擊手・黃金手套 10 度
    "Shinya Miyamoto":      90,   # 日本傳奇守備游擊手
    "Ha-Seong Kim":         92,   # 黃金手套・MLB 頂級守備
    "Francisco Lindor":     90,   # 黃金手套游擊手
    "Alcides Escobar":      88,   # 守備型游擊手
    "Javier Báez":          88,   # 守備範圍超強
    "Brandon Crawford":     88,   # 黃金手套 SS
    "Munenori Kawasaki":    86,   # 以守備著稱
    "Sosuke Genda":         92,   # 日本・7 連座 NPB 黃金手套游擊手
    "Chin-Lung Hu":         88,   # 台灣傳奇守備游擊手・曾被道奇寄予厚望
    "Kun-Yu Chiang":        92,   # 台灣・6 連座 CPBL 黃金手套・史上首位内野手
    "Yu Chang":             90,   # 台灣・部長・多守備位工具型・MLB 游擊守備扎實
    "Ji Hwan Oh":           84,   # 韓國・2022 KBO 黃金手套游擊手
    "Elvis Andrus":         82,   # 委內瑞拉・守備型游擊手
    "Cesar Izturis":        88,   # 委內瑞拉・黃金手套 SS
    "Erisbel Arruebarrena": 90,   # 古巴・頂尖守備游擊
    "José Reyes":           84,   # 多明尼加・速度+守備型 SS
    "Jimmy Rollins":        85,   # 美國・黃金手套 SS
    "Carlos Correa":        90,   # 波多黎各・黃金手套 SS/3B
    "Trea Turner":          92,   # 美國・守備範圍頂尖・Gold Glove 等級游擊手
    # ── Second Basemen ────────────────────────────────────────────────────────
    "Robinson Canó":        85,   # 黃金手套二壘手
    "Placido Polanco":      86,
    "Hyeseong Kim":         92,   # 韓國・4 座 KBO 黃金手套 + 2 座 KBO 守備獎・首位游/二壘都拿獎的球員
    "Ryosuke Kikuchi":      95,   # 日本・10 連座 NPB 黃金手套二壘手・NPB 史上最強守備二壘手
    "Takumu Nakano":        86,   # 日本・2023、2025 NPB 黃金手套・終結菊池 10 連霸
    "Chase Utley":          85,   # 美國・黃金手套 2B
    "Dustin Pedroia":       85,   # 美國・黃金手套 2B
    "Brandon Phillips":     85,   # 美國・黃金手套 2B
    "Andrés Giménez":       92,   # 委內瑞拉・3 連座 MLB 黃金手套 + AL 鉑金手套
    "Ian Kinsler":          84,   # 美國・2018 MLB 黃金手套 2B
    "Alfonso Soriano":      70,   # 多明尼加・守備差被迫改打 LF・2B 守備評分長期墊底
    # ── Center Fielders ───────────────────────────────────────────────────────
    "Adam Jones":           88,   # 黃金手套中外野
    "Ender Inciarte":       90,   # 黃金手套中外野・頂級守備
    "Pete Crow-Armstrong":  85,   # 以守備出名
    "Byron Buxton":         90,   # 美國・2023 MLB 黃金手套 CF・頂尖守備範圍
    "Ken Griffey Jr.":      92,   # 美國・10 座 MLB 黃金手套 CF・史上最佳守備中外野之一
    "Ichiro Suzuki":        95,   # 10 座黃金手套・史上最強外野臂力之一
    "Kosuke Fukudome":      86,   # 日本・5 座 NPB 黃金手套 CF
    "Norichika Aoki":       84,   # 日本・3 座 NPB 黃金手套・守備範圍優秀
    "Seiya Suzuki":         84,   # 日本・5 座 NPB 中央聯盟黃金手套 CF
    "Szu-Chi Chou":         75,   # 台灣・中職安打王・生涯外野手・守備稱職非金手套
    "Chieh-Hsien Chen":     86,   # 台灣・陳傑憲・4 連座 CPBL 黃金手套外野
    "Shogo Akiyama":        82,   # NPB 守備佳的 CF
    "Lars Nootbaar":        82,   # 以守備見長
    "Jung Hoo Lee":         88,   # KBO 黃金手套 CF
    "Leonys Martin":        86,   # 古巴・速度型守備 CF
    "Luis Robert Jr.":      90,   # 古巴・2020 MLB 黃金手套 CF（新人年）・頂尖臂力+守備
    "Endy Chavez":          84,   # 委內瑞拉・守備型外野
    "Gerardo Parra":        86,   # 委內瑞拉・3 座黃金手套
    "Mike Trout":           84,   # 全方位・守備亦優秀
    "Che-Hsuan Lin":        86,   # 台灣・NPB 黃金手套 CF
    "Chien-Ming Chang":     87,   # 台灣・張建銘・守備型右外野手
    # ── Right Fielders ────────────────────────────────────────────────────────
    "Mookie Betts":         90,   # 美國・6 座黃金手套
    "Ah-seop Son":          85,   # 韓國・KBO 黃金手套 RF
    "Alex Rios":            84,   # 波多黎各・守備優秀 RF
    "Fernando Tatis Jr.":   88,   # 多明尼加・臂力+守備頂尛 RF
    "Nelson Cruz":          68,   # 多明尼加・生涯 DRS 長期負值・著名守備差外野
    # ── Third Basemen ─────────────────────────────────────────────────────────
    "Nolan Arenado":        97,   # 史上最強守備三壘手・10 連座 MLB 黃金手套
    "Manny Machado":        90,   # 黃金手套三壘/游擊
    "Adrian Beltré":        95,   # 多明尼加・傳奇守備三壘手・5 座黃金手套
    "Nobuhiro Matsuda":     88,   # 日本・NPB 多次黃金手套 3B
    "Evan Longoria":        88,   # 美國・3 座 MLB 黃金手套三壘手
    "Miguel Cabrera":       70,   # 委內瑞拉・3B 守備平庸・生涯 DRS 持續負值・後期移至 1B
    # ── First Basemen ─────────────────────────────────────────────────────────
    "Albert Pujols":        84,   # 一壘守備頂尖
    "Derrek Lee":           88,   # 美國・3 座黃金手套 1B
    "Eric Hosmer":          84,   # 美國・4 座黃金手套 1B
    "Mark Teixeira":        82,   # 美國・5 座黃金手套 1B
    # ── Catchers (extra) ──────────────────────────────────────────────────────
    "Roberto Pérez":        88,   # 波多黎各・頂級接球/守備捕手
    "Kyle Higashioka":      82,   # 美國・以守備見長的後備捕手
    "Ariel Pestano":        86,   # 古巴傳奇守備捕手
    "Buster Posey":         85,   # 美國・守備優秀
    "Jason Varitek":        82,   # 美國・指揮型捕手・守備佳
    "Adam Dunn":            60,   # 美國・MLB 史上最差守備外野之一・生涯 DRS 長期 -20 以下
    # ── Poor defensive catchers ───────────────────────────────────────────────
    "Carlos Santana":       70,   # 多明尼加・守備差出名・生涯後期被迫移至 1B
    "Ronny Paulino":        76,   # 多明尼加・備用捕手・守備無特別之處
    "Austin Wells":         80,   # 多明尼加・發展中捕手・2026 守備仍待成熟
}

# Manual mental overrides for clutch/big-game players (keyed by English player name)
# Based on documented WBC key moments, career clutch reputation, and international performance
MEN_OVERRIDES: dict[str | tuple, int] = {
    # ── 🇯🇵 日本 ────────────────────────────────────────────────────────────────
    "Shohei Ohtani":        99,   # 2023 MVP・賽前演講・決賽三振 Trout・史上最頂級大賽心理
    "Ichiro Suzuki":        98,   # 2009 決賽第 10 局 2 好 2 壞 2 出局・低潮後送出制勝安打
    "Daisuke Matsuzaka":    97,   # WBC 史上唯一 2 連霸 MVP・賽場上永遠泰然自若
    "Munetaka Murakami":    96,   # 2023 半決賽 4 打數 0 安後，第 9 局送出致勝二壘安打
    "Masahiro Tanaka":      95,   # 24 勝 0 敗 2013 賽季・日本大賽 Game 7 投 160 球後隔日救援
    "Koji Uehara":          95,   # WBC 全程 0 四壞・2013 世界大賽終結者・史上 K/BB 最頂尖
    "Masataka Yoshida":     94,   # 2023 WBC RBI 紀錄（13）・7 場全勤・穩定超強
    "Roki Sasaki":          93,   # 2023 WBC 開幕戰 6 局完封韓國・決賽回板壓制美國・史上最強 WBC 先發表現之一
    "Yu Darvish":           93,   # 2009 決賽被追平後在延長局守住冠軍・抗壓復原力強
    "Hayato Sakamoto":      92,   # 代表隊常勝精神核心・多屆 WBC 中軸
    "Sosuke Genda":         90,   # 2023 WBC 守備精神支柱
    # ── 🇰🇷 韓國 ────────────────────────────────────────────────────────────────
    "Seunghwan Oh":         97,   # 「石佛」・KBO 史上最強後援・神情不動如山・400+ 救援
    "Lee Seung-yeop":       94,   # 2006 WBC 5 轟平紀錄・10 打點・韓國全壘打王
    "Hyun-Jin Ryu":         92,   # 19 歲完封加拿大・多屆 WBC 韓國王牌
    "Hyun Soo Kim":         89,   # 2009 決賽 9 局最高壓四壞球・All-WBC 球員
    "Bum Ho Lee":           89,   # 2009 決賽第 9 局 2 出局追平安打・最高壓一棒
    "Shin-Soo Choo":        88,   # 半決賽 3 分砲・大賽穩定老將
    "Ha-Seong Kim":         88,   # 韓國 WBC 守攻雙全中堅
    "Jung Hoo Lee":         88,   # KBO 大賽長期穩定
    # ── 🇹🇼 台灣 ────────────────────────────────────────────────────────────────
    "Chien-Ming Wang":      92,   # 2013 WBC 連投 12 局封鎖・低谷後王者回歸・最強台灣大賽時刻
    "Yu Chang":             90,   # 2023 Pool A MVP・8 打點・大滿貫・超越日常 MLB 表現
    "Chieh-Hsien Chen":     89,   # Premier 12 MVP・CPBL 大賽長期核心・心理穩定
    "Kungkuan Giljegiljaw": 87,   # 2023 WBC 第 8 局 3 分砲・關鍵時刻一棒
    # ── 🇺🇸 美國 ────────────────────────────────────────────────────────────────
    "Marcus Stroman":       93,   # 2017 WBC MVP・冠軍賽近乎完全比賽・拼勁型大心臟
    "Trea Turner":          91,   # 2023 WBC 5 轟平紀錄・11 打點・帶動美國攻勢
    "Adam Jones":           88,   # 2017 關鍵守備飛撲搶走 Machado 轟・改變冠軍走向
    "Ian Kinsler":          87,   # 2017 冠軍賽首局 2 分砲・定調美國獲勝基調
    "Alex Rodriguez":       72,   # 多次季後賽大賽關鍵時刻消失・反心理代表人物
    "Jeurys Familia":       78,   # 2016 家暴停賽・非 clutch 型終結者
    "José De León":         80,   # 兩次 Tommy John 手術・生涯不足 200 局・傷病型投手
    # ── 🇩🇴 多明尼加 ────────────────────────────────────────────────────────────
    "Wander Franco":        68,   # 場外問題・人格不穩定因素・大賽表現反覆
    "Robinson Canó":        95,   # 2013 三獎 MVP 全制霸・WBC 安打紀錄・無敗冠軍核心
    # ── 年份專屬覆蓋（tuple key：名聲建立前的年份）─────────────────────────────
    ("Bum Ho Lee", 2006):   76,   # 2006 時尚未有 2009 決賽關鍵安打・回歸公式值
    "Fernando Rodney":      94,   # 2013 全程 7 救援 7 成功・0 分・史上最完美 WBC 終結者
    "Nelson Cruz":          92,   # 2017 對 Miller 0 好 2 壞送出 3 分砲・最不可思議的大賽一棒
    "Edwin Encarnación":    90,   # 2013 決賽致勝 2 分二壘打・棄走 Canó 改投他・結果付出代價
    "José Reyes":           88,   # 2013 無敗冠軍全程穩定開路先鋒
    "Fernando Tatis Jr.":   88,   # 全方位大賽球員・天賦級競爭心
    "Adrian Beltré":        90,   # 名人堂三壘手・長期大賽穩定代表
    # ── 🇻🇪 委內瑞拉 ────────────────────────────────────────────────────────────
    "Félix Hernández":      92,   # 2009 親口說是生涯最重要一場・8.2 局封鎖晉級
    "Francisco Rodríguez":  91,   # K-Rod・MLB 單季 62 救援紀錄・WBC 3 次救援成功
    "Miguel Cabrera":       91,   # 三冠王・史上最全能的打者之一・大賽精神主軸
    "Bobby Abreu":          88,   # 職業型打席・WBC 對手點名最難纏
    "Omar Vizquel":         90,   # 游擊傳奇・大賽精神領袖
    "Andrés Giménez":       88,   # 三連座 GG・持續在大賽交出成績
    # ── 🇨🇺 古巴 ────────────────────────────────────────────────────────────────
    "Pedro Luis Lazo":      93,   # 2006 半決賽壓制全明星打線晉決賽・古巴終結者傳奇
    "Frederich Cepeda":     93,   # 2009 WBC .500/.538/.958・多屆 WBC 最穩定古巴攻擊核心
    "Yuli Gurriel":         90,   # 2006 WBC All-Tournament・古巴最頂尖野手・後赴 MLB
    "Ariel Pestano":        89,   # 古巴傳奇捕手・古巴大賽精神支柱
    "Luis Robert Jr.":      88,   # 天賦全開・競爭心強烈
    # ── 🇵🇷 波多黎各 ────────────────────────────────────────────────────────────
    "Yadier Molina":        97,   # 2013/2017 兩屆 All-WBC・波多黎各精神領袖・大賽魂化身
    "Edwin Díaz":           95,   # 2023 對多明尼加三上三下・稱為生涯 Game 7・賽後受傷仍無悔
    "Carlos Beltrán":       92,   # 2004 季後賽 8 轟 14 打點・2017 WBC .435・名人堂大心臟
    "Carlos Correa":        92,   # 2017 WBC OPS 1.250・世界大賽冠軍・長期大賽球員
    "Francisco Lindor":     92,   # 2017 WBC .370 雙向・全場最活躍球員之一
    "Alex Rios":            89,   # 2013 半決賽 2 分砲打落日本・送波多黎各首次進決賽
    "Roberto Pérez":        87,   # 以捕手守備與心理穩定著稱
    "Martín Maldonado":     86,   # 大賽豐富・心理穩定的後盾型捕手
}

# Position-based speed caps — WBC SB small sample inflates speed for slow-position players
# Individual SPEED_OVERRIDES take priority (use for fast exceptions or extra-slow players)
SPD_POS_CAP: dict[str, int] = {
    "C":  72,   # 捕手通常速度偏慢
    "1B": 70,   # 一壘手通常速度偏慢
    "DH": 65,   # 指定打擊通常速度偏慢
    "3B": 80,   # 三壘手多為重砲手，非跑者型
    "LF": 78,   # 左外野多為強打型，WBC 少量盜壘高估速度
    "RF": 78,   # 右外野同理
}

# Manual speed overrides — based on career SB/yr; corrects WBC small-sample distortion
# Scale: Elite(25+SB)=90-99, Good(15-24)=78-89, Avg(8-14)=68-77, Below(3-7)=62-67, Slow(0-2)=58-61
SPEED_OVERRIDES: dict[str, int] = {
    # ── 極慢（Slow 0–2 SB/yr）──────────────────────────────────────────────────
    "David Ortiz":      50,   # 職涯 17 盜・純 DH・幾乎沒有速度
    "Yadier Molina":    52,   # 全聯盟最慢捕手之一
    "José Abreu":       55,   # 職涯 11 盜・慢速強打一壘手
    "Carlos Delgado":   58,   # 職涯 14 盜・慢速一壘強打
    "Frederich Cepeda": 62,   # 26 年生涯 37 盜・慢但略優於純 DH 型
    "Seung Yuop Lee":   58,   # 純長打一壘手・1–2 盜/季
    # ── 偏慢（Below Average 3–7 SB/yr）─────────────────────────────────────────
    "Albert Pujols":    63,   # 職涯 5 盜/季・偏慢但稍優於純 DH 型
    "Salvador Perez":   60,   # 慢速捕手
    "Yoenis Cespedes":  64,   # 職涯 43 盜・約 5/季・並非速度型
    "Szu-Chi Chou":     64,   # CPBL 約 5 盜/季・偏慢
    "Miguel Cabrera":   65,   # 職涯 40 盜・年輕時中速・晚期極慢・折衷值
    "Freddie Freeman":  62,   # 一壘手・非速度型
    "Paul Goldschmidt": 62,   # 一壘手・中速
    # ── 平均（Average 8–14 SB/yr）──────────────────────────────────────────────
    "Ken Griffey Jr.":  70,   # 職涯 184 盜・約 8/季・平均速度
    "Cheng-Min Peng":   72,   # CPBL 約 11 盜/季・平均速度
    # ── 良好（Good 15–24 SB/yr）────────────────────────────────────────────────
    "Derek Jeter":      82,   # 職涯 358 盜・約 18/季・良好速度
    "Carlos Beltrán":   83,   # 職涯 312 盜・約 16/季・86.4% 成功率
    # ── 慢速位置但實際速度快的例外（覆蓋位置上限）──────────────────────────────
    "Shohei Ohtani":        88,   # DH 但菁英速度・20+ 盜/季
    "J.T. Realmuto":        78,   # MLB 最快捕手・8-12 盜/季
    "Jean Segura":          88,   # 本職 SS・WBC 打 DH・20+ 盜/季
    "Jimmy Rollins":        84,   # 本職 SS・WBC 打 DH・快速跑者
    "Tetsuto Yamada":       82,   # 日本快速二壘/DH・高機動性
    "Carlos Santana":       70,   # C/1B 但速度尚可・約 6 盜/季
    "Yu Chang":             78,   # 1B 但工具型多守位・速度佳
    "Luis Arraez":          75,   # 1B 但快速接觸型打者
    "Bo Gyeong Moon":       80,   # DH 但韓國快速打者
    "Baek Ho Kang":         78,   # DH 但爆發型速度
    # ── 3B/LF/RF 快速例外（覆蓋位置上限）────────────────────────────────────────
    "Manny Machado":        82,   # 3B・運動能力強・生涯約 10 盜/季
    "Yoán Moncada":         80,   # 3B・年輕期快速・15+ 盜/季
    "Christian Yelich":     80,   # LF・巔峰期快速・20 盜/季
    "Kyle Tucker":          76,   # LF・中等速度・約 10 盜/季
    "Jung Hoo Lee":         80,   # RF・快速型外野・KBO 多次盜壘上榜
    # ── 明顯慢速補充（不分位置）────────────────────────────────────────────────
    "Pablo Sandoval":       60,   # 3B・出名慢速・體重問題・生涯 43 盜 / 16 季
    "Juan Soto":            68,   # LF・幾乎不跑・生涯約 3 盜/季
    "Nolan Arenado":        72,   # 3B・平均速度・非跑者型・約 3 盜/季
    "Robinson Canó":        70,   # 2B・生涯約 7 盜/季・非速度型
    "Adam Dunn":            62,   # RF・出名大隻慢・生涯 17 盜・體型龐大
    "Chin-Lung Hu":         83,   # SS・台灣守備型游擊・速度佳但非百米飛人等級
    "Stuart Fairchild":     88,   # CF・有速度但 WBC 小樣本給出 99 失真
    "Tsung-Che Cheng":      88,   # 2B・CPBL 全能球員・速度佳但 WBC 小樣本給出 99 失真
}

# Manual eye overrides — based on career BB% + OBP; corrects WBC small-sample distortion
# Scale: Elite(BB%>12%,OBP>.380)=90-99, Good(9-12%,.360-.380)=80-89, Avg(6-9%,.330-.360)=68-79
EYE_OVERRIDES: dict[str, int] = {
    # ── 頂級選球（Elite）────────────────────────────────────────────────────────
    "Frederich Cepeda": 99,   # 26 年生涯 22% 保送率・.480+ OBP・史上最強選球
    "Cheng-Min Peng":   93,   # CPBL 14% 保送率・.432 OBP・頂級選球（相對 MLB 菁英略調）
    "Albert Pujols":    94,   # 2006 年 14.5% 保送率・.431 OBP・菁英巔峰
    "Carlos Delgado":   92,   # 職涯 12.8% 保送率・.383 OBP・菁英
    "David Ortiz":      92,   # 職涯 13.1% 保送率・.380 OBP・菁英
    "Miguel Cabrera":   88,   # 職涯 10.7% 保送率・.390 OBP・菁英
    # ── 良好選球（Good）──────────────────────────────────────────────────────────
    "Szu-Chi Chou":     84,   # CPBL 約 10% 保送率・.375 OBP・良好（相對 MLB 頂級適當調降）
    "Ken Griffey Jr.":  84,   # 職涯 11.6% 保送率・.370 OBP・良好
    "Derek Jeter":      84,   # 職涯 8.6% 保送率・.377 OBP・2006 年 .417 OBP
    "Carlos Beltrán":   82,   # 職涯 ~11% 保送率・.350 OBP・良好
    "Seung Yuop Lee":   76,   # KBO/NPB 約 8–10% 保送率・良好但非頂級
    # ── 平均選球（Average）───────────────────────────────────────────────────────
    "Omar Vizquel":     72,   # 職涯 8.6% 保送率・.336 OBP・平均
    "Ichiro Suzuki":    76,   # 職涯 6% 保送率但三振率極低・精準接觸・打擊紀律仍屬中上
    # ── 偏低選球（Below Average）─────────────────────────────────────────────────
    "Yoenis Cespedes":  65,   # 職涯 6.9% 保送率・.305 OBP・偏低
    "Yadier Molina":    65,   # 職涯 6.3% 保送率・.327 OBP・偏低
    "Jeremy Peña":      66,   # 職涯 BB%≈4%・著名自由揮棒者・非選球型
    # ── WBC 小樣本壓制（Cap）────────────────────────────────────────────────────
    "Yoel Yanqui":      74,   # CU 2026・無名球員 WBC 小樣本
    "Willy Aybar":      74,   # DO 2009・普通打者・WBC 膨脹（配合 OVR_CEILING）
    "Ernie Clement":    72,   # US 2026・工具人・無選球紀錄
    "Jeff McNeil":      82,   # US 2023・接觸型打者・BB% 中等非 90+ 等級
    "Wander Franco":    84,   # DO 2023・不錯但非頂級選球（配合 MEN 下調）
    "Mike Aviles":      72,   # PR 2017・工具人・WBC 小樣本（配合 OVR_CEILING）
    "Eduardo Perez":    72,   # PR 2006・工具人
    "Taisei Makihara":  74,   # JP 2026・NPB 無名・WBC 小樣本
    "Minho Kang":       72,   # KR 2009・普通捕手・WBC 小樣本
    "Cal Raleigh":      72,   # US 2026・捕手以長打為主非選球型
    "Jose Lopez":       72,   # VE 2009・普通打者（配合 OVR_CEILING）
    "MJ Melendez":      74,   # PR 2026・WBC 小樣本
    "Tetsuto Yamada":   85,   # JP 2023・優秀打者但偏長打型非頂級選球
    "Ha-Seong Kim":     80,   # KR 2017・選球持續進步但 2017 仍在發展中
}

# Manual strikeout/breaking ball overrides (keyed by English player name)
# Use to correct pitchers whose WBC K-rate misrepresents their true profile
K_OVERRIDES: dict[str, int] = {
    # ── 非三振型 — 類型錯誤修正 ──────────────────────────────────────────────
    "Kazuhisa Makita":      62,   # 潛艇式投手・生涯 K/9≈5.5・靠滾地球非三振
    "Hyeon-Jong Yang":      70,   # 接觸型投手・生涯 K/9≈7・誘弱接觸見長
    "Cristopher Sánchez":   65,   # 極端 sinker/GB 投手・生涯 K/9≈6.5・GB% 頂尛
    # ── WBC 小樣本壓制 ───────────────────────────────────────────────────────
    "Masahiro Tanaka":      90,   # 生涯 K/9≈8.5・分叉球犀利但非超頂級三振
    "Chihiro Sumida":       86,   # JP 2026 後援・WBC 小樣本
    "Hiromi Itoh":          86,   # JP 後援・WBC 小樣本
    "Mychal Givens":        82,   # 尚可三振但非頂級・WBC 樣本
    "Michael Wacha":        76,   # 控球/球路投手・非三振型
    "Jose De La Torre":     78,   # PR 2013・WBC 小樣本
    "Pedro Luis Lazo":      80,   # 古巴完投型傳奇・非純三振型
    "Wei-Chung Wang":       80,   # 台灣左投後援・非頂級三振
    "Been Gwak":            78,   # KR 2023・WBC 小樣本
    "Eduardo Rodriguez":    82,   # 生涯 K/9≈9.5・但 WBC 樣本膨脹
    "David Bednar":         92,   # 頂尛終結者 K/9≈10.5・輕微調降
}

# Global OVR shift (set to 0 — distribution now handled via LO/DEFAULT in calc_ratings)
OVR_SHIFT = 0

# Positional stamina baseline (pitchers only)
STAM_BY_POS = {
    "SP": 84, "SP/RP": 78, "RP": 72, "CP": 70, "P": 78,
}

# Minimum OVR floor for world-class players whose WBC sample was too small/unlucky
# Only activates when calc_ratings gives a lower score — never lowers a good score
OVR_FLOOR: dict[str, int] = {
    # ── 🇹🇼 台灣 ──────────────────────────────────────────────────────────────
    "Chien-Ming Wang":      80,   # 洋基雙 19 勝・台灣史上最強投手・小樣本低估
    "Hung-Chih Kuo":        72,   # Dodgers 頂尖後援・2006/2013 IP 過少
    "Szu-Chi Chou":         80,   # 中職安打王・WBC DH 出場但生涯外野守備稱職
    # ── 🇯🇵 日本 ──────────────────────────────────────────────────────────────
    "Ichiro Suzuki":        85,   # 10 座黃金手套・名人堂・任何年份都不應低於此
    "Daisuke Matsuzaka":    80,   # 2006/2009 WBC MVP・頂尖先發
    "Kosuke Fukudome":      75,   # NPB 多座黃金手套・MLB 固定先發
    "Norichika Aoki":       72,   # NPB 多次打擊王・MLB 固定先發・樣本過少
    "Hayato Sakamoto":      78,   # NPB 10 座黃金手套游擊・2013 WBC 打擊失常
    "Kyuji Fujikawa":       75,   # NPB 史上最強終結者之一・樣本過少
    "Masahiro Tanaka":      78,   # 24-0 賽季・Game 7 英雄・WBC 表現被低估
    "Hideaki Wakui":        72,   # NPB 多次 10 勝王牌・1.2 IP 失真
    "Roki Sasaki":          80,   # NPB 完全比賽投手・世界頂尖潛力球員
    "Tomoyuki Sugano":      76,   # 5 次 NPB 防禦率王・NPB 頂尖先發
    "Yoshinobu Yamamoto":   84,   # Dodgers 王牌・$3.25 億合約・2026 WBC 僅 6.2 IP
    "Munetaka Murakami":    74,   # NPB 三冠王・單季 56 轟紀錄・WBC 偶爾失常
    "Kensuke Kondoh":       72,   # NPB 頂級打者・2026 WBC 0 安失真
    "Shugo Maki":           70,   # NPB 頂級二壘手・WBC 樣本小
    "Kazuma Okamoto":       70,   # NPB 年輕強打・2023 WBC 已交出 92 分
    "Yusei Kikuchi":        74,   # MLB 先發・WBC ERA 失真
    "Kaito Kozono":         68,   # NPB 新生代游擊明星・4 PA 不代表實力
    "Ryosuke Kikuchi":      72,   # 10 連座 NPB 黃金手套・2017 WBC 打擊不佳
    "Seiya Suzuki":         70,   # 2017 WBC 表現差但已是 NPB 頂級外野
    "Yu Darvish":           82,   # 多次 Cy Young 票選・未來名人堂・2023 WBC 6 IP 失真
    # ── 🇰🇷 韓國 ──────────────────────────────────────────────────────────────
    "Hyun Jin Ryu":         76,   # KBO/MLB 頂尖左投・多年 All-Star・WBC ERA 失真
    "Seunghwan Oh":         76,   # 石佛・KBO 400+ 救援・1 IP 樣本完全失真
    "Byung-Hyun Kim":       72,   # MLB 知名後援/先發・WBC 樣本小
    "Chang-Yong Lim":       74,   # KBO 史上最強終結者之一・WBC 5.1 IP 失真
    "Ha-Seong Kim":         76,   # MLB + KBO 黃金手套・2017 WBC 5 PA 失真
    "Jung Hoo Lee":         78,   # KBO 打擊王・Giants 大合約・2026 WBC 失常
    "Hyeseong Kim":         72,   # KBO 4 座黃金手套・2026 WBC 樣本失真
    "Sung Bum Na":          72,   # KBO 全明星強打・6 PA 失真
    # ── 🇺🇸 美國 ──────────────────────────────────────────────────────────────
    "Chipper Jones Jr.":    80,   # 名人堂・史上最強開關打者之一・11 PA 0 安完全失真
    "Matt Holliday":        76,   # 多次 All-Star・6 PA 0 安失真
    "Dustin Pedroia":       78,   # AL MVP・4 座黃金手套・WBC 失常
    "Paul Goldschmidt":     82,   # NL MVP・多次 All-Star・16 PA .077 失真
    "Nolan Arenado":        82,   # 10 連座黃金手套・33 PA 時期仍是頂尖
    "Aaron Judge":          82,   # AL HR 紀錄保持人・MVP・WBC 失常
    "Bryce Harper":         82,   # 兩次 MVP・費城人王牌・30 PA 失真
    "Alex Bregman":         78,   # 兩次 World Series 冠軍・頂尖三壘手・WBC 失常
    "Daniel Murphy":        72,   # NLCS 英雄・全明星水準・6 PA 失真
    "Bobby Witt Jr.":       78,   # MLB 頂尖新生代 SS・3 PA 失真
    "Pete Alonso":          76,   # 兩次 HR Derby 冠軍・15 PA 失真
    "Craig Kimbrel":        76,   # 顛峰期最強終結者之一・3.2 IP 失真
    "Andrew Miller":        80,   # 2016 ALCS MVP・最強後援之一・K/9=12.7 史上頂尛・2.2 IP 失真
    "Byron Buxton":         76,   # 5 工具明星 CF・9 PA 0 安失真
    "Mark Teixeira":        78,   # 5 座黃金手套一壘手・15 PA 0 安失真
    # ── 🇩🇴 多明尼加 ────────────────────────────────────────────────────────
    "Alfonso Soriano":      76,   # MLB 五工具球星・多次 All-Star・15 PA 0 安失真
    "Robinson Canó":        80,   # 多次 All-Star・黃金手套・2009 WBC 14 PA 失真
    "José Reyes":           78,   # 打擊王・多次 All-Star・各屆 WBC 樣本失真
    "Manny Machado":        82,   # 多次黃金手套・大合約・WBC 表現不穩
    "Sandy Alcantara":      78,   # NL Cy Young 得主・WBC 3-4 IP 失真
    "Rafael Devers":        78,   # 多次 All-Star・大合約・18 PA 失真
    "Gary Sánchez":         72,   # MLB 強打捕手・多次 All-Star・6 PA 失真
    "Teoscar Hernández":    75,   # Silver Slugger・7 PA 失真
    "Julio Rodríguez":      78,   # 西雅圖明星・新生代頂尖球員・WBC 失常
    "Hanley Ramirez":       76,   # NL 打擊王・MLB 頂尖 SS 之一・12 PA 失真
    "Adrian Beltré":        84,   # 名人堂・史上最強守備三壘手・任何年份不應低於此
    # ── 🇻🇪 委內瑞拉 ────────────────────────────────────────────────────────
    "Miguel Cabrera":       84,   # 三冠王・名人堂・史上最強右打之一・任何年份不應低於此
    "Magglio Ordonez":      76,   # MLB 打擊王・多次 All-Star・21 PA 失真
    "Jose Altuve":          82,   # AL MVP・多次 All-Star・任何年份不應低於此
    "Ronald Acuña Jr.":     84,   # NL MVP・五工具頂尖球員・WBC 完全失常
    "Félix Hernández":      80,   # Cy Young・生涯頂尖先發・WBC 成績不代表能力
    "Bobby Abreu":          76,   # 多次 All-Star・OBP 頂尖・26 PA 低打率失真
    "Salvador Perez":       76,   # 6 座黃金手套捕手・WBC 打擊失常
    "Gleyber Torres":       72,   # MLB All-Star・13 PA 失真
    "Francisco Rodríguez":  74,   # 單季 62 救援紀錄・WBC 2.1 IP 失真
    "Aníbal Sánchez":       74,   # NL 防禦率王・0.1 IP 完全失真
    "Carlos Zambrano":      76,   # Cubs 王牌・多次 All-Star・WBC ERA 失真
    "Andrés Giménez":       72,   # 3 連座黃金手套・WBC 樣本失真
    # ── 🇨🇺 古巴 ────────────────────────────────────────────────────────────
    "Aroldis Chapman":      78,   # MLB 最速球投手・WBC 古巴時期展現超強潛力
    "Yoenis Cespedes":      75,   # MLB All-Star・8 PA 失真
    "Alfredo Despaigne":    72,   # 古巴/NPB 頂尖強打・WBC 失常
    "Raisel Iglesias":      75,   # 古巴/MLB 頂尖後援・4.2 IP 失真
    "Luis Robert Jr.":      78,   # MLB 黃金手套 CF・28 PA .259 但 OVR 嚴重低估
    # ── 🇵🇷 波多黎各 ────────────────────────────────────────────────────────
    "Yadier Molina":        82,   # 名人堂捕手・9 座黃金手套・任何年份不應低於此
    "Ivan Rodriguez":       82,   # 名人堂・13 座黃金手套・史上最強守備捕手
    "Carlos Beltrán":       80,   # 準名人堂・5 工具・WBC 28-37 PA 失真
    "Carlos Delgado":       80,   # 470+ HR・PR 最強一壘手・1 PA 完全失真
    "Edwin Díaz":           80,   # 2022 最強終結者・WBC 2 IP 樣本失真
    "Alexis Díaz":          74,   # MLB 終結者・2 IP 失真
    "José Berríos":         74,   # MLB 頂尖先發・2 IP 失真・WBC 小樣本
    "Seth Lugo":            75,   # MLB 先發・4.1 IP ERA 失真
    "Carlos Correa":        80,   # World Series 冠軍・WBC OVR 有時失真
    "Francisco Lindor":     80,   # 多次黃金手套・WBC OVR 有時失真
}

# OVR ceiling for players whose WBC small sample inflated their rating above realistic level
# Only activates when calc_ratings gives a higher score — never raises a low score
OVR_CEILING: dict[str, int] = {
    # ── 🇹🇼 台灣 ──────────────────────────────────────────────────────────────
    "Wu-Hsiung Pan":        82,   # 2009 僅 6 打席・小樣本高估
    "Sung-Wei Tseng":       82,   # 2009 僅 2 局・小樣本高估
    # ── 🇻🇪 委內瑞拉 ────────────────────────────────────────────────────────────
    "Henry Blanco":         78,   # 後備捕手・WBC 小樣本打出高 OPS 失真
    "Jose Lopez":           76,   # 平均水準 MLB 二壘手・WBC 樣本嚴重高估
    # ── 🇩🇴 多明尼加 ────────────────────────────────────────────────────────────
    "Willy Aybar":          74,   # 工具型內野手・非主力球員
    "Gregory Polanco":      84,   # 好但非頂尖・WBC 少量 AB 爆炸失真
    # ── 🇵🇷 波多黎各 ────────────────────────────────────────────────────────────
    "Mike Aviles":          76,   # 工具型替補球員・非明星水準
    # ── 🇺🇸 美國 ──────────────────────────────────────────────────────────────
    "Chris Iannetta":       78,   # 中等捕手・WBC 少量 AB 高打率失真
    "Brian Roberts":        82,   # 藥檢期間・WBC 樣本高估
    # ── 🇰🇷 韓國 ──────────────────────────────────────────────────────────────
    "Sung Heon Hong":       80,   # 非明星捕手・WBC 小樣本高估
}

POS_ZH = {
    "C": "捕手", "1B": "一壘手", "2B": "二壘手", "3B": "三壘手", "SS": "游擊手",
    "LF": "左外野手", "CF": "中外野手", "RF": "右外野手", "OF": "外野手", "DH": "指定打擊",
    "SP": "先發投手", "RP": "後援投手", "CP": "終結者", "SP/RP": "先發兼後援",
    "P": "投手", "INF": "內野手", "UT": "工具人",
}

SECTION_ORDER = [
    "Catchers", "Infielders", "Outfielders",
    "Designated Hitter", "Two-Way Players", "Pitchers",
]

# ── helpers ──────────────────────────────────────────────────────────────────

def safe_int(v, default: int = 65) -> int:
    try:
        f = float(v)
        return default if math.isnan(f) else int(round(f))
    except (TypeError, ValueError):
        return default


def clamp(v, lo: int = 40, hi: int = 99) -> int:
    return max(lo, min(hi, int(round(v))))


def ovr_to_rar(ovr: int) -> str:
    if ovr >= 90: return "h"   # 頂尖  ~9%
    if ovr >= 80: return "l"   # 精英 ~30%
    if ovr >= 69: return "r"   # 強力 ~31%
    return "c"                  # 一般 ~30%


BAT_EXCEL_FIELDS = [
    ("BAT_G", "g"), ("BAT_AB", "ab"), ("BAT_R", "r"), ("BAT_H", "h"),
    ("BAT_2B", "d2"), ("BAT_3B", "d3"), ("BAT_HR", "hr"), ("BAT_RBI", "rbi"),
    ("BAT_BB", "bb"), ("BAT_SO", "so"), ("BAT_SB", "sb"), ("BAT_CS", "cs"),
    ("BAT_AVG", "avg"), ("BAT_OBP", "obp"), ("BAT_SLG", "slg"), ("BAT_OPS", "ops"),
    ("BAT_PA", "pa"), ("BAT_HBP", "hbp"), ("BAT_SAC", "sac"), ("BAT_SF", "sf"),
    ("BAT_GIDP", "gidp"), ("BAT_GO/AO", "goao"), ("BAT_XBH", "xbh"), ("BAT_TB", "tb"),
    ("BAT_IBB", "ibb"), ("BAT_BABIP", "babip"), ("BAT_ISO", "iso"), ("BAT_AB/HR", "abhr"),
    ("BAT_BB/K", "bbk"), ("BAT_BB%", "bbpct"), ("BAT_K%", "kpct"),
]

PIT_EXCEL_FIELDS = [
    ("PIT_W", "w"), ("PIT_L", "l"), ("PIT_ERA", "era"), ("PIT_G", "g"),
    ("PIT_GS", "gs"), ("PIT_CG", "cg"), ("PIT_SHO", "sho"), ("PIT_SV", "sv"),
    ("PIT_SVO", "svo"), ("PIT_IP", "ip"), ("PIT_H", "h"), ("PIT_R", "r"),
    ("PIT_ER", "er"), ("PIT_HR", "hr"), ("PIT_HB", "hb"), ("PIT_BB", "bb"),
    ("PIT_SO", "so"), ("PIT_WHIP", "whip"), ("PIT_AVG", "avg"), ("PIT_TBF", "tbf"),
    ("PIT_NP", "np"), ("PIT_P/IP", "pip"), ("PIT_QS", "qs"), ("PIT_GF", "gf"),
    ("PIT_HLD", "hld"), ("PIT_IBB", "ibb"), ("PIT_WP", "wp"), ("PIT_BK", "bk"),
    ("PIT_GDP", "gdp"), ("PIT_GO/AO", "goao"), ("PIT_SO/9", "so9"), ("PIT_BB/9", "bb9"),
    ("PIT_K/BB", "kbb"), ("PIT_BABIP", "babip"), ("PIT_SB", "sb"), ("PIT_CS", "cs"),
    ("PIT_PK", "pk"),
]


def excel_stats(d: dict, is_pitcher: bool) -> dict:
    pairs = PIT_EXCEL_FIELDS if is_pitcher else BAT_EXCEL_FIELDS
    out = {}
    for src, alias in pairs:
      val = d.get(src)
      if val is None or val == "":
          continue
      out[alias] = val
    return out


# ── stat arrays ───────────────────────────────────────────────────────────────

def bat_stats(d: dict) -> list[int]:
    """[打擊力, 選球眼, 速度, 守備力, 心理]"""
    pos = d["pos"] or "OF"
    bat = safe_int(d["RTG_BAT"])
    en  = d.get("name_en") or ""
    eye = EYE_OVERRIDES[en]   if en in EYE_OVERRIDES   else safe_int(d["RTG_EYE"])
    if en in SPEED_OVERRIDES:
        spd = SPEED_OVERRIDES[en]
    else:
        spd = safe_int(d["RTG_SPEED"])
        cap = SPD_POS_CAP.get(pos, 99)
        spd = min(spd, cap)
    ovr = safe_int(d["RTG_OVR"])
    # Use manual override for famous defenders; else derive from position + OVR
    if en in DEF_OVERRIDES:
        dfs = DEF_OVERRIDES[en]
    else:
        dfs = clamp(DEF_BY_POS.get(pos, 72) + (ovr - 70) // 6)
    yr  = d.get("season") or ""
    men_key = (en, int(yr)) if (en, int(yr) if yr else 0) in MEN_OVERRIDES else en
    if men_key in MEN_OVERRIDES:
        men = MEN_OVERRIDES[men_key]
    else:
        men = clamp(58 + (ovr - 40) * 42 // 59)   # 40→58, 99→99
    return [bat, eye, spd, dfs, men]


def bat_power(d: dict) -> int:
    """力量（獨立欄位，來源：RTG_POWER）"""
    return safe_int(d["RTG_POWER"])


def pit_stats(d: dict) -> list[int]:
    """[投球力, 控球力, 變化球, 體力, 心理]"""
    pos  = d["pos"] or "RP"
    pit  = safe_int(d["RTG_PIT"])
    ctrl = safe_int(d["RTG_CTRL"])
    en   = d.get("name_en") or ""
    k    = K_OVERRIDES[en] if en in K_OVERRIDES else safe_int(d["RTG_K"])
    ovr  = safe_int(d["RTG_OVR"])
    en   = d.get("name_en") or ""
    stam = clamp(STAM_BY_POS.get(pos, 72) + (ovr - 70) // 6)
    yr  = d.get("season") or ""
    men_key = (en, int(yr)) if (en, int(yr) if yr else 0) in MEN_OVERRIDES else en
    if men_key in MEN_OVERRIDES:
        men = MEN_OVERRIDES[men_key]
    else:
        men = clamp(58 + (ovr - 40) * 42 // 59)
    return [pit, ctrl, k, stam, men]


# ── skills ────────────────────────────────────────────────────────────────────

def make_skills(d: dict, is_pitcher: bool) -> list[dict]:
    nat  = d["nat"]
    flag = NAT_TO_FLAG.get(nat, "🌐")
    ovr  = safe_int(d["RTG_OVR"])
    skills: list[dict] = []

    if is_pitcher:
        ctrl = safe_int(d["RTG_CTRL"])
        k    = safe_int(d["RTG_K"])
        era  = safe_int(d["RTG_ERA_Q"])
        pos  = d["pos"] or "RP"

        # Skill 1: dominant quality
        if k >= ctrl and k > 70:
            skills.append({"i": "💨", "n": "三振利器",    "d": f"三振率+{max(5,(k-65)//4)}%"})
        elif ctrl > 70:
            skills.append({"i": "🎯", "n": "精密控球",    "d": "保送率降低"})
        elif era > 70:
            skills.append({"i": "🧊", "n": "壓制型投球",  "d": "失分抑制+8%"})
        else:
            skills.append({"i": "⚾", "n": "穩定出賽",    "d": "體力消耗-8%"})

        # Skill 2: role
        if pos in ("SP", "SP/RP"):
            bonus = max(8, (ovr - 70) // 3)
            skills.append({"i": "🔥", "n": "先發王牌",  "d": f"投球品質+{bonus}%"})
        elif pos == "CP":
            skills.append({"i": "🔒", "n": "終結者",    "d": "救援成功率+12%"})
        else:
            skills.append({"i": "⚡", "n": "中繼橋樑",  "d": "連投體力+8%"})

    else:
        pwr = safe_int(d["RTG_POWER"])
        spd = safe_int(d["RTG_SPEED"])
        eye = safe_int(d["RTG_EYE"])
        con = safe_int(d["RTG_CONTACT"])

        candidates = [
            (pwr, "💣", "長打砲火",   f"HR+{max(5,(pwr-65)//4)}%"),
            (spd, "⚡", "速度型球員", f"盜壘成功率+{max(5,(spd-65)//4)}%"),
            (eye, "👁️", "選球高手",   f"上壘率+{max(5,(eye-65)//4)}%"),
            (con, "🎯", "精準打擊",   f"打擊率+{max(5,(con-65)//4)}%"),
        ]
        candidates.sort(reverse=True, key=lambda x: x[0])
        for _, icon, name, desc in candidates[:2]:
            skills.append({"i": icon, "n": name, "d": desc})

    skills.append({"i": flag, "n": nat, "d": "+5%"})
    return skills


# ── story overrides ───────────────────────────────────────────────────────────
# Keys: (name_en, year:int) for year-specific, or name_en for cross-year fallback
# Stories in Traditional Chinese, 1–3 sentences, factual only.

STORY_OVERRIDES: dict = {
    ("C.C. Lee",          2009): "當時效力克里夫蘭印地安人體系的右投，2009 WBC 擔任先發，僅投 0.1 局便退場。",
    ("Kuo-Ching Kao",     2009): "統一獅右打一壘手，2009 WBC 代表台灣出賽 2 場、5 個打數。",
    ("Wu-Hsiung Pan",     2009): "統一獅左打外野手，2009 WBC 出賽 2 場，4 打數敲出 2 支安打並選到 2 次保送。",
    # ══════════════════════════════════════════════════════════════════
    # 🇹🇼 台灣（2006 / 2013 / 2017 / 2023 / 2026 全面考據修訂）
    # ══════════════════════════════════════════════════════════════════

    # ── 🇹🇼 2006 ──────────────────────────────────────────────────────
    ("Fong-Ming Chen",    2006): "2006 首屆 WBC 台灣主力捕手，當時效力中職 La New 熊；本屆 3 戰繳出 .333 打擊率、.500 上壘率，以穩健配球與引導功力扛起國家隊本壘重任。",
    ("Chun-Chang Yeh",    2006): "中職史上首位出賽破千場的鐵捕，當時效力興農牛；2006 首屆 WBC 擔任中華隊資深捕手，生涯橫跨雅典、北京兩屆奧運，為台灣近代最具代表性的捕手指揮官之一。",
    ("Yung-Chi Chen",     2006): "<hl>中華隊 WBC 史上首轟滿貫砲</hl> 當時效力水手高階 1A 的三壘重砲，2006 首屆 WBC 對中國轟出隊史首支滿貫全壘打，全屆 .357 打擊率、5 打點與 1.143 OPS；返台後成為統一獅隊史全壘打核心。",
    ("Chin-Lung Hu",      2006): "<hl>道奇未來之星・2006 隊內打擊尖兵</hl> 當時效力道奇高階 1A 的守備型游擊新星，首屆 WBC 3 戰敲出 5 安、.417 打擊率與 1.000 OPS；2007 年奪未來之星明星賽 MVP 並登上大聯盟，代打首安即為台灣野手 MLB 首轟。",
    ("Chih-Sheng Lin",    2006): "當時效力 La New 熊的強打內野手，初登 2006 首屆 WBC 舞台；生涯縱橫中職逾二十載，2023 年成為中職史上首位達成 300 轟里程碑的全壘打紀錄保持人。",
    ("Chang-Ming Cheng",  2006): "效力中信鯨的守備名將，中職多次游擊金手套得主；2006 首屆 WBC 披上中華隊戰袍，3 場出賽貢獻 1 分打點，以紮實中線防守穩固內野防區。",
    ("Chia-Hao Chang",    2006): "效力興農牛的左打快腿，曾締造中職生涯最多三壘安打紀錄；2006 首屆 WBC 入選中華隊名單，退役後轉任職棒守備與跑壘指導教練。",
    ("Dai-Kang Yang",     2006): "以 19 歲高中畢業生之姿獲北海道日本火腿鬥士首輪指名加盟，2006 首屆 WBC 即越級入選中華隊累積大賽歷練；日後旅日出賽逾 1,300 場、敲出 105 轟並奪金手套與盜壘王。",
    ("Shen Yang",         2006): "統一獅主力左打二壘手，2005 年包辦中職安打王與盜壘王，憑藉優異擊球技巧與腳程入選 2006 首屆 WBC 台灣代表隊。",
    ("Tai-Shan Chang",    2006): "「森林王子」張泰山，當時效力興農牛，2006 首屆 WBC 扛起中心指定打擊重任；中職 20 年生涯累積 2,134 支安打與 289 支全壘打，為台灣職棒最具代表性的重砲傳奇之一。",
    ("Chien-Ming Chang",  2006): "「火哥」張建銘，當時效力興農牛的左打外野好手，2006 首屆 WBC 3 戰繳出 .364 打擊率與 .917 OPS；以雷射肩外野助殺與多座金手套聞名中職。",
    ("Chia-Hsien Hseih",  2006): "「阿醜」謝佳賢，誠泰眼鏡蛇當家左打重砲，2006 首屆 WBC 3 戰敲出 .429 打擊率、.929 OPS 展現頂尖打擊火力；兩聯盟合計轟破 200 支全壘打。",
    ("Wei-Chu Lin",       2006): "效力日職阪神虎的左打強棒，2006 首屆 WBC 3 戰敲出 3 安；2007 年於日職單季轟出 15 發全壘打，為當時旅日台灣野手的指標人物。",
    ("Chih-Yao Chan",     2006): "當時就讀體院即入選 2006 首屆 WBC 的外野新星，2 戰敲出 1 安 1 打點；加盟中職後五度奪下外野金手套，以遼闊守備範圍與飛撲美技聞名。",
    ("Lung-Yi Huang",     2006): "效力 La New 熊的外野快腿，以腳程與外野覆蓋範圍見長，入選 2006 首屆 WBC 擔任中華隊外野輪替戰力。",
    ("Chien-Ming Chiang", 2006): "當時旅日效力讀賣巨人的年輕右投，入選 2006 首屆 WBC 後援登板 2 局；同年於日職一軍繳出防禦率 1.81 的驚豔表現，一度成為巨人隊備受矚目的先發新星。",
    ("Wei-Ming Chu",      2006): "效力中信鯨的右投後援，2006 首屆 WBC 登板 2 場主投 2.2 局無失分送出 3 次三振，展現壓制國際強打的牛棚本色。",
    ("Wei-Lun Pan",       2006): "<hl>嘟嘟・中職史上 149 勝王牌</hl> 2006 首屆 WBC 先發對中國主投 4 局無失分飆出 5 K 奪勝；中職生涯效力統一獅 22 季累積 149 勝與跨季 21 連勝本土紀錄，2024 年於台北大巨蛋榮耀引退。",
    ("En-Yu Lin",         2006): "<hl>首屆 WBC 開幕第一球紀念</hl> 2006 首屆 WBC 對韓國首戰主投 3.2 局僅失 1 分送出 4 K，該戰開賽第一球獲美國棒球名人堂典藏；同年勇奪中職勝投、三振、防禦率投手三冠王並赴日加盟樂天金鷲。",
    ("Po-Hsuan Keng",     2006): "當時效力多倫多藍鳥 1A 的旅美右投，2006 首屆 WBC 後援登板 2 場主投 3 局無失分，憑精準控球穩住中華隊牛棚戰線。",
    ("Chu-Chien Hsu",     2006): "誠泰眼鏡蛇火球先發，青棒時期即飆破 151 公里速球並於 1999 洲際盃壓制古巴；2006 首屆 WBC 肩負中華隊先發輪值重任。",
    ("Wen-Hsiung Hsu",    2006): "效力 La New 熊的本土右投，以獨特投球節奏著稱，2006 年隨中華隊出征首屆 WBC 並於同年亞洲職棒大賽主投 6 局僅失 1 分表現亮眼。",
    ("Kevin Huang",       2006): "曾獲波士頓紅襪簽約旅美的速球右投，返台效力 La New 熊後成為主力後援，入選 2006 首屆 WBC 中華隊牛棚名單。",
    ("Hung-Chih Kuo",     2006): "<hl>不死鳥・台灣首位 MLB 明星賽球員</hl> 效力洛杉磯道奇的火球左投，2006 首屆 WBC 兩度後援 1.2 局飆出 3 K；歷經多次手肘手術重生，2010 年以 1.20 ERA 締造道奇隊史單季最低紀錄並入選大聯盟明星賽。",
    ("Ying-Chieh Lin",    2006): "「三毛」林英傑，當時旅日效力東北樂天金鷲的強投左腕，2004 年囊括中職三振王與防禦率王，2006 首屆 WBC 兩度登板支援中華隊牛棚。",
    ("Ying-Feng Tsai",    2006): "La New 熊主力右投，2006 首屆 WBC 後援主投 2.2 局僅失 1 分（ERA 3.38），為首屆中華隊牛棚穩住中段局數。",
    ("Sung-Wei Tseng",    2006): "2006 首屆 WBC 中華隊陣中唯一業餘大專投手，憑剛猛速球獲克里夫蘭印地安人簽約加盟；返台後兩度克服投球失憶症重返中職一軍，展現永不放棄的職棒精神。",
    ("Chien-Fu Yang",     2006): "「滑球王子」陽建福，效力興農牛的王牌右投，2006 首屆 WBC 後援 1 局無失分飆 2 K；2004 年以 15 勝、1.77 ERA 奪總冠軍，國際賽多次扛下對強敵重任。",
    ("Yao-Hsun Yang",     2006): "旅日效力福岡軟銀鷹的左投好手（陽岱鋼胞兄），2006 首屆 WBC 披上國家隊戰袍登板，生涯後期返台更以投打轉型外野手寫下職棒奇譚。",

    # ── 🇹🇼 2013 ──────────────────────────────────────────────────────
    ("Hung-Yu Lin",       2013): "「小胖」林泓育，Lamigo 桃猿攻擊核心捕手，2013 WBC 5 戰繳出 .333 打擊率、.899 OPS；2011 年榮獲中職年度 MVP，生涯累積逾 200 轟，是桃猿王朝最具威懾力的中心強打。",
    ("Chih-Kang Kao",     2013): "「護國神捕」高志綱，統一獅招牌鐵捕，2013 WBC 4 戰打出 .364 打擊率並與王建民等投手默契配合；中職生涯達成千場捕手出賽里程碑，退休後轉任首席教練持續貢獻台灣棒球。",
    ("Cheng-Min Peng",    2013): "<hl>鐵血隊長・洲際肉身擋球</hl> 2013 WBC 扛起中華隊長重任，首戰對澳洲以一壘肉身擋下強襲滾地球並轟出大會首發反方向全壘打，全屆 .313 打擊率、.950 OPS 帶領台灣首闖八強。",
    ("Yen-Wen Kuo",       2013): "曾旅美效力辛辛那提紅人小聯盟、返台成為 Lamigo 桃猿王朝主力二壘手，2013 WBC 5 戰全勤繳出 .286 打擊率，以穩定攻守串聯中華隊中線打線。",
    ("Chih-Sheng Lin",    2013): "「大師兄」林智勝，當時效力 Lamigo 桃猿，2013 WBC 鎮守游擊重任 5 戰先發並貢獻關鍵打點；生涯締造中職史上首位 300 轟紀錄，為台灣最具影響力的重砲之一。",
    ("Yung-Chi Chen",     2013): "「台灣轟炸機」陳鏞基，統一獅當家三壘手，繼 2006 首屆滿貫砲後於 2013 WBC 再度扛起熱角重任，以豐富國際賽與旅美資歷穩定中華隊攻守節奏。",
    ("Chiang-Ho Chen",    2013): "「紅龜」陳江和，兄弟象內野守備大師，多次奪下中職二壘金手套，2013 WBC 擔任中華隊後半段關鍵守備組，以滴水不漏的防守守護領先優勢。",
    ("Han Lin",           2013): "合作金庫業餘強棒，2011 年世界港口賽以 .538 打擊率包辦打擊王與大會 MVP，2013 WBC 以業餘國手身份入選中華隊並支援內野替補。",
    ("Chien-Ming Chang",  2013): "「火哥」張建銘，效力義大犀牛的外野大將，2013 WBC 4 戰狂掃 .357 打擊率（14 打數 5 安打）並展現招牌雷射肩外野守備，堪稱大賽型打者典範。",
    ("Dai-Kang Yang",     2013): "<hl>2013 WBC B 組 MVP</hl> 效力北海道日本火腿鬥士的攻守跑全能球星，2013 WBC 預賽關鍵轟炸助中華隊以分組第一晉級東京八強並榮膺 B 組 MVP；同年於日職奪下 47 盜盜壘王與外野金手套。",
    ("Che-Hsuan Lin",     2013): "「釣蝦」林哲瑄，2012 年登上波士頓紅襪成為第八位台灣大聯盟球員，2013 WBC 轉戰太空人 3A 期間披國家隊戰袍鎮守中外野；返台後奪 2016 台灣大賽 MVP 並締造中職外野金手套四連霸。",
    ("Szu-Chi Chou",      2013): "<hl>東京巨蛋抗日超前安打</hl> 兄弟象主力左打，2013 WBC 八強賽於東京巨蛋八局下面對日本王牌田中將大敲出超前安打點燃全場，全屆貢獻 3 分打點；中職生涯累積 1,804 支安打。",
    ("Cheng-Wei Chang",   2013): "「花花」張正偉，兄弟象左打安打機器與中職多屆安打王、金手套得主，2013 WBC 擔任中華隊外野與指定打擊替補戰力。",
    ("Yi-Chuan Lin",      2013): "「神全」林益全，義大犀牛當家強打，2013 WBC 出賽 3 場、4 打數敲出 1 安；2009 年新人球季即包辦中職新人王與年度 MVP，生涯手握聯盟最多 3 座年度 MVP 並於 2024 年成為中職史上第三位 2,000 安打俱樂部成員。",
    ("Chien-Ming Wang",   2013): "<hl>12 局 0 失分・王牌歸來</hl> 2013 WBC 以無約之身毅然扛起中華隊頭號先發，預賽對澳洲 6 局無失分奪勝、八強東京巨蛋對日本再投 6 局無失分，兩戰 12 局防禦率 0.00 感動全台灣。",
    ("Wei-Lun Pan",       2013): "<hl>對荷蘭 4.2 局無失分神救援</hl> 統一獅傳奇右投，2013 WBC 預賽對荷蘭臨危受命接替王躍霖，長中繼 4.2 局無失分穩住戰局奪勝，全屆 5.1 局防禦率 0.00，成為中華隊晉級八強幕後大功臣。",
    ("Hung-Chih Kuo",     2013): "曾創道奇單季 1.20 ERA 紀錄與入選大聯盟明星賽的火球左腕，2013 WBC 4 度登板燃燒手臂飆出 4 次三振，以豐富 MLB 大賽經驗坐鎮中華隊牛棚後段。",
    ("Hung-Wen Chen",     2013): "「小飛刀」陳鴻文，兄弟象剛猛右投，2013 WBC 扛起中華隊終結者重任並收下救援成功；中職生涯達成百救援里程碑，連三屆經典賽（2009、2013、2017）為台灣把關最後防線。",
    ("Ching-Ming Wang",   2013): "統一獅主力後援右投，2011 年台灣大賽狂拿 3 勝勇奪總冠軍賽 MVP；2013 WBC 登板 3 場主投 3.2 局無失分（ERA 0.00），穩健化解多場危機。",
    ("Ching-Lung Lo",     2013): "曾旅美效力洛磯小聯盟的長人右投、返台加盟統一獅，2013 WBC 登板 2 場含 1 場先發主投 4.2 局、防禦率 3.86 送出 3 K，扛起對荷蘭與古巴輪值吃局重任。",
    ("Yu-Ching Lin",      2013): "兄弟象首輪選秀先發右投，2013 WBC 資格賽投出 4 局 5 K 精彩封關助台灣挺進會內賽，會內賽再登板 2.1 局支援牛棚。",
    ("Yi-Hao Lin",        2013): "當時旅日效力讀賣巨人的速球右投，高中即飆破 149 公里火球，2013 WBC 登板 0.2 局無失分，為中華隊牛棚注入壓制右打的剛猛戰力。",
    ("Jen-Ho Tseng",      2013): "2013 WBC 中華隊最年輕成員（當時就讀三民高中），年僅 18 歲即奪下賽事勝投；同年獲芝加哥小熊以百萬美元簽約並於 2017 年登上 MLB 大聯盟。",
    ("I-Cheng Wang",      2013): "「姊姊」王溢正，2013 WBC 時旅日效力橫濱 DeNA 海灣之星；返台加盟 Lamigo 桃猿後成為總冠軍賽常勝王牌，率領桃猿勇奪多座中職總冠軍。",
    ("Yao-Lin Wang",      2013): "當時旅美效力芝加哥小熊 1A 的速球右投（王維中胞兄），2013 WBC 預賽先發對荷蘭飆出 3 K，返台後在中職轉任主力中繼並隨隊奪冠。",
    ("Yao-Hsun Yang",     2013): "福岡軟銀鷹旅日左投，2013 WBC 預賽對韓國投到手指破皮血染球褲仍咬牙奮戰，浴血拚戰的畫面成為台灣球迷永難忘懷的經典一幕。",

    # ── 🇹🇼 2017 ──────────────────────────────────────────────────────
    ("Kun-Sheng Lin",     2017): "<hl>2017 台灣打擊王 .571</hl> 富邦悍將主力鐵捕（歷經興農牛、義大犀牛至富邦），2017 WBC 2 戰 7 打數狂敲 4 安、繳出 .571 打擊率與 1.196 OPS，攻守俱佳扛起本壘大關。",
    ("Ta-Hung Cheng",     2017): "中信兄弟左打資深捕手，曾四度入選中職最佳九人捕手，2017 WBC 出賽敲出 1 安並繳出 .833 OPS，以老將經驗輔助中華隊投手群。",
    ("Chih-Hsien Chiang", 2017): "曾旅美效力紅襪與水手體系、返台加盟中信兄弟的重砲左打，2017 WBC 3 戰敲出 5 安、.357 打擊率與 .900 OPS，展現強大長打威脅。",
    ("Yi-Chuan Lin",      2017): "「神全」林益全，富邦悍將中心一壘手，2017 WBC 3 戰貢獻 3 分打點、.812 OPS；繼 2009、2013 年後第三度入選經典賽中華隊，生涯累積 3 座中職年度 MVP 與逾 2,000 支安打。",
    ("Yung-Chi Chen",     2017): "統一獅看板內野手，生涯第三度（2006、2013、2017）披上經典賽國家隊戰袍，2017 WBC 鎮守游擊並貢獻 2 分打點，堪稱跨世代中華隊中流砥柱。",
    ("Chi-Hung Hsu",      2017): "中信兄弟左打重砲一三壘手，2015 年榮膺中職新人王，2017 WBC 披上國家隊戰袍擔任內野長打替補戰力。",
    ("Chih-Hsiang Lin",   2017): "統一獅主力二壘手，曾兩度奪下中職二壘金手套，2017 WBC 上場打擊繳出 1 打數 1 安打、OPS 2.000 的精準表現。",
    ("Sheng-Wei Wang",    2017): "「王拔」王勝偉，中信兄弟傳奇游擊手，生涯狂掃 9 座中職游擊金手套與 4 度盜壘王，2017 WBC 擔任中華隊關鍵守備與代跑王牌。",
    ("Chih-Sheng Lin",    2017): "「大師兄」林智勝，中信兄弟重砲強打，第三度代表台灣出戰 WBC（2006、2013、2017），本屆敲回 3 分打點；日後達成中職史無前例的 300 轟紀錄。",
    ("Chih-Hao Chang",    2017): "<hl>2017 火力核心・.400 / 5 打點</hl> 中信兄弟左打外野重砲，2017 WBC 3 戰狂敲 6 安、轟出 1 發全壘打與 5 分打點、OPS 高達 1.067，為該屆台灣最具爆發力的攻擊箭頭。",
    ("Che-Hsuan Lin",     2017): "「釣蝦」林哲瑄，富邦悍將隊長與中職外野金手套四連霸名將，2017 WBC 轟出 1 發全壘打、貢獻 2 分打點與 .885 OPS，並以大聯盟級守備坐鎮中外野。",
    ("Chin-Lung Hu",      2017): "曾為台灣首位 MLB 開轟野手、返台效力義大／富邦締造中職最快千安紀錄的打擊機器，2017 WBC 擔任開路先鋒與指定打擊，3 戰 5 安、.313 打擊率與 3 打點。",
    ("Kuo Hui Lo",        2017): "「棒球情人」高國輝，富邦悍將傳奇重砲，曾締造中職史無前例的全壘打王三連霸（2014–2016、單季 39 轟紀錄），2017 WBC 3 戰敲出 4 安扛起外野長打火力。",
    ("Chen-Hua Lin",      2017): "「阿樂」林晨樺，富邦悍將下勾右投，2013 年曾奪中職勝投王（15 勝）；2017 WBC 兩度登板後援 2.1 局無失分（ERA 0.00），以獨特低肩出手有效擾亂各國打者。",
    ("Shao-Ching Chiang", 2017): "當時旅美效力克里夫蘭印地安人 1A 的剛猛右投，2017 WBC 對荷蘭長中繼 4.1 局僅失 1 分（ERA 2.08）展現超齡壓制力，一戰打響國際賽王牌名號。",
    ("Hung-Wen Chen",     2017): "中信兄弟終結者，連三屆出戰 WBC 的中華隊鐵牛，生涯達成中職百救援里程碑，2017 WBC 兩度登板肩負後段局數守成重任。",
    ("Sheng-Hsiung Huang",2017): "富邦悍將火球左投，2014 年奪下中職三振王，2017 WBC 登板後援 1.1 局無失分狂飆 3 次三振，展現壓倒性的左投三振威力。",
    ("Fu-Te Ni",          2017): "「土地公」倪福德，台灣首位從中職直升大聯盟（底特律老虎）的左投，2017 WBC 效力富邦悍將期間披上中華隊戰袍，以豐富 MLB 經驗協助牛棚對戰左打。",
    ("Ming-Chin Tsai",    2017): "富邦悍將資深右投，克服手肘韌帶置換手術重返投手丘，2017 WBC 兩度後援登板吃下 3 局，為中華隊牛棚扛下中繼任務。",
    ("Ching-Ming Wang",   2017): "統一獅牛棚鐵臂，2011 年台灣大賽 MVP，繼 2013 年無失分後於 2017 WBC 再度繳出 1.2 局無失分飆 3 K 的完美壓制，連兩屆經典賽防禦率維持 0.00。",
    ("Wei-Lun Pan",       2017): "統一獅 149 勝傳奇王牌，生涯第三度（2006、2013、2017）代表台灣出征 WBC，以身作則領銜投手群完成世代傳承。",
    ("Chia-Hao Sung",     2017): "旅日效力東北樂天金鷲的剛猛右投，2017 WBC 扛起對荷蘭先發重任並累積高強度國際賽歷練，日後成為 NPB 一軍主力佈局投手與中華隊終結者。",
    ("Chun-Lin Kuo",      2017): "當時旅日效力埼玉西武獅的右投好手，曾於 2015 年 12 強賽展現宰制力，2017 WBC 肩負首戰對以色列先發重任並飆出 2 K。",
    ("Kuan-Yu Chen",      2017): "「陳陳大丈夫」陳冠宇，當時旅日效力千葉羅德海洋的左投，2017 WBC 出賽 2 場主投 4 局狂飆 8 次三振（K/9 高達 18.0），三振威力驚人。",
    ("Kuo-Hua Lo",        2017): "曾旅美雙城體系、2017 年效力日本獨立聯盟高知鬥犬的右投，於 2017 WBC 入選中華隊並後援主投 2 局，之後返台加盟中職富邦悍將。",

    # ── 🇹🇼 2023 ──────────────────────────────────────────────────────
    ("Kungkuan Giljegiljaw", 2023): "<hl>對義大利三分重砲・味全重砲鐵捕</hl> 味全龍當家強打捕手，2023 WBC 預賽對義大利轟出拉開比數的三分全壘打點燃台中洲際棒球場，4 戰繳出 .333 打擊率、1.096 OPS 展現中職全壘打王本色。",
    ("Yu-Chieh Kao",      2023): "中信兄弟主力鐵捕，2019 年 12 強賽對韓國敲出關鍵二壘安打成名，2023 WBC 擔任中華隊捕手輪替並以精準阻殺見長。",
    ("Dai-An Lin",        2023): "統一獅金手套捕手，以穩定接捕與配球引導聞名中職，2023 WBC 入選中華隊強化本壘防守深度。",
    ("Yu Chang",          2023): "<hl>國防部長・2023 WBC A 組 MVP</hl> 當時效力波士頓紅襪的大聯盟內野手，2023 WBC 預賽對義大利轟追平兩分砲、對荷蘭再炸滿貫砲，4 戰狂掃 .438 打擊率、2 轟、8 打點與 1.438 OPS 榮膺 A 組 MVP，敬禮手勢紅遍全台。",
    ("Li Lin",            2023): "<hl>中職打擊三冠王・2023 打擊率 .467</hl> 樂天桃猿當家重砲，2022 年奪中職年度 MVP 與打擊三冠王；2023 WBC 4 戰 15 打數敲出 7 安、.467 打擊率與 1.062 OPS，為台灣最穩定的安打製造機。",
    ("Nien-Ting Wu",      2023): "當時效力日職埼玉西武獅的「得點圈之鬼」，2023 WBC 4 戰繳出 .333 打擊率、1 轟與 .977 OPS，對巴拿馬轟出關鍵兩分砲展現旅日七年磨練的選球與纏鬥功力。",
    ("Tsung-Che Cheng",   2023): "旅美效力匹茲堡海盜體系的左打內野快腿，2023 WBC 擔任中華隊核彈頭，4 戰敲出 5 安、.333 打擊率、3 打點與 .879 OPS，以優異選球與守備範圍驚豔全台。",
    ("Kun-Yu Chiang",     2023): "「小可愛」江坤宇，中信兄弟當家游擊手與中職金手套六連霸守備神獸，2023 WBC 4 戰敲出 .333 打擊率並多次上演五星級游擊美技，鎖死對手內野穿越球。",
    ("Tzu-Wei Lin",       2023): "曾效力波士頓紅襪與明尼蘇達雙城的 MLB 工具人，2023 WBC 效力美國獨立聯盟長島鴨期間批國家隊戰袍，對義大利轟出首局陽春砲吹響反攻號角。",
    ("Kuo-Chen Fan",      2023): "富邦悍將隊長與中職一壘金手套暨最佳九人得主，2023 WBC 上陣 2 場敲出關鍵安打與打點（.500 打擊率、1.000 OPS），展現扎實一壘攻守本色。",
    ("Wei-Chen Wang",     2023): "中信兄弟隊長，多次奪下中職三壘金手套與盜壘王，2023 WBC 擔任中華隊隊長並於出賽時穩定敲安，以冷靜領導力串聯全隊士氣。",
    ("Chieh-Hsien Chen",  2023): "<hl>台灣隊長・2024 世界 12 強賽 MVP</hl> 統一獅看板中外野手與金手套常客，2023 WBC 4 戰繳出 .357 打擊率、1.081 OPS；2024 年更率領台灣勇奪世界棒球 12 強賽隊史首冠並包辦大會 MVP 與打擊王。",
    ("Po-Jung Wang",      2023): "「台灣大王」王柏融，2016 年以 .414 打擊率寫下中職四割男神話並於 2017 年奪四冠王；2023 WBC 效力日本火腿期間代表台灣出戰並貢獻打點，日後返台加盟台鋼雄鷹。",
    ("Chen-Wei Chen",     2023): "「光速神威」陳晨威，樂天桃猿快腿外野手與多屆中職盜壘王，2023 WBC 3 戰出賽展現壘間破壞力與外野機動性，2024 年 12 強賽更轟出滿貫砲寫下代表作。",
    ("Chin Cheng",        2023): "樂天桃猿攻守均衡的右打外野手，2023 WBC 出賽 3 場繳出 .333 打擊率，以穩定選球與外野防守稱職扮演板凳奇兵。",
    ("Tien-Hsin Kuo",     2023): "「天哥」郭天信，味全龍外野金手套得主，以飛撲美技與超廣守備範圍聞名中職，2023 WBC 入選中華隊外野防守陣容。",
    ("Chia-Hao Sung",     2023): "<hl>樂天守護神・2023 單屆 2 救援</hl> 旅日東北樂天金鷲牛棚大將，2023 WBC 扛下中華隊終結者重任，3 度登板收下 2 次救援成功（ERA 2.45），助台灣連克義大利與荷蘭。",
    ("Che-Yuan Wu",       2023): "<hl>抗荷奇兵・4.1 局無失分鎖死荷蘭</hl> 中信兄弟右投奇兵，2023 WBC 壓軸遞補入隊，預賽對荷蘭長中繼 4.1 局無失分完美鎖死大聯盟級打線，全屆 6.1 局防禦率僅 1.42 一戰成名。",
    ("Yen-Ching Lu",      2023): "曾旅日效力阪神虎、返台成為中信兄弟主力終結者的左投，2023 WBC 對義大利中繼 2 局無失分飆 2 K 奪下關鍵勝投，穩住中華隊逆轉契機。",
    ("Wei-Chung Wang",    2023): "曾登上 MLB 釀酒人與運動家、返台加盟味全龍的狀元左投，2023 WBC 登板 3 局飆出 5 次三振，以多元變化球應戰各國強打。",
    ("Yu-Hsun Chen",      2023): "「鄉長」陳禹勳，樂天桃猿資深救援王與中職生涯百救援名將，2023 WBC 登板 2 場主投 2 局無失分（ERA 0.00），以豐富經驗拆彈過關。",
    ("Tzu-Peng Huang",    2023): "「老虎」黃子鵬，樂天桃猿低肩側投王牌與 2022 年中職防禦率王，2023 WBC 對荷蘭先發 2.2 局拿下勝投，以詭譎出手角度迷惑打者。",
    ("Kuan-Yu Chen",      2023): "旅日效力橫濱 DeNA 與千葉羅德合計逾十年、返台加盟樂天桃猿的資深左投，2023 WBC 登板 3 場飆出 4 K，連多屆國際賽擔任中華隊最可靠的左投牛棚。",
    ("Shao-Ching Chiang", 2023): "曾旅美印地安人 3A、返台為富邦悍將選秀狀元的剛猛先發，繼 2017 WBC 亮眼長中繼後於 2023 WBC 再度出賽 2 場主投 4 局扛起輪值任務。",
    ("Shih-Peng Chen",    2023): "富邦悍將本土先發左投，中職穩定輪值主力，2023 WBC 扛下預賽關鍵先發重任並累積世界級大賽經驗。",
    ("C.C. Lee",          2023): "「小李飛刀」李振昌，曾登上 MLB 克里夫蘭印地安人與旅日西武獅、返台為中信兄弟招牌終結者，2023 WBC 側投火球 1.2 局飆出 3 K。",
    ("Kai-Wei Teng",      2023): "旅美效力舊金山巨人體系的速球右投，2023 WBC 以小聯盟頂尖三振潛力入選中華隊牛棚，2024 年成功登上 MLB 大聯盟完成初登板。",
    ("Jyun-Yue Tseng",    2023): "「曾峻岳」富邦悍將火球終結者，2021 年奪中職新人王，2023 WBC 年僅 21 歲登板 1 局即飆出 3 次三振，日後於 2026 WBC 蛻變為中華隊關門王牌。",
    ("Kuan-Wei Chen",     2023): "味全龍強投後援（名投陳威成之子），2022 年勇奪中職新人王並助味全龍奪冠，2023 WBC 兩度登板支援中華隊中繼戰線。",
    ("Chih-Wei Hu",       2023): "曾登上 MLB 坦帕灣光芒的剛猛右投，返台加盟統一獅成為主力先發，2023 WBC 扛下中華隊首戰先發重任。",

    # ── 🇹🇼 2026 ──────────────────────────────────────────────────────
    ("Lyle Lin",          2026): "<hl>配球魔術師・2024 12 強冠軍捕手</hl> 台灣首位透過美職選秀加盟的旅美捕手（曾效力響尾蛇體系），2024 年 12 強賽以頂級引導與配球助台灣奪冠成名；2026 WBC 全勤蹲捕 4 場，穩健指揮新生代火球投手群。",
    ("Shao-Hung Chiang",  2026): "味全龍主力鐵捕，以精準擋球與紮實配球助龍隊重返總冠軍榮耀，2026 WBC 出賽 4 場支援中華隊捕手防線。",
    ("Kungkuan Giljegiljaw", 2026): "味全龍連霸全壘打王，繼 2023 WBC 對義大利炸裂三分砲後於 2026 WBC 轉任指定打擊全勤出賽 4 場，以長打威懾力坐鎮中心棒次。",
    ("Tsung-Che Cheng",   2026): "<hl>2026 抗韓關鍵陽春砲・OPS 1.238</hl> 效力波士頓紅襪的旅美大聯盟內野手，2026 WBC 4 戰繳出 .333 打擊率、5 保送與 1.238 OPS，對韓國六局轟出關鍵陽春砲助台灣締造 WBC 隊史首勝韓國壯舉。",
    ("Yu Chang",          2026): "<hl>連兩屆 WBC 火力核心・.400 / 1.038 OPS</hl> 返台加盟富邦悍將的選秀狀元，2026 WBC 轉守三壘持續爆發，4 戰敲出 6 安、.400 打擊率、5 打點並於對韓國之戰開轟，率台灣完成歷史性勝韓一役。",
    ("Cheng-Yu Chang",    2026): "味全龍內野主力，2024 年 12 強賽冠軍隊成員，2026 WBC 入選中華隊支援三壘與內野機動調度。",
    ("Kun-Yu Chiang",     2026): "中信兄弟游擊防線神獸與中職金手套六連霸得主，連兩屆（2023、2026）扛起中華隊先發游擊大任，2026 WBC 貢獻 2 分打點並屢獻銅牆鐵壁守備。",
    ("Tzu-Wei Lin",       2026): "樂天桃猿多守位好手，具豐富 MLB 波士頓紅襪大聯盟資歷，2026 WBC 再度披國家隊戰袍提供二壘與內外野全方位戰力。",
    ("Nien-Ting Wu",      2026): "旅日七年效力西武獅後返台以榜眼加盟台鋼雄鷹，2026 WBC 鎮守一壘 4 戰全勤敲出 2 安，展現老練選球與穩定內野防守。",
    ("Stuart Fairchild",  2026): "<hl>費寶炸裂・滿貫砲＋抗韓致勝兩分砲</hl> 憑台裔血統首度披上中華隊戰袍的守護者體系中外野手，2026 WBC 對捷克轟出滿貫全壘打、對韓國再轟超前兩分砲，4 戰 2 轟、6 打點與 1.188 OPS 徹底征服台灣球迷。",
    ("Chen-Wei Chen",     2026): "樂天桃猿快腿外野手與 2024 12 強賽冠軍功臣，2026 WBC 4 戰全勤敲出 3 安貢獻 3 分打點，以高速推進與長打能力活絡中華隊攻勢。",
    ("Chieh-Hsien Chen",  2026): "<hl>台灣隊長・2024 世界 12 強賽 MVP</hl> 統一獅招牌球星與中職外野金手套常客，2024 年率領台灣奪下世界棒球 12 強賽隊史首冠並包辦 MVP；2026 WBC 持續以隊長精神凝聚中華隊士氣。",
    ("An-Ko Lin",         2026): "2020 年中職新人王兼全壘打王、打點王重砲左打，旅日加盟埼玉西武獅後於 2026 WBC 扛起中華隊右外野中心長打角色。",
    ("Cheng-Hui Sung",    2026): "中信兄弟新生代五工具外野手，以雷射肩臂力與驚人速度著稱，2026 WBC 對韓國九局下穩穩接殺最後一個飛球，為台灣鎖定 WBC 隊史首勝韓國的歷史勝利。",
    ("Jyun-Yue Tseng",    2026): "<hl>抗韓守護神・2.0 局 0 失分關門</hl> 富邦悍將火球終結者，2026 WBC 兩度登板主投 2 局無失分送出 2 K，並於對韓國 5:4 驚險一役九局下霸氣關門拿下救援成功。",
    ("Yu-Min Lin",        2026): "<hl>響尾蛇頂級左投・2024 12 強王牌</hl> 旅美亞利桑那響尾蛇 3A 王牌左投，2024 年 12 強賽冠軍戰對日本先發封鎖一戰封神；2026 WBC 登板 2.1 局無失分飆 3 K，再度展現頂級大心臟。",
    ("Chen Zhong-Ao Zhuang", 2026): "<hl>2.2 局 0 失分 4 K 奪勝</hl> 旅美效力運動家 2A 的剛猛右投，2026 WBC 先發主投 2.2 局無失分飆出 4 次三振勇奪勝投，展現直逼大聯盟的速球壓制力。",
    ("Jo-Hsi Hsu",        2026): "<hl>龍之子・4 局 0 失分完美先發</hl> 曾獲 2023 年台灣大賽 MVP、轉戰日職福岡軟銀鷹的火球王牌，2026 WBC 先發主投 4 局無失分飆出 3 K，以超過 155 公里速球與犀利變速球震懾國際打者。",
    ("Ruei-Yang Gu Lin",  2026): "<hl>2024 中職年度 MVP・火腿王牌右投</hl> 2024 年以 1.66 ERA 成為中職 18 年來首位本土先發年度 MVP，旋即旅日加盟北海道日本火腿鬥士並繳出完封勝；2026 WBC 先發 4 局僅失 1 分（ERA 2.25）穩健壓制。",
    ("Wei-En Lin",        2026): "旅美效力運動家 2A 的新生代左投大物，2026 WBC 登板 2.1 局狂飆 4 次三振，展現凌厲揮空率與極高未來潛力。",
    ("Jun-Wei Zhang",     2026): "旅日加盟福岡軟銀鷹的年輕火球右投，2026 WBC 登板後援 2.2 局無失分（ERA 0.00），以超齡沉穩表現驚豔全台球迷。",
    ("Yi-Lei Sun",        2026): "旅日效力北海道日本火腿鬥士的新世代強投，以 155 公里以上火球與大心臟聞名，2026 WBC 兩度登板 2.1 局飆出 3 K 守住中段局數。",
    ("Yi Chang",          2026): "2019、2024 兩屆 12 強賽「勝投王」國際賽英雄，返台加盟富邦悍將；2026 WBC 兩度登板奪下 1 勝，延續披上國家隊戰袍必建功的傳奇體質。",
    ("Kuan-Yu Chen",      2026): "橫跨十餘年日職與中職資歷的樂天桃猿左投老將，2024 年 12 強冠軍班底，2026 WBC 以陣中最資深投手身份傳承國際賽經驗。",
    ("Po-Yu Chen",        2026): "旅美效力匹茲堡海盜 3A 的潛力先發右投，2026 WBC 登板 1 局飆出 2 次三振，展現美職體系養成的高轉速球威。",
    ("Hao-Chun Cheng",    2026): "「美美」鄭浩均，曾旅美道奇體系、2023 年奪中職新人王的中信兄弟火球右投，2026 WBC 扛起先發登板任務並飆出 2 K。",
    ("Chih-Wei Hu",       2026): "具 MLB 光芒資歷的統一獅右投，連續代表台灣出征 2023 與 2026 兩屆 WBC，以豐富職業經驗支援中華隊投手陣容。",
    ("Kai-Wei Lin",       2026): "味全龍主力牛棚右投，2024 年 12 強賽冠軍戰九局下關門再見雙殺英雄；2026 WBC 兩度後援合計 1.2 局無失分（ERA 0.00），大賽心臟無可挑剔。",
    ("Shih-Hsiang Lin",   2026): "台鋼雄鷹新生代強力後援右投，2026 WBC 兩度登板合計 1.1 局無失分（ERA 0.00），冷靜化解對手反攻氣勢。",
    ("Tzu-Chen Sha",      2026): "旅美效力運動家高階 1A 的高大右投（身高逾 190 公分），以優異延伸角度與速球條件入選 2026 WBC 中華隊牛棚。",

    # ══════════════════════════════════════════════════════════════════
    # 🇯🇵 日本 HERO（22 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Yuhei Nakamura",    2023): "<hl>侍日本奪冠鐵捕・OPS 1.350</hl> 養樂多燕子當家捕手與日本大賽 MVP，2023 WBC 5 戰繳出 .429 打擊率、1.350 OPS，冠軍戰完美引導七名投手聯手封鎖美國豪華打線。",
    ("Nobuhiko Matsunaka",2006): "<hl>平成唯一三冠王・2006 打擊王 .433</hl> 福岡軟銀鷹左打強棒，2004 年締造日職平成年代唯一打擊三冠王；2006 首屆 WBC 8 戰敲出 13 安、.433 打擊率與 1.095 OPS，助日本勇奪首冠。",
    ("Tsuyoshi Nishioka", 2006): "<hl>首屆冠軍核彈頭・.355 / 5 盜</hl> 千葉羅德海洋左右開弓二壘手，2006 首屆 WBC 8 戰狂掃 11 安、2 轟、8 打點與 5 次盜壘（OPS 1.060），以高速與長打點燃日本攻勢。",
    ("Hirokazu Ibata",    2013): "<hl>抗台九局追平神安・打擊率 .556</hl> 中日龍名將，2013 WBC 八強對台灣九局上兩出局敲出追平安打扭轉戰局，全屆 6 戰 18 打數 10 安（.556 AVG、1.263 OPS）入選大會全明星陣容。",
    ("Takashi Toritani",  2013): "<hl>鐵人游擊・關鍵盜壘英雄</hl> 阪神虎連續出賽紀錄保持人，2013 WBC 對台灣九局上兩出局大膽盜上二壘奠定逆轉基礎，全屆 7 戰繳出 1.067 OPS 並入選全明星陣容。",
    ("Yoshi Tsutsugo",    2017): "<hl>2017 日本不動四棒・3 轟 8 打點</hl> 橫濱 DeNA 重砲隊長，2016 年包辦央聯全壘打與打點雙冠王；2017 WBC 扛起侍日本第四棒轟出 3 轟、8 打點與 1.113 OPS 率隊闖進四強。",
    ("Kazuma Okamoto",    2023): "<hl>冠軍戰開轟・2023 攻守兼備</hl> 讀賣巨人當家重砲與多屆央聯全壘打王，2023 WBC 7 戰轟出 2 轟、7 打點與 1.278 OPS，冠軍戰對美國轟出關鍵陽春砲擴大領先鎖定勝利。",
    ("Sosuke Genda",      2026): "<hl>七連霸金手套・2026 打擊率 .500</hl> 埼玉西武獅游擊防線神獸，2023 年帶指傷奪冠成名；2026 WBC 5 戰繳出 .500 打擊率、4 打點與 1.167 OPS，攻守雙線驚豔東京巨蛋。",
    ("Seiichi Uchikawa",  2017): "<hl>兩聯盟打擊王・代打大師</hl> 福岡軟銀鷹名將，日職史上第二位在央聯與洋聯皆奪打擊王的右打奇才；2017 WBC 6 戰敲出 .375 打擊率、3 打點與 1.080 OPS，屢在關鍵時刻建功。",
    ("Sho Nakata",        2017): "北海道日本火腿鬥士強力一壘手與三屆洋聯打點王，2017 WBC 6 戰轟出 3 發全壘打、貢獻 8 分打點與 1.074 OPS，與筒香嘉智組成令對手膽寒的中心雙砲。",
    ("Masataka Yoshida",  2023): "<hl>單屆 13 打點創 WBC 史上紀錄</hl> 波士頓紅襪左打名將，2023 WBC 7 戰狂掃 .409 打擊率、2 轟、13 分打點（刷新大會紀錄）與 1.258 OPS，四強對墨西哥更轟出追平三分砲締造經典。",
    ("Kensuke Kondoh",    2023): "<hl>侍日本二棒引擎・上壘機器</hl> 福岡軟銀鷹頂級左打，2023 WBC 排在大谷翔平前擔任二棒，7 戰繳出 .346 打擊率、1 轟與 1.115 OPS，以無解選球不斷為中心打線製造得分契機。",
    ("Seiya Suzuki",      2026): "<hl>2019 12 強 MVP・2026 OPS 1.600</hl> 芝加哥小熊主力重砲外野手，擺脫 2023 年傷退遺憾於 2026 WBC 強勢回歸，4 戰轟出 2 轟、5 打點與驚人 1.600 OPS 火力全開。",
    ("Masataka Yoshida",  2026): "<hl>經典賽之男・連兩屆 OPS 破 1.25</hl> 波士頓紅襪強打左外野手，繼 2023 年締造 13 打點神話後，2026 WBC 再繳出 .375 打擊率、2 轟、6 打點與 1.257 OPS，堪稱當代最強 WBC 打者之一。",
    ("Shohei Ohtani",     2026): "<hl>宇宙級火力・2026 OPS 1.842</hl> 洛杉磯道奇超級巨星，繼締造 MLB 史上首位單季 50 轟 50 盜後再戰 2026 WBC，4 戰狂轟 .462 打擊率、3 轟、7 打點與逆天 1.842 OPS 震懾全球。",
    ("Shohei Ohtani",     2023): "<hl>2023 WBC MVP・打擊 .435 / OPS 1.345</hl> 洛杉磯天使二刀流奇才，2023 WBC 以指定打擊出賽 7 場狂掃 10 安、1 轟、8 打點與 1.345 OPS，加上投手丘關門奪冠，全票級表現囊括大會 MVP。",
    ("Satoshi Komatsu",   2009): "歐力士野牛右投（2008 年洋聯新人王），2009 WBC 登板主投 2.2 局無失分狂飆 5 次三振（WHIP 0.38），為日本完成經典賽二連霸貢獻犀利中繼壓制力。",
    ("Yuki Matsui",       2017): "東北樂天金鷲當家火球左腕終結者（日後赴美加盟教士），2017 WBC 3 度登板主投 2.2 局無失分飆出 5 K（WHIP 0.38），以銳利指叉球與滑球鎖死對手打線。",
    ("Hiromi Itoh",       2023): "<hl>2023 奪冠鐵牛・WHIP 0.00</hl> 北海道日本火腿鬥士王牌右投，2023 WBC 3 度後援登板 2.1 局完美無安打無保送無失分（3 K、WHIP 0.00），總是用止滑粉煙霧與強心臟化解危機。",
    ("Yumeto Kanemaru",   2026): "<hl>中日龍超級左投・2 局 5 K 完美勝</hl> 中日龍選秀狀元火球左腕，2026 WBC 初登世界舞台即投出 2 局無安打無保送無失分、狂飆 5 次三振（WHIP 0.00）奪勝，一戰宣告日本新世代王牌降臨。",
    ("Koki Kitayama",     2026): "北海道日本火腿鬥士剛猛右投，2026 WBC 兩度登板合計 2 局無失分送出 4 次三振（WHIP 0.50），以高轉速四縫線直球稱霸日本牛棚。",
    ("Atsuki Taneichi",   2026): "千葉羅德海洋三振型右投，2026 WBC 3 度登板主投 4 局飆出 7 次三振、WHIP 僅 0.25 並拿下 1 勝，指叉球揮空率令各國打者一籌莫展。",

    # ══════════════════════════════════════════════════════════════════
    # 🇰🇷 韓國 HERO（18 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Euiji Yang",        2023): "<hl>KBO 頂級攻擊鐵捕・OPS 1.455</hl> 斗山熊當家捕手與多屆 KBO 金手套暨韓國大賽 MVP 得主，2023 WBC 3 戰狂轟 .400 打擊率、2 轟、5 打點與 1.455 OPS，攻守俱臻化境。",
    ("Ji Young Lee",      2023): "培證英雄資深鐵捕，2023 WBC 3 戰繳出 .600 打擊率（5 打數 3 安打）與 1.200 OPS，以沉穩接捕與精準擊球支援韓國隊本壘防線。",
    ("Seung Yuop Lee",    2006): "<hl>2006 WBC 全壘打王・5 轟 10 打點</hl> 當時旅日效力千葉羅德海洋的韓國「國民打者」，2006 首屆 WBC 7 戰狂轟 5 發全壘打、10 分打點與 1.372 OPS，親手轟出韓國四強驚奇之旅。",
    ("Bum Ho Lee",        2009): "<hl>花美男重砲・2009 3 轟入選明星隊</hl> 韓華鷹強打三壘手，2009 WBC 8 戰繳出 .400 打擊率、3 轟、7 打點與 1.358 OPS，助韓國殺進冠軍戰並獲選大會全明星三壘手。",
    ("Taekyun Kim",       2009): "<hl>2009 WBC 打點王・11 分打點</hl> 韓華鷹看板一壘重砲，2009 WBC 9 戰狂敲 10 安、3 轟、11 分打點（大會第一）與 1.176 OPS，與李杋浩共築韓國亞軍最恐怖的中心火網。",
    ("Jaeho Kim",         2017): "斗山熊黃金游擊手，兩度奪下 KBO 游擊金手套與助隊多次稱霸韓國大賽，2017 WBC 2 戰繳出 .500 打擊率與 1.292 OPS 展現純熟打擊技巧。",
    ("ByungHo Park",      2023): "KT 巫師長打巨砲，生涯六度勇奪 KBO 全壘打王並曾挑戰 MLB 雙城隊；2023 WBC 4 戰繳出 .429 打擊率、3 打點與 1.207 OPS，老將火力依舊凌厲。",
    ("Hyeseong Kim",      2023): "培證英雄快腿金手套名將（日後加盟洛杉磯道奇），KBO 史上首位同時奪下游擊與二壘金手套的防守奇才，2023 WBC 出賽 3 場繳出 .500 打擊率、3 打點與 1.167 OPS。",
    ("Bo Gyeong Moon",    2026): "<hl>2026 韓國火力核彈・11 打點 / OPS 1.464</hl> LG 雙子當家左打強棒，2026 WBC 5 戰狂掃 .438 打擊率、2 轟、11 分打點與 1.464 OPS，以恐怖得點圈打擊率扛起太極虎進攻大旗。",
    ("Jong Beom Lee",     2006): "<hl>風之子・2006 打擊率 .400 入選明星隊</hl> 起亞虎傳奇巨星（李政厚之父），2006 首屆 WBC 7 戰敲出 10 安、.400 打擊率與 1.104 OPS，對日本八局敲出致勝二壘安打率韓國挺進四強。",
    ("Ji Hoon Choi",      2023): "SSG 登陸者快腿左打外野手，以超廣守備範圍與機動力著稱，2023 WBC 3 戰繳出 .667 打擊率與 1.467 OPS 的高效率輸出。",
    ("Hae-Min Park",      2023): "LG 雙子防守大師與多屆 KBO 盜壘王，2023 WBC 4 戰敲出 .600 打擊率、1.267 OPS 並跑出 1 盜，展現全方位跑守威脅。",
    ("Kunwoo Park",       2023): "NC 恐龍右打安打機器，生涯 KBO 打擊率名列史上前茅，2023 WBC 4 戰轟出 .375 打擊率、2 轟、6 打點與 1.225 OPS，是該屆韓國最火燙的外野主力。",
    ("Jung Hoo Lee",      2023): "<hl>風之孫・2022 KBO MVP</hl> 培證英雄天才左打外野手（2024 年加盟 MLB 舊金山巨人），2023 WBC 4 戰敲出 .429 打擊率、5 打點與 1.071 OPS，以無死角擊球技巧驚豔大聯盟球探。",
    ("Seunghwan Oh",      2013): "<hl>石佛終結者・2.2 局 6 K 完美封鎖</hl> 三星獅史上最偉大救援王（KBO 400 救援傳奇），2013 WBC 3 度登板 2.2 局無安打無保送無失分狂飆 6 K（WHIP 0.00），以招牌「石直球」凍結所有打者。",
    ("Seunghwan Oh",      2017): "<hl>大聯盟級石佛・連兩屆 WBC 0.00 ERA</hl> 效力 MLB 聖路易紅雀期間返國助陣，2017 WBC 兩度登板 3.1 局無失分狂飆 6 K 奪下勝投，展現美日韓三聯盟皆通吃的頂級終結者霸氣。",
    ("Yongchan Lee",      2023): "NC 恐龍主力終結者，2023 WBC 兩度登板主投 3 局完美無安打無保送無失分（6 K、WHIP 0.00）並收下救援成功，穩健鎖死對手反撲。",
    ("Se Woong Park",     2023): "<hl>眼鏡王牌・6 局 0 失分 9 K</hl> 樂天巨人招牌先發右投，2023 WBC 兩度出賽合計主投 6 局無失分、狂飆 9 次三振且 WHIP 僅 0.17 奪下勝投，為該屆韓國最具壓制力的投手。",

    # ══════════════════════════════════════════════════════════════════
    # 🇺🇸 美國 HERO（17 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Jason Varitek",     2006): "波士頓紅襪傳奇隊長與左右開弓鐵捕，曾引導四場無安打比賽並奪兩枚世界大賽戒指；2006 首屆 WBC 轟出滿貫全壘打貢獻 4 打點（OPS 1.089），完美指揮美國隊星光投手群。",
    ("Brian McCann",      2009): "亞特蘭大勇士七屆明星左打鐵捕，2009 WBC 6 戰繳出 .333 打擊率、1 轟、6 打點與 1.194 OPS，兼備厚實配球功力與左打長打爆發力。",
    ("Joe Mauer",         2013): "<hl>名人堂鐵捕・2013 打擊率 .429</hl> 明尼蘇達雙城傳奇左打，史上唯一三度勇奪美聯打擊王的捕手與 2009 美聯 MVP；2013 WBC 6 戰狂掃 9 安、.429 打擊率與 1.157 OPS。",
    ("J.T. Realmuto",     2023): "<hl>當代最佳全能捕手・2023 打擊率 .500</hl> 費城費城人主力鐵捕，金手套與銀棒獎雙料得主；2023 WBC 4 戰繳出 .500 打擊率、1.200 OPS 並以閃電傳球壓制對手盜壘。",
    ("Chipper Jones Jr.", 2006): "<hl>名人堂左右開弓傳奇・OPS 1.241</hl> 亞特蘭大勇士一代看板球星與 1999 國聯 MVP，2006 首屆 WBC 6 戰繳出 .353 打擊率、2 轟與 1.241 OPS，展現殿堂級雙打區長打功力。",
    ("Derrek Lee",        2006): "<hl>2005 國聯打擊王・WBC OPS 1.509</hl> 芝加哥小熊重砲一壘手，挾 2005 年 .335 打擊率、46 轟巔峰氣勢出戰 2006 首屆 WBC，4 戰狂轟 3 轟、8 打點與 1.509 OPS 橫掃全場。",
    ("Derek Jeter",       2006): "<hl>洋基隊長・首屆 WBC 打擊率 .450</hl> 紐約洋基名人堂游擊手與五冠傳奇，2006 首屆 WBC 6 戰 20 打數敲出 9 安（.450 打擊率、1.072 OPS），入選首屆大會全明星游擊手。",
    ("Jimmy Rollins",     2009): "<hl>2007 國聯 MVP・2009 全能核彈頭</hl> 費城費城人冠軍游擊手，2009 WBC 8 戰繳出 .417 打擊率、1 轟、4 盜與 1.250 OPS，以速度、守備與長打引領美國隊攻勢。",
    ("David Wright",      2013): "<hl>美國隊長・2013 單屆 10 打點</hl> 紐約大都會七屆明星三壘手，2013 WBC 4 戰狂敲 .438 打擊率、10 分打點（對義大利轟出滿貫砲）與 1.276 OPS，一戰贏得「Captain America」美譽。",
    ("Eric Hosmer",       2017): "<hl>2017 美國首冠功臣・.385 / OPS 1.115</hl> 堪薩斯市皇家冠軍一壘手，2017 WBC 8 戰全勤敲出 10 安、.385 打擊率、1 轟與 5 打點，屢在淘汰賽打回超前分助美國首奪經典賽金盃。",
    ("Trea Turner",       2023): "<hl>五轟追平紀錄・八強滿貫砲逆轉</hl> 費城費城人高速重砲游擊手，2023 WBC 6 戰狂轟 5 發全壘打（追平李承燁單屆紀錄）、11 打點與 1.483 OPS，八強對委內瑞拉轟出八局滿貫砲逆轉名留青史。",
    ("Gunnar Henderson",  2026): "<hl>新生代美聯巨星・2026 .400 / 2 轟</hl> 巴爾的摩金鶯 2023 美聯新人王與全明星游擊重砲，2026 WBC 4 戰繳出 .400 打擊率、2 轟、4 打點與 1.267 OPS，展現美式新一代強打風采。",
    ("Ken Griffey Jr.",   2006): "<hl>The Kid・2006 狂轟 .524 / OPS 1.631</hl> 辛辛那提紅人名人堂外野傳奇，2006 首屆 WBC 6 戰掃出 .524 打擊率、3 轟、10 打點與 1.631 OPS，每一記揮棒皆如教科書般華麗。",
    ("Adam Dunn",         2009): "華盛頓國民著名左打重砲手（生涯 462 轟），2009 WBC 8 戰轟出 3 發全壘打、繳出 1.254 OPS，以極致選球與長打威力成為美國隊最具破壞力的砲火來源。",
    ("Kyle Schwarber",    2023): "費城費城人左打重砲與國聯全壘打王，2023 WBC 5 戰轟出 2 轟、4 打點（OPS 1.093），冠軍戰面對達比修有更炸裂陽春砲一度燃起美國反撲希望。",
    ("Devin Williams",    2023): "<hl>氣宗變速球・3.1 局 0 失分 6 K</hl> 密爾瓦基釀酒人當家守護神與兩屆國聯年度最佳後援，2023 WBC 4 度登板 3.1 局無失分狂飆 6 K（WHIP 0.60），極品變速球「Airbender」令打者望球興嘆。",
    ("Clay Holmes",       2026): "<hl>伸卡魔術師・3 局 0 失分 6 K 奪勝</hl> 紐約大都會強力右投，2026 WBC 登板主投 3 局無失分狂飆 6 次三振、WHIP 僅 0.33 勇奪勝投，展現壓倒性滾地球與三振雙重壓制力。",

    # ══════════════════════════════════════════════════════════════════
    # 🇩🇴 多明尼加 HERO（19 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Ronny Paulino",     2006): "匹茲堡海盜右打捕手，2006 首屆 WBC 出賽 3 場繳出 .333 打擊率與 1.056 OPS，沉穩配球支撐多明尼加星光熠熠的投打陣容。",
    ("Adrian Beltré",     2006): "<hl>名人堂鐵牆・2006 狂轟 4 發全壘打</hl> 西雅圖水手傳奇三壘手（生涯 3,166 安、477 轟、5 座金手套），2006 首屆 WBC 6 戰炸裂 4 轟、9 打點與 1.291 OPS，入選首屆全明星三壘手。",
    ("Ronnie Belliard",   2006): "華盛頓國民明星二壘手，2006 首屆 WBC 5 戰繳出 .429 打擊率與 1.071 OPS，以穩健擊球與內野守備扮演多明尼加靈活中線戰力。",
    ("Robinson Canó",     2013): "<hl>2013 WBC MVP・率隊 8 戰全勝奪冠</hl> 紐約洋基八屆明星二壘手，2013 WBC 8 戰狂敲 15 安、.469 打擊率、2 轟與 1.295 OPS，率多明尼加締造史上唯一 8 戰全勝奪冠神話並全票奪 MVP。",
    ("Jeimer Candelario", 2023): "華盛頓國民左右開弓內野手，2023 WBC 4 戰 12 打數敲出 6 安、繳出 .500 打擊率與 1.154 OPS，是多明尼加該屆最穩定的上壘與安打輸出點。",
    ("Vladimir Guerrero Jr.", 2026): "<hl>小葛雷諾炸裂・.444 / 2 轟 8 打點</hl> 多倫多藍鳥看板重砲一壘手與美聯全壘打王，2026 WBC 5 戰轟出 .444 打擊率、2 轟、8 打點與 1.420 OPS，展現名將之後的超級怪力。",
    ("Junior Caminero",   2026): "<hl>光芒超級新星・2026 3 轟 7 打點</hl> 坦帕灣光芒新生代頂級重砲，2026 WBC 6 戰轟出 .350 打擊率、3 發全壘打、7 分打點與 1.259 OPS，以驚人擊球初速震驚世界。",
    ("Erik González",     2026): "具多年 MLB 資歷、效力墨職尤卡坦獅子的工具型內野手，2026 WBC 3 戰繳出 .400 打擊率與 1.200 OPS，展現高效率板凳戰力。",
    ("Nelson Cruz",       2017): "<hl>不老重砲・2017 3 轟 OPS 1.267</hl> 西雅圖水手傳奇強打（生涯 464 轟），2017 WBC 6 戰炸裂 3 發全壘打、貢獻 5 打點與 1.267 OPS，每逢大賽必開砲的國際賽殺手。",
    ("Juan Soto",         2023): "<hl>世代選球天才・2023 OPS 1.500</hl> 聖地牙哥教士超級左打巨星，2023 WBC 4 戰繳出 .400 打擊率、2 轟與 1.500 OPS，以聯盟頂尖本壘板紀律與拉打怪力統治打擊區。",
    ("Oneil Cruz",        2026): "<hl>怪力巨人・2026 OPS 2.750</hl> 匹茲堡海盜 201 公分超級怪力左打，2026 WBC 4 戰 5 打數狂敲 3 安含 2 發特大號全壘打、4 打點與不可思議的 2.750 OPS，每次揮棒都撼動球場。",
    ("Fernando Tatis Jr.",2026): "<hl>聖地牙哥超新星・2026 11 打點</hl> 聖地牙哥教士白金手套超級巨星，2026 WBC 6 戰狂掃 .400 打擊率、2 轟、11 分打點與 1.238 OPS，攻守跑全方位點燃多明尼加氣勢。",
    ("Ubaldo Jiménez",    2009): "<hl>單場 10 K 紀錄締造者・4 局 0 失分</hl> 科羅拉多洛磯火球王牌（2010 年投出隊史首場無安打比賽），2009 WBC 先發主投 4 局無失分狂飆 10 次三振，創下 WBC 單場三振紀錄。",
    ("Jeurys Familia",    2017): "<hl>大都會守護神・3.1 局 0 失分 2 救援</hl> 紐約大都會前國聯救援王（單季 51 救援），2017 WBC 4 度登板主投 3.1 局無失分飆 7 K 並收下 2 次救援成功，快速伸卡球無人能敵。",
    ("Luis Ortiz",        2023): "匹茲堡海盜剛猛火球右投，2023 WBC 登板後援 2 局完美無安打無保送無失分（3 K、WHIP 0.00），以逼近百英里速球震懾打者。",
    ("Roansy Contreras",  2023): "匹茲堡海盜年輕先發右投，2023 WBC 先發主投 2.2 局無失分送出 4 次三振（WHIP 0.38）勇奪勝投，展現銳利滑球與直球壓制力。",
    ("Huascar Brazobán",  2026): "<hl>牛棚鐵壁・4 局 0 失分 7 K</hl> 紐約大都會剛猛後援右投，2026 WBC 3 度登板主投 4 局無失分狂飆 7 K、WHIP 僅 0.25，成為多明尼加後段防線最穩定的火球屏障。",
    ("Albert Abreu",      2026): "曾效力洋基並旅日轉戰中日龍的火球右投，2026 WBC 兩度登板合計 4 局無失分狂飆 7 次三振（WHIP 0.50），以剛猛伸卡與滑球展現壓倒性宰制力。",
    ("Brayan Bello",      2026): "<hl>紅襪新世代王牌・5 局 7 K 奪勝</hl> 波士頓紅襪當家先發右投，2026 WBC 先發主投 5 局僅失 1 分、狂飆 7 次三振且 WHIP 僅 0.20 拿下勝投，被譽為 Pedro Martínez 傳人。",

    # ══════════════════════════════════════════════════════════════════
    # 🇻🇪 委內瑞拉 HERO（12 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Ramon Hernandez",   2009): "辛辛那提紅人明星捕手，2009 WBC 6 戰轟出 .368 打擊率、2 轟、5 打點與 1.166 OPS，攻守兼備協助委內瑞拉勇奪隊史當時最佳四強成績。",
    ("Salvador Perez",    2017): "堪薩斯市皇家隊長與 2015 年世界大賽 MVP，2017 WBC 扛起委內瑞拉鐵捕大任，轟出關鍵全壘打繳出 1.232 OPS，展現頂級領袖風範。",
    ("Salvador Perez",    2023): "<hl>2023 D 組 MVP・.429 / OPS 1.396</hl> 堪薩斯市皇家九屆明星鐵捕，2023 WBC 4 戰狂掃 .429 打擊率、1 轟、6 打點與 1.396 OPS 榮膺 D 組 MVP，率委內瑞拉預賽四戰全勝橫掃死亡之組。",
    ("Omar Infante",      2013): "底特律老虎明星二壘手，2013 WBC 出賽繳出 .444 打擊率、1.111 OPS 並跑出盜壘，以精準接觸打擊與穩定守備串聯委內瑞拉內野防線。",
    ("Eugenio Suárez",    2023): "<hl>重砲三壘手・2023 打擊率 .500</hl> 西雅圖水手單季 49 轟等級重砲，2023 WBC 4 戰 14 打數敲出 7 安、.500 打擊率、1 轟與 6 打點（OPS 1.247）；2026 年更在冠軍戰九局敲出致勝二壘安打助委內瑞拉奪隊史首冠。",
    ("Luis Arraez",       2026): "<hl>三屆打擊王・2026 冠軍功臣</hl> 舊金山巨人當代安打之神（史上唯一連三年於不同隊奪 MLB 打擊王），2026 WBC 7 戰敲回 10 分打點、2 轟與 1.059 OPS，冠軍戰九局上選到關鍵保送開啟委內瑞拉 3:2 逆轉奪冠攻勢。",
    ("Grégor Blanco",     2009): "亞特蘭大勇士左打外野快腿（日後隨巨人兩奪世界大賽冠軍），2009 WBC 6 戰繳出 .400 打擊率與 1.133 OPS，助委內瑞拉首度闖進經典賽四強。",
    ("Martín Prado",      2013): "亞利桑那響尾蛇全能工具人與明星打者，2013 WBC 3 戰敲出 5 安、.455 打擊率與 1.265 OPS，展現高接觸率與多守位價值。",
    ("Anthony Santander", 2023): "<hl>左右開弓重砲・2023 2 轟 OPS 1.332</hl> 巴爾的摩金鶯當家強打，2023 WBC 5 戰轟出 .353 打擊率、2 轟、5 打點與 1.332 OPS，火力貫穿死亡之組強敵。",
    ("Javier Sanoja",     2026): "<hl>冠軍戰九局致勝跑者・OPS 1.125</hl> 邁阿密馬林魚全能工具人，2026 WBC 繳出 .375 打擊率、1 轟與 1.125 OPS；冠軍戰九局上代跑上壘隨即盜上二壘並跑回 3:2 致勝分，親手為委內瑞拉跑出隊史首冠。",
    ("Daniel Palencia",   2026): "<hl>2026 冠軍守護神・5 局 0 失分 3 救援</hl> 芝加哥小熊火球終結者，2026 WBC 5 度登板主投 5 局無失分狂飆 9 K、WHIP 僅 0.20 拿下 3 次救援成功，冠軍戰九局下完美關門力退美國勇奪隊史首冠。",
    ("Enmanuel De Jesus", 2026): "<hl>冠軍之路奇兵左投・2 勝 11 K</hl> 底特律老虎體系強力左腕，2026 WBC 兩度出賽主投 7.1 局僅失 1 分（ERA 1.23、WHIP 0.55）狂飆 11 次三振豪取 2 勝，成為委內瑞拉首冠功臣。",

    # ══════════════════════════════════════════════════════════════════
    # 🇨🇺 古巴 HERO（15 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Yosvany Peraza",    2009): "古巴聯賽比那爾德里奧重砲捕手與指定打擊，2009 WBC 3 戰轟出 .444 打擊率、1 轟與 1.222 OPS，展現古巴強打傳統。",
    ("Frank Morejon",     2013): "古巴傳統勁旅工業家隊主力鐵捕，2013 WBC 6 戰蹲捕指揮古巴投手群並繳出 .500 打擊率、1.100 OPS 的高效率打擊。",
    ("José Miguel Fernández", 2013): "<hl>安打製造機・2013 打擊率 .524</hl> 古巴馬坦薩斯鱷魚隊左打二壘名將（日後征戰 MLB 與 KBO 兩度奪安打王），2013 WBC 6 戰狂掃 11 安、.524 打擊率、6 打點與 1.212 OPS。",
    ("José Abreu",        2013): "<hl>古巴巨砲・2013 3 轟 9 打點</hl> 當時效力古巴聯賽西恩富戈斯象隊的頂級一壘手，2013 WBC 6 戰轟出 .360 打擊率、3 轟、9 打點與 1.145 OPS；同年赴美後勇奪 MLB 美聯新人王與 2020 美聯 MVP。",
    ("Alfredo Despaigne", 2017): "<hl>WBC 史上全壘打王・2017 OPS 1.530</hl> 旅日福岡軟銀鷹當家重砲，2017 WBC 6 戰狂轟 .474 打擊率、3 轟、6 打點與 1.530 OPS；跨多屆累積 7 轟一度獨居 WBC 史上全壘打王。",
    ("Yurisbel Gracial",  2017): "古巴全能強打（日後效力日職軟銀鷹勇奪 2019 日本大賽 MVP），2017 WBC 6 戰狂掃 10 安、.435 打擊率、1 轟、3 盜與 1.174 OPS，展現驚人運動天賦。",
    ("Yoán Moncada",      2023): "<hl>古巴四強靈魂・2023 全明星三壘</hl> 芝加哥白襪左右開弓明星三壘手，2023 WBC 6 戰轟出 .435 打擊率、1 轟、5 打點與 1.258 OPS，率領古巴相隔 17 年重返經典賽四強並入選大會全明星陣容。",
    ("Frederich Cepeda",  2006): "<hl>2006 亞軍功臣・.385 / 2 轟 8 打點</hl> 古巴聯賽左右開弓傳奇強打，2006 首屆 WBC 8 戰敲出 10 安、2 轟、8 打點與 1.231 OPS，率領全本土古巴隊一路殺進首屆冠軍戰。",
    ("Yoandry Garlobo",   2006): "<hl>首屆全明星指定打擊・打擊率 .480</hl> 古巴馬坦薩斯鱷魚隊強打，2006 首屆 WBC 8 戰 25 打數狂敲 12 安、繳出 .480 打擊率、1 轟與 1.176 OPS，入選首屆 WBC 全明星陣容。",
    ("Frederich Cepeda",  2009): "<hl>WBC 傳奇巔峰・.500 / 3 轟 10 打點</hl> 古巴紅色閃電最具代表性的打者，2009 WBC 6 戰狂掃 .500 打擊率、3 轟、10 打點與 1.496 OPS 再度入選全明星外野手。",
    ("Yoenis Cespedes",   2009): "<hl>古巴驚奇五工具・.458 / OPS 1.480</hl> 當時效力古巴格拉瑪栗色馬的怪物外野手，2009 WBC 6 戰繳出 .458 打擊率、2 轟、3 支三壘安打與 1.480 OPS 入選大會全明星陣容，隨後震撼 MLB。",
    ("Alfredo Despaigne", 2013): "<hl>古巴大砲・2013 3 轟 8 打點</hl> 效力格拉瑪栗色馬的古巴聯賽單季全壘打紀錄保持人，2013 WBC 6 戰轟出 .389 打擊率、3 轟、8 打點與 1.466 OPS，隨後獲日職網羅開啟日本大賽四冠傳奇。",
    ("Yasmany Tomás",     2013): "古巴工業家隊剛猛重砲外野手（日後赴美加盟響尾蛇單季 31 轟），2013 WBC 6 戰繳出 .375 打擊率、2 轟、5 打點與 1.225 OPS 展現狂暴拉打火力。",
    ("Ariel Martinez",    2026): "<hl>火腿重砲・2026 打擊率 .462</hl> 旅日北海道日本火腿鬥士主力強打（兼具捕手與一壘守備），2026 WBC 4 戰繳出 .462 打擊率、1 轟、4 打點與 1.255 OPS，成為古巴打線最穩固的核心。",
    ("Frederich Cepeda",  2013): "<hl>三屆 OPS 破 1.2・2013 OPS 1.510</hl> 古巴永遠的經典賽之王，2013 WBC 轉任指定打擊依舊神勇，6 戰繳出 .474 打擊率、7 保送、.615 上壘率與 1.510 OPS，締造跨世代 WBC 傳奇紀錄。",

    # ══════════════════════════════════════════════════════════════════
    # 🇵🇷 波多黎各 HERO（10 張全手寫考據）
    # ══════════════════════════════════════════════════════════════════
    ("Yadier Molina",     2006): "<hl>本壘守護神初登場・2006 打擊率 .600</hl> 聖路易紅雀傳奇鐵捕（生涯 9 座金手套），2006 首屆 WBC 4 戰繳出 .600 打擊率與 1.200 OPS，開啟連四屆坐鎮波多黎各本壘防線的輝煌年代。",
    ("Ivan Rodriguez",    2009): "<hl>Pudge・名人堂鐵捕 OPS 1.533</hl> 紐約洋基時期出征 2009 WBC 的 13 座金手套名人堂傳奇，6 戰狂掃 .500 打擊率、2 轟、6 打點與 1.533 OPS，入選大會全明星陣容。",
    ("Javy Lopez",        2006): "巴爾的摩金鶯三屆明星重砲捕手（2003 年單季 43 轟），2006 首屆 WBC 6 戰繳出 .313 打擊率、1 轟與 1.075 OPS，提供波多黎各厚實中心火力。",
    ("Carlos Delgado",    2009): "<hl>473 轟左打重砲・2009 OPS 1.563</hl> 紐約大都會當家一壘手，2009 WBC 6 戰掃出 .438 打擊率、2 轟、7 保送、.625 上壘率與 1.563 OPS，以恐怖選球與長打統治全場。",
    ("Carlos Correa",     2017): "<hl>2017 全明星三壘・3 轟 9 打點</hl> 休士頓太空人狀元巨星（同年奪世界大賽冠軍），2017 WBC 8 戰轟出 .333 打擊率、3 轟、9 打點、10 保送與 1.250 OPS，率領染金髮的波多黎各殺進決賽。",
    ("Francisco Lindor",  2017): "<hl>微笑先生・2017 27 打數 0 三振</hl> 克里夫蘭印地安人超級游擊手，2017 WBC 7 戰狂掃 .370 打擊率、2 轟、1.049 OPS 且全屆 0 次三振，與 Correa、Báez 共築史上最華麗內野防線並入選全明星陣容。",
    ("Carlos Beltrán",    2009): "<hl>波多黎各隊長・2009 打擊率 .421</hl> 紐約大都會五工具巨星，2009 WBC 6 戰繳出 .421 打擊率、1 轟、2 盜與 1.174 OPS，生涯 435 轟、312 盜展現全能外野典範。",
    ("Bryan Torres",      2026): "聖路易紅雀 3A 左打外野快腿，2026 WBC 4 戰繳出 .333 打擊率、.600 上壘率與 1.100 OPS，以銳利選球與跑壘速度活絡波多黎各打線。",
    ("José De León",      2023): "<hl>5.2 局 10 K 聯手完全比賽</hl> 明尼蘇達雙城 3A 右投，2023 WBC 對以色列先發 5.2 局完美解決 17 名打者、狂飆 10 K（追平 WBC 單場紀錄），開啟波多黎各 10:0 提前結束的 WBC 史上首場聯手完全比賽。",
    ("Edwin Díaz",        2026): "<hl>喇叭守護神・3 局 0 失分 7 K</hl> 洛杉磯道奇當家火球終結者，揮別 2023 WBC 慶祝重傷陰霾於 2026 WBC 強勢歸來，3 度登板 3 局無失分狂飆 7 K（K/9 高達 21.0）拿下救援成功。",

    # ══════════════════════════════════════════════════════════════════
    # 🌟 歷屆 WBC 指標球星（LEGEND 精選）
    # ══════════════════════════════════════════════════════════════════
    ("Ichiro Suzuki",     2006): "<hl>首屆冠軍領袖・.364 打擊率</hl> 西雅圖水手傳奇安打王，2006 首屆 WBC 擔任日本隊精神領袖與開路先鋒，繳出 .364 打擊率、1 轟、5 打點與 .932 OPS 率領日本登頂首冠。",
    ("Ichiro Suzuki",     2009): "<hl>十局超前致勝安・締造日本二連霸</hl> 西雅圖水手傳奇外野手，2009 WBC 冠軍戰面對韓國終結者林昌勇，延長十局上敲出中外野致勝兩分安打，寫下日本棒球史上最經典一擊。",
    ("Daisuke Matsuzaka", 2006): "<hl>2006 WBC MVP・3 勝 0 敗 / 1.38 ERA</hl> 西武獅「平成怪物」，2006 首屆 WBC 主投 13 局僅失 2 分、奪下 3 勝與 10 K，率日本奪冠並全票獲選首屆大會 MVP。",
    ("Daisuke Matsuzaka", 2009): "<hl>史上唯一連兩屆 WBC MVP</hl> 波士頓紅襪王牌右投，2009 WBC 主投 14.2 局防禦率 2.45 再奪 3 勝與 13 K，締造 WBC 生涯 6 勝 0 敗神話並蟬聯大會 MVP。",
    ("Yu Darvish",        2009): "<hl>2009 冠軍關門王牌・單屆 20 K</hl> 北海道日本火腿鬥士超級王牌，2009 WBC 主投 13 局防禦率 2.08 狂飆 20 次三振，冠軍戰延長十局下登板收尾鎖定日本二連霸。",
    ("Yu Darvish",        2023): "<hl>侍日本精神導師・跨越 14 年再奪冠</hl> 聖地牙哥教士資深王牌，2023 WBC 唯一自集訓首日報到的 MLB 球員，無私傳授配球與變化球心法凝聚團隊，親手捧起生涯第二座 WBC 冠軍。",
    ("Masahiro Tanaka",   2013): "東北樂天金鷲王牌右投（同年締造 NPB 單季 24 勝 0 敗神話），2013 WBC 主投 7 局狂飆 12 次三振（ERA 2.57），成為日本隊投手陣中最犀利的三振武器。",
    ("Munetaka Murakami", 2023): "<hl>村神覺醒・四強再見安＋冠軍戰開轟</hl> 東京養樂多燕子日職本土單季 56 轟三冠王，2023 WBC 四強賽九局下轟出逆轉墨西哥的再見二壘安打，冠軍戰再炸追平陽春砲完成救贖。",
    ("Yoshinobu Yamamoto",2023): "<hl>澤村賞三連霸王牌・7.1 局 12 K</hl> 歐力士野牛當代日本最強先發，2023 WBC 主投 7.1 局防禦率 2.45 狂飆 12 K 奪勝，同年季後以破投手紀錄合約加盟洛杉磯道奇。",
    ("Yoshinobu Yamamoto",2026): "洛杉磯道奇王牌右投，繼 2023 年奪冠後再戰 2026 WBC，主投 6.2 局防禦率 2.70 送出 7 次三振奪下 1 勝，持續展現世界頂級先發壓制力。",
    ("Roki Sasaki",       2023): "<hl>令和怪物・311 紀念日火球奪勝</hl> 千葉羅德海洋火球天才（曾投出完全比賽），2023 WBC 於東日本大地震 12 週年紀念日先發狂飆破 160 公里速球奪勝，全屆 7.2 局飆出 11 K。",
    ("Mike Trout",        2023): "<hl>美國隊長・決賽九局史詩對決</hl> 洛杉磯天使三屆美聯 MVP，2023 WBC 首度披國家隊戰袍扛隊長重任，繳出 .296 打擊率、1 轟、7 打點與 .962 OPS，冠軍戰九局與隊友大谷的滿球數對決名留史冊。",
    ("Aaron Judge",       2026): "<hl>法官領軍・2026 美國隊長 2 轟 5 打點</hl> 紐約洋基超級巨星與美聯單季 62 轟紀錄保持人，2026 WBC 扛起美國隊長重任，轟出 2 發全壘打與 5 分打點率領星條旗一路殺進冠軍戰。",
    ("Bryce Harper",      2026): "<hl>費城人戰神・冠軍戰八局追平兩分砲</hl> 費城費城人兩屆國聯 MVP，2026 WBC 冠軍戰對委內瑞拉八局下轟出戲劇性追平兩分全壘打震撼邁阿密全場，展現大場面殺手本色。",
    ("Paul Skenes",       2026): "<hl>海盜狀元火球怪物・8.1 局 1.08 ERA</hl> 匹茲堡海盜超級王牌右投，2026 WBC 主投 8.1 局防禦率僅 1.08、狂飆 9 K 奪下 2 勝，以破百英里直球與伸卡球震撼世界棒壇。",
    ("Maikel Garcia",     2026): "<hl>2026 WBC 大會 MVP・委內瑞拉首冠英雄</hl> 堪薩斯市皇家全方位三壘手，2026 WBC 繳出 .385 打擊率、1 轟、7 打點與 .970 OPS，接連力克日本、義大利與美國率委內瑞拉首奪冠軍並榮膺大會 MVP。",
    ("Ronald Acuña Jr.",  2026): "<hl>40 轟 70 盜 MVP・2026 首冠核心</hl> 亞特蘭大勇士超級巨星，2026 WBC 轟出 2 轟、4 打點與 .962 OPS，與表弟 Maikel Garcia 聯手引爆委內瑞拉攻勢奪下隊史首座經典賽冠軍。",
    ("Juan Soto",         2026): "超級選球左打重砲，繼 2023 年 1.500 OPS 後於 2026 WBC 再轟出 2 發全壘打、貢獻 4 打點與 .915 OPS，持續以頂級上壘率與長打火力威懾各國投手。",
    ("Manny Machado",     2023): "聖地牙哥教士明星三壘手，連多屆代表多明尼加出征 WBC，2023 WBC 轟出 2 發全壘打、貢獻 4 分打點與 .925 OPS，兼備火熱長打與白金手套級三壘守備。",
    ("Javier Báez",       2017): "<hl>魔術師 El Mago・2017 華麗內野秀</hl> 芝加哥小熊明星內野手，2017 WBC 以不看人觸殺美技紅遍全球並繳出 .296 打擊率、1 轟、5 打點，助波多黎各挺進決賽。",
    ("Javier Báez",       2023): "<hl>魔術師歸來・2023 .368 / OPS 1.052</hl> 底特律老虎明星游擊手，2023 WBC 繳出 .368 打擊率、1 轟、6 打點與 1.052 OPS 的全能輸出，持續展現大賽型爆發力。",
}

# ── story ─────────────────────────────────────────────────────────────────────

LEAGUE_ZH = {
    "MLB": "MLB",
    "MiLB": "美職小聯盟",
    "NPB": "日職",
    "KBO": "韓職",
    "CPBL": "中職",
    "CNS": "古巴聯賽",
    "LMB": "墨職",
    "LVBP": "委內瑞拉冬盟",
    "LIDOM": "多明尼加冬盟",
    "LBPRC": "波多黎各冬盟",
    "LBPN": "尼加拉瓜聯賽",
    "IND": "獨立聯盟",
}

def _safe_float(val, default=None):
    if val is None or val == "":
        return default
    try:
        v = float(val)
        return None if (math.isnan(v) or math.isinf(v)) else v
    except (ValueError, TypeError):
        return default

def _fmt_avg(val) -> str:
    f = _safe_float(val)
    if f is None:
        return ""
    s = f"{f:.3f}"
    return s[1:] if s.startswith("0.") else s

def _fmt_ip(val) -> str:
    f = _safe_float(val)
    if f is None:
        return ""
    return f"{f:.1f}".rstrip("0").rstrip(".") if f == int(f) else f"{f:.1f}"

def _affiliation_phrase(d: dict, is_pitcher: bool) -> str:
    team = str(d.get("team") or "").strip()
    lg   = str(d.get("league") or "").strip()
    bats = str(d.get("bats") or "").strip().upper()
    thr  = str(d.get("throws") or "").strip().upper()
    if team in ("", "TPE", "JPN", "KOR", "USA", "DOM", "VEN", "CUB", "PUR", "None"):
        team = ""
    lg_label = LEAGUE_ZH.get(lg, "")
    if team and lg_label:
        if lg == "MLB":
            club = f"效力 MLB {team}"
        elif lg == "MiLB":
            club = f"效力美職{team}"
        else:
            club = f"效力{lg_label}{team}"
    elif team:
        club = f"來自{team}"
    elif lg_label:
        club = f"活躍於{lg_label}"
    else:
        club = ""

    if is_pitcher:
        hand = "左投" if thr == "L" else ("右投" if thr == "R" else "")
    else:
        hand = "左右開弓" if bats == "S" else ("左打" if bats == "L" else ("右打" if bats == "R" else ""))

    if club and hand:
        return f"{club}的{hand}"
    return club or hand

def make_story(d: dict, is_pitcher: bool) -> str:
    sea = int(d["season"])
    nat = d["nat"]
    ovr = safe_int(d["RTG_OVR"])
    pos = d["pos"] or ""
    pz  = POS_ZH.get(pos, pos)
    en  = d.get("name_en") or ""

    # Year-specific override first, then name-only fallback
    story_key = (en, sea) if (en, sea) in STORY_OVERRIDES else en
    if story_key in STORY_OVERRIDES:
        return STORY_OVERRIDES[story_key]

    aff = _affiliation_phrase(d, is_pitcher)
    head_role = f"{aff}{pz}" if aff else f"{nat}{pz}"

    if is_pitcher:
        g    = safe_int(d.get("PIT_G"), 0)
        gs   = safe_int(d.get("PIT_GS"), 0)
        w    = safe_int(d.get("PIT_W"), 0)
        sv   = safe_int(d.get("PIT_SV"), 0)
        hld  = safe_int(d.get("PIT_HLD"), 0)
        ip   = _safe_float(d.get("PIT_IP"), 0.0) or 0.0
        era  = _safe_float(d.get("PIT_ERA"))
        so   = safe_int(d.get("PIT_SO"), 0)
        whip = _safe_float(d.get("PIT_WHIP"))
        ctrl = safe_int(d.get("RTG_CTRL"), 65)
        k_rt = safe_int(d.get("RTG_K"), 65)
        era_q= safe_int(d.get("RTG_ERA_Q"), 65)

        badge = ""
        if ip >= 4.0 and era is not None and era == 0.0:
            badge = f"<hl>{_fmt_ip(ip)} 局無失分鎖死打線</hl> "
        elif sv >= 2 and (era is None or era <= 2.50):
            badge = f"<hl>單屆 {sv} 次救援成功</hl> "
        elif so >= 8 and (era is None or era <= 2.50):
            badge = f"<hl>單屆狂飆 {so} 次三振</hl> "

        if g > 0 and ip >= 2.0:
            role_act = f"先發 {gs} 場" if gs > 0 and gs == g else (f"出賽 {g} 場（含 {gs} 場先發）" if gs > 0 else f"後援登板 {g} 場")
            ip_txt = f"主投 {_fmt_ip(ip)} 局"
            if era is not None and era == 0.0:
                res_txt = "一分未失（防禦率 0.00）"
            elif era is not None and era <= 2.50:
                res_txt = f"繳出防禦率 {era:.2f} 的優異壓制"
            elif era is not None and era <= 4.50:
                res_txt = f"防禦率 {era:.2f}"
            else:
                res_txt = "扛下關鍵局數"
            extras = []
            if so >= 3:
                extras.append(f"送出 {so} 次三振")
            if w >= 1:
                extras.append(f"拿下 {w} 勝")
            if sv >= 1:
                extras.append(f"收進 {sv} 次救援")
            elif hld >= 1:
                extras.append(f"進帳 {hld} 次中繼成功")
            if whip is not None and whip <= 0.85 and len(extras) < 2:
                extras.append(f"WHIP 僅 {whip:.2f}")
            extra_str = "、" + "、".join(extras[:2]) if extras else ""
            trait = "以凌厲三振球威著稱" if k_rt >= ctrl + 6 else ("以精準控球與穩定節奏見長" if ctrl >= k_rt + 6 else "球威與控球兼具")
            return f"{badge}{sea} WBC {nat}代表隊{head_role}，本屆{role_act}{ip_txt}{res_txt}{extra_str}，{trait}。"
        elif g > 0 and ip > 0:
            if era is not None and era == 0.0:
                perf = f"登板 {_fmt_ip(ip)} 局無失分" + (f"飆出 {so} K" if so >= 2 else "")
            else:
                perf = f"後援登板 {g} 場主投 {_fmt_ip(ip)} 局" + (f"送出 {so} K" if so >= 2 else "")
            trait = "以高三振率速球與變化球壓制打者" if k_rt >= 76 else ("以精準進壘點製造滾地球出局" if ctrl >= 76 else "隨時待命支援牛棚短局數調度")
            return f"{sea} WBC {nat}代表隊{head_role}，本屆{perf}，{trait}。"
        else:
            trait = "具備頂尖三振球威" if k_rt >= 78 else ("以精準控球與危機處理見長" if ctrl >= 78 else ("壓制力穩定" if era_q >= 78 else "提供牛棚輪替彈性"))
            return f"{sea} WBC {nat}代表隊{head_role}，入選本屆經典賽國家隊投手群，{trait}。"
    else:
        g   = safe_int(d.get("BAT_G"), 0)
        ab  = safe_int(d.get("BAT_AB"), 0)
        h   = safe_int(d.get("BAT_H"), 0)
        hr  = safe_int(d.get("BAT_HR"), 0)
        rbi = safe_int(d.get("BAT_RBI"), 0)
        bb  = safe_int(d.get("BAT_BB"), 0)
        sb  = safe_int(d.get("BAT_SB"), 0)
        avg = _safe_float(d.get("BAT_AVG"))
        ops = _safe_float(d.get("BAT_OPS"))
        pwr = safe_int(d.get("RTG_POWER"), 65)
        spd = safe_int(d.get("RTG_SPEED"), 65)
        eye = safe_int(d.get("RTG_EYE"), 65)
        con = safe_int(d.get("RTG_CONTACT"), 65)
        def_ov = DEF_OVERRIDES.get(en, 0)
        primary_pos = pos.split("/")[0] if "/" in pos else pos

        badge = ""
        if ab >= 10 and ops is not None and ops >= 1.000:
            badge = f"<hl>單屆 OPS {ops:.3f} 火力全開</hl> "
        elif hr >= 2:
            badge = f"<hl>單屆 {hr} 轟長打重砲</hl> "
        elif def_ov >= 92:
            badge = f"<hl>金手套級守備大師</hl> "

        if ab >= 6:
            bits = []
            if avg is not None and avg >= 0.280:
                bits.append(f"繳出 {_fmt_avg(avg)} 打擊率")
            elif h >= 3:
                bits.append(f"敲出 {h} 支安打")
            if hr >= 1:
                bits.append(f"{hr} 轟")
            if rbi >= 2:
                bits.append(f"{rbi} 分打點")
            if ops is not None and ops >= 0.850 and len(bits) < 3:
                bits.append(f"OPS {ops:.3f}")
            elif bb >= 3 and len(bits) < 3:
                bits.append(f"選到 {bb} 次保送")
            elif sb >= 2 and len(bits) < 3:
                bits.append(f"跑出 {sb} 次盜壘")

            if bits:
                lead = bits[0]
                rest = bits[1:3]
                if not lead.startswith(("繳出", "敲出", "選到", "跑出")):
                    lead = "繳出 " + lead
                stat_txt = f"出賽 {g} 場{lead}" + ("、" + "、".join(rest) if rest else "")
            else:
                stat_txt = f"出賽 {g} 場扛起先發打線與守備任務"

            is_speed_pos = primary_pos in ("CF", "LF", "RF", "OF", "SS", "2B", "UT")
            if def_ov >= 90:
                trait = "並以金手套級守備範圍穩固防區"
            elif pwr >= 80 and (pwr >= spd - 4 or hr >= 1):
                trait = "具備一棒改變戰局的長打爆發力"
            elif (sb >= 2) or (is_speed_pos and spd >= 85 and pwr < 80):
                trait = "以敏捷腳程與壘間破壞力撕裂防線"
            elif eye >= 82 or bb >= 4:
                trait = "以沉穩選球與纏鬥能力持續製造上壘機會"
            elif con >= 78:
                trait = "以細膩擊球手感串聯打線攻勢"
            else:
                trait = "攻守均衡扮演國家隊中堅戰力"
            return f"{badge}{sea} WBC {nat}代表隊{head_role}，本屆{stat_txt}，{trait}。"
        elif g > 0 and ab > 0:
            if h >= 1:
                stat_txt = f"出賽 {g} 場敲出 {h} 支安打" + (f"含 {hr} 轟" if hr >= 1 else (f"、貢獻 {rbi} 分打點" if rbi >= 1 else ""))
            elif bb >= 1:
                stat_txt = f"出賽 {g} 場選到 {bb} 次保送"
            else:
                stat_txt = f"出賽 {g} 場支援替補打擊與守備調度"
            trait = "以紮實守備與跑壘機動性提供板凳價值" if def_ov >= 85 or (spd >= 78 and primary_pos not in ("1B", "DH", "C")) else ("以長打威脅擔任關鍵代打選項" if pwr >= 78 else "隨時待命補強國家隊陣容深度")
            return f"{badge}{sea} WBC {nat}代表隊{head_role}，本屆{stat_txt}，{trait}。"
        else:
            trait = "以頂級守備與經驗支援國家隊調度" if def_ov >= 85 else ("兼具速度與多守位機動性" if spd >= 78 and primary_pos not in ("1B", "DH", "C") else "入選本屆經典賽陣容提供板凳調度彈性")
            return f"{badge}{sea} WBC {nat}代表隊{head_role}，{trait}。"


# ── entry ─────────────────────────────────────────────────────────────────────

def make_player_dict(d: dict) -> dict:
    pos = (d["pos"] or "OF").strip()
    is_p = pos in PITCHER_POS
    name_zh = (d["name_zh"] or "").strip()
    name_en = (d["name_en"] or "").strip()
    display = name_zh if name_zh else name_en
    # Apply rating corrections before computing stats, skills and story.
    ovr = max(safe_int(d["RTG_OVR"]), OVR_FLOOR.get(name_en, 0))
    ovr = min(99, min(ovr, OVR_CEILING.get(name_en, 99)) + OVR_SHIFT)
    d = {**d, "RTG_OVR": ovr}
    sea = d["season"]
    player = {
        "name": display,
        "year": int(sea) if sea else None,
        "en": name_en,
        "nat": NAT_TO_FLAG.get(d["nat"], "🌐"),
        "pos": pos.split("/") if "/" in pos else pos,
        "av": POS_AV.get(pos, "⚾"),
        "rar": ovr_to_rar(ovr),
        "ovr": ovr,
        "pit": is_p,
        "era": [int(sea)] if sea else [],
        "stats": pit_stats(d) if is_p else bat_stats(d),
        "story": make_story(d, is_p),
        "skills": make_skills(d, is_p),
        "excel": excel_stats(d, is_p),
    }
    if not is_p:
        player["power"] = bat_power(d)
    number = jersey_text(d.get("jersey"))
    if number:
        player["jersey"] = number
    return player


def jersey_text(value) -> str:
    """Excel 背號轉成一至兩位數字字串；空白或不合理就略過。"""
    if value is None or isinstance(value, bool) or str(value).strip() == "":
        return ""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return ""
    if not number.is_integer() or not 0 <= number <= 99:
        return ""
    return str(int(number))


# ── main ──────────────────────────────────────────────────────────────────────

def regular_players() -> list[dict]:
    with closing(load_workbook(XLSX, read_only=True)) as wb:
        return read_roster(wb["Sheet1"].values)


def read_roster(rows) -> list[dict]:
    headers = next(rows)
    col = {h: i for i, h in enumerate(headers) if h}
    RTG = ["RTG_CONTACT","RTG_POWER","RTG_EYE","RTG_SPEED","RTG_BAT",
           "RTG_CTRL","RTG_K","RTG_ERA_Q","RTG_PIT","RTG_OVR"]
    RAW_STATS = [src for src, _ in BAT_EXCEL_FIELDS + PIT_EXCEL_FIELDS]

    required = {"nationality", "season", "section", "player_name", "player_name_zh", "POS", *RTG, *RAW_STATS}
    if required - col.keys():
        raise ValueError(f"Excel 缺少欄位 {sorted(required - col.keys())}")

    by_nat: dict[str, list[dict]] = defaultdict(list)
    for number, row in enumerate(rows, 2):
        if not any(v is not None for v in row):
            continue
        nat = row[col["nationality"]]
        if nat not in NAT_TO_FLAG or any(row[col[key]] in (None, "") for key in ("player_name", "season", "RTG_OVR")):
            raise ValueError(f"Excel 第 {number} 列的國家、姓名、年份或評分有誤")
        d = {
            "nat":     nat,
            "season":  row[col["season"]],
            "section": row[col["section"]] or "Pitchers",
            "name_en": row[col["player_name"]],
            "name_zh": row[col["player_name_zh"]],
            "pos":     row[col["POS"]] or "OF",
            "team":    row[col["team"]] if "team" in col else None,
            "league":  row[col["league"]] if "league" in col else None,
            "bats":    row[col["bats"]] if "bats" in col else None,
            "throws":  row[col["throws"]] if "throws" in col else None,
            "jersey":  row[col["jersey_no"]] if "jersey_no" in col else None,
            **{rc: row[col[rc]] for rc in RTG},
            **{rc: row[col[rc]] for rc in RAW_STATS},
        }
        by_nat[nat].append(d)

    players = []
    for nat in NAT_TO_FLAG:
        rows = by_nat[nat]
        if not rows:
            raise ValueError(f"Excel 缺少 {nat} 一般卡")
        # Group by section
        by_sec: dict[str, list[dict]] = defaultdict(list)
        for d in rows:
            sec = d["section"]
            if sec not in SECTION_ORDER:
                pos = d["pos"] or ""
                if pos in PITCHER_POS:       sec = "Pitchers"
                elif pos == "C":             sec = "Catchers"
                elif pos == "DH":            sec = "Designated Hitter"
                elif pos in ("LF","CF","RF","OF"): sec = "Outfielders"
                else:                        sec = "Infielders"
            by_sec[sec].append(d)

        for sec in by_sec:
            by_sec[sec].sort(key=lambda x: (x["season"], -safe_int(x["RTG_OVR"])))

        for sec in SECTION_ORDER:
            players.extend(make_player_dict(d) for d in by_sec[sec])
    return players


def validate_legends(cards: list[dict], nations: list[dict]) -> None:
    if len(nations) != len(NAT_TO_FLAG) or {n["flag"] for n in nations} != set(NAT_TO_FLAG.values()):
        raise ValueError("國家清單與工作簿設定不符")
    expected = set()
    for nation in nations:
        names = nation["legends"]
        if len(names) != 3 or len(set(names)) != 3:
            raise ValueError(f"{nation['name']} 須指定三名不同的傳奇隊長")
        expected.update((nation["flag"], name) for name in names)

    if not isinstance(cards, list) or not all(isinstance(c, dict) for c in cards):
        raise ValueError("傳奇設定須為卡片陣列")
    seen = set()
    for card in cards:
        name = card.get("name", "")
        key = (card.get("nat"), name)
        if key not in expected or key in seen:
            raise ValueError(f"傳奇卡重複或與國家名單不符 {key}")
        seen.add(key)
        number = card.get("jersey")
        if not isinstance(number, str) or not re.fullmatch(r"[0-9]{1,2}", number):
            raise ValueError(f"{name} 背號須為一至兩位數字字串")
        year = card.get("year")
        if (card.get("rar") != "x" or card.get("ovr") != 99 or type(year) is not int
                or not name.endswith(f"[{year} 傳奇]") or card.get("era") != [year]
                or card.get("edition", "wbc") not in ("wbc", "career")):
            raise ValueError(f"{name} 卡別、年份或 OVR 不符")
        stats = card.get("stats")
        if not isinstance(stats, list) or len(stats) != 5 or any(type(v) is not int or not 0 <= v <= 99 for v in stats):
            raise ValueError(f"{name} 須有五項有效能力值")
        if not all(isinstance(card.get(k), str) and card[k].strip() for k in ("en", "av", "story")):
            raise ValueError(f"{name} 缺少英文名、圖示或卡片介紹")
        positions = card.get("pos")
        if isinstance(positions, str):
            positions = [positions]
        if (not isinstance(positions, list) or not positions or type(card.get("pit")) is not bool
                or any(pos not in (POS_AV.keys() - {"P", "SP/RP"}) or (pos in PITCHER_POS) != card["pit"] for pos in positions)):
            raise ValueError(f"{name} 守位與投打類型不符")
        skills = card.get("skills")
        if not isinstance(skills, list) or len(skills) != 3 or any(
            not isinstance(skill, dict) or not all(isinstance(skill.get(k), str) and skill[k].strip()
                                                   for k in ("i", "n", "d")) for skill in skills
        ):
            raise ValueError(f"{name} 須有三項完整技能")
    if expected - seen:
        raise ValueError(f"缺少傳奇卡 {sorted(expected - seen)}")


# 統一名字寫法後仍沿用舊編號，玩家存檔裡的卡才不會遺失
KEPT_IDS = {
    ("胡智爲", 2023): "2qd5-2qd8-胡智為-2023",
    ("藤川球兒", 2009): "2qcv-2qd1-藤川球児-2009",
    ("鄭大炫", 2009): "2qcw-2qd3-鄭大鉉-2009",
}


def build_catalog() -> list[dict]:
    legends = json.loads(LEGEND_FILE.read_text(encoding="utf-8"))
    validate_legends(legends, json.loads(NATIONS.read_text(encoding="utf-8")))
    players = regular_players() + legends
    keys = set()
    for p in players:
        key = (p["name"], p["year"])
        if key in keys:
            raise ValueError(f"球員姓名與年份重複 {key}")
        keys.add(key)
    by_key = {(p["name"], p["year"]): p for p in players}
    for key, old_id in KEPT_IDS.items():
        by_key[key]["id"] = old_id
    return players


def write_atomic(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    f = NamedTemporaryFile(dir=path.parent, delete=False)
    temp = Path(f.name)
    try:
        with f:
            f.write(content)
        temp.chmod(0o644)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def generate(*, check=False, legacy_js=False) -> None:
    players = build_catalog()
    payload = (json.dumps(players, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode()
    # Vercel runs Node tests without the Python data dependencies.
    files = {
        "scripts/source/wbc_roster.xlsx": XLSX.read_bytes(),
        "scripts/source/legends.json": LEGEND_FILE.read_bytes(),
        "scripts/gen_player_js.py": Path(__file__).read_bytes(),
        "data/players.json": payload,
    }
    digests = {key: hashlib.sha256(data).hexdigest() for key, data in files.items()}
    outputs = {OUTPUT_JSON: payload, LOCK_FILE: (json.dumps(digests, indent=2) + "\n").encode()}
    if legacy_js:
        outputs[OUTPUT] = b"window.RAW_ALL_PLAYERS=" + payload + b";\n"
    for path, content in outputs.items():
        if path.is_file() and path.read_bytes() == content:
            continue
        if check:
            raise ValueError(f"{path.name} 與來源不符，請執行 python3 scripts/gen_player_js.py")
        write_atomic(path, content)
    print(f"已核對 {len(players)} 張球員卡，含 {sum(p['rar']=='x' for p in players)} 張傳奇卡")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="僅比對，不修改檔案")
    parser.add_argument("--legacy-js", action="store_true", help="另外輸出舊版 players-all.js")
    try:
        generate(**vars(parser.parse_args()))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        parser.error(str(exc))
