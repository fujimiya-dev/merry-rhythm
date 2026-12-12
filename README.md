# ジングルベル・ジェスチャー

> このページを開く [https://fujimiya-dev.github.io/jingle-bell-gesture/](https://fujimiya-dev.github.io/jingle-bell-gesture/)

micro:bit V2 で動くクリスマスのリズムゲームです。ツリーに貼った LED テープを流れてくる光（ノーツ）に合わせて、雪だるまのお腹をタップしたり、サンタブーツの上で手を振ったりします。曲は「ジングルベル」のサビです。

## 遊び方

1. ボタン A を押すとスタート（「GO」と表示）
2. **タップノーツ**：ツリー全体が金色にだんだん明るくなります。いちばん明るい瞬間に、雪だるまのお腹（アルミホイル）をタップ
3. **ジェスチャーノーツ**：光の動きと同じ向きに、ブーツの上で手を振ります
   - 両側を下から上へ → 上
   - 両側を上から下へ → 下
   - 左側だけ昇る → 左
   - 右側だけ昇る → 右
4. 当たれば GOOD（micro:bit に ✓）、外れれば MISS（✗）。スコアは4桁ディスプレイに出ます
5. 曲が終わると、スコア・ランク（S / A / B / C）・最大コンボを表示

スコアは GOOD 1つにつき 100 点 × コンボ倍率（1〜4 コンボ：×1、5〜9：×1.5、10〜：×2）です。フルコンボなら +500 点。

## 使う部品と配線

| 部品 | つなぐ口 |
| --- | --- |
| micro:bit V2 ＋ ワークショップモジュール | — |
| Grove ジェスチャーセンサー（PAJ7620U2） | I2C |
| NeoPixel LED テープ（18 個、片側 9 個） | P0 |
| Grove 4 桁ディスプレイ（TM1637） | P1 |
| タップパッド（アルミホイル、ワニ口クリップ） | P2 |

**micro:bit V2 専用です。** V1 ではメモリが足りないため動きません。

## ビルドと書き込み

[MakeCode CLI](https://www.npmjs.com/package/makecode)（`mkc`）を使います。

```sh
npm install -g makecode
mkc install   # 拡張機能を取ってくる
mkc build     # ビルドしてエラーを確認
mkc -d        # USB でつないだ micro:bit に書き込む
mkc serve     # シミュレーター（ジェスチャーとタッチは試せない）
```

## このプロジェクトを編集します

MakeCode でこのリポジトリを編集します。

* [https://makecode.microbit.org/](https://makecode.microbit.org/) を開く
* **読み込む** をクリックし、 **URLから読み込む...** をクリックしてください
* **https://github.com/fujimiya-dev/jingle-bell-gesture** を貼り付けてインポートをクリックしてください

## 設計資料

ゲームの仕様・ハードウェア・決めたことの理由は [docs/](docs/README.md) にまとめています。

#### メタデータ (検索、レンダリングに使用)

* for PXT/microbit
<script src="https://makecode.com/gh-pages-embed.js"></script><script>makeCodeRender("{{ site.makecode.home_url }}", "{{ site.github.owner_name }}/{{ site.github.repository_name }}");</script>
