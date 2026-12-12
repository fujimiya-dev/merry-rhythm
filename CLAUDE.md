# ジングルベル・ジェスチャー（micro:bit リズムゲーム）

## このプロジェクトについて
- micro:bit V2 で動くクリスマスのリズムゲーム。MakeCode（Static TypeScript）で書いている
- プログラムは `main.ts` の1ファイル
- 普通の TypeScript ではなく MakeCode の Static TypeScript。npm パッケージ、async/await、クラスの一部機能などは使えない

## ビルドと書き込み
- 変更したら必ず `mkc build` を実行して、エラーがないか確認する
- micro:bit に書き込むときは `mkc -d`（USBでつないでいるとき）
- シミュレーターは `mkc serve`（http://127.0.0.1:7001）。ただしジェスチャーセンサーは試せない

## 配線（変えないこと）
| 部品 | 口 | プログラム |
| --- | --- | --- |
| ジェスチャーセンサー | I2C | `grove.initGesture()` / `grove.onGesture` |
| LEDテープ（NeoPixel 18個） | P0 | `neopixel.create(DigitalPin.P0, LANE, ...)` |
| 4桁ディスプレイ | P1 | `grove.createDisplay(DigitalPin.P1, DigitalPin.P15)` |
| タップパッド（アルミホイル） | P2 | `control.onEvent(EventBusSource.MICROBIT_ID_IO_P2, EventBusValue.MICROBIT_BUTTON_EVT_DOWN, ...)`（静電容量モード。さわった瞬間に反応） |

## ゲームのルール
- LEDテープは1本。左のふちを下から登り、てっぺんで折り返して右のふちを下りる（0〜8番＝左側、9〜17番＝右側。8番と9番がてっぺん）
- タップノーツ：ツリー全体が金色にだんだん明るくなり、いちばん明るい瞬間にタップ（判定の幅せまい）
- ジェスチャーノーツ（判定の幅広め）：上＝両側を下から上へ、下＝両側を上から下へ、左＝左側だけ昇る、右＝右側だけ昇る
- ジェスチャーノーツが流れている間はタップノーツを出さない
- 判定は GOOD と MISS だけ。GOOD は 100点 × コンボ倍率（1〜4:×1、5〜9:×1.5、10〜:×2）、フルコンボで +500
- ランク S（90%〜）/ A（70%〜）/ B（50%〜）/ C
- 曲はジングルベルのサビ。難易度は1つ（ボタンAでスタート）

## 書き方のお願い
- コメントは日本語で書く
- 調整用の値（`stepMs`、判定の幅など）はファイルの先頭にまとめておく
- ジェスチャーの処理の中で `basic.showIcon` などを使うときは、止まらないよう第2引数に `0` を渡す

## 設計資料
- 詳しい設計は `docs/` にある。作業の前に `docs/README.md` を読み、必要なファイルを参照する
- ゲーム仕様は `docs/03_game_spec.md`、プログラムの構成は `docs/04_software.md`
- 仕様を変えたら、`docs/` の該当ファイルと `docs/06_decisions.md`（理由）も更新する
