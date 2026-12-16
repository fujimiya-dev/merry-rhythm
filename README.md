# Merry Rhythm

![Merry Rhythm の写真。虹色に光るサンタのオブジェと、手前に操作ボックス](docs/images/merry-rhythm.jpg)

> このページを開く [https://fujimiya-dev.github.io/merry-rhythm/](https://fujimiya-dev.github.io/merry-rhythm/)

micro:bit V2 で動くクリスマスのリズムゲームです。サンタのオブジェのふちに付けた LED テープの光（ノーツ）に合わせて、操作ボックスの銅色のパッドをタップしたり、その上で手を振ったりします。曲は「ジングルベル」のサビです。

## 遊び方

1. ボタン A を押すとスタート（「GO」と表示）。途中でやめたいときはボタン B
2. **タップノーツ**：拍に合わせて、サンタ全体が金色にパッと光ります。光ったら、操作ボックスのパッド（銅箔）をタップ
3. **ジェスチャーノーツ**：拍に合わせて白い光が伸び始めます。伸び始めたら、光の動きと同じ向きに、パッドの真ん中のセンサーの上で手を振ります
   - 両側を下から上へ → 上
   - 両側を上から下へ → 下
   - 左側だけ昇る → 左
   - 右側だけ昇る → 右
4. 当たれば GOOD（micro:bit に ✓）、取りのがすと MISS（✗）。スコアは4桁ディスプレイに出ます
5. 曲が終わると、スコア・ランク（S / A / B / C）・最大コンボを表示。サンタがランクの色に光ります

ノーツは1拍に1つで、ずっと「タップ・タップ・タップ・ジェスチャー」のくり返しです。ジェスチャーの向きは毎回変わります。

スコアは GOOD 1つにつき 100 点で、満点は 3,200 点（32ノーツ）です。ランクはミスの数で決まります。

| ミスの数 | ランク | サンタの色 |
| --- | --- | --- |
| 0 | S | 金 |
| 1〜5 | A | 緑 |
| 6〜10 | B | 青 |
| 11以上 | C | 赤 |

## 使う部品と配線

| 部品 | つなぐ口 |
| --- | --- |
| micro:bit V2 ＋ ワークショップモジュール | — |
| Grove ジェスチャーセンサー（PAJ7620U2） | I2C |
| NeoPixel LED テープ（全部で 30 個。サンタに使うのはケーブルと反対の端の 18 個、片側 9 個） | P0 |
| Grove 4 桁ディスプレイ（TM1637） | P1 |
| タップパッド（銅箔、ワニ口クリップ） | P2 |

micro:bit・ディスプレイ・パッド・センサーは1つの操作ボックスにまとめ、LED テープだけを箱の後ろから出してサンタのオブジェにつなぎます。クリスマスグッズはサンタのオブジェ（200円）だけです。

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
* **https://github.com/fujimiya-dev/merry-rhythm** を貼り付けてインポートをクリックしてください

## 設計資料

ゲームの仕様・ハードウェア・決めたことの理由は [docs/](docs/README.md) にまとめています。

#### メタデータ (検索、レンダリングに使用)

* for PXT/microbit
<script src="https://makecode.com/gh-pages-embed.js"></script><script>makeCodeRender("{{ site.makecode.home_url }}", "{{ site.github.owner_name }}/{{ site.github.repository_name }}");</script>
