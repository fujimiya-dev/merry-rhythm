# 04 ソフトウェア

## 開発環境
- Microsoft MakeCode for micro:bit（Static TypeScript）
- 拡張機能：Grove（`github:seeed-studio/pxt-grove#v0.7.5`）。neopixel は Grove の依存として自動で入る（`pxt_modules/neopixel`）
- ローカル開発：MakeCode CLI（`npm install -g makecode`、コマンドは `mkc`）
- micro:bit V2 専用。`pxt.json` に `"disablesVariants": ["mbdal"]` を入れて、V1 向けのビルドを止めている（V1 はメモリが足りず、Grove 拡張機能を入れたプログラムが入らない）
- GitHub：fujimiya-dev/merry-rhythm。ブラウザ版 MakeCode ともこのリポジトリでつながっている（VS Code でプッシュ → ブラウザで「変更を取得（プル）」）

| コマンド | やること |
| --- | --- |
| `mkc install` | 拡張機能を落としてきて補完を効かせる |
| `mkc build` | ビルドしてエラー確認（変更したら必ず実行） |
| `mkc -d` | ビルドして USB の micro:bit に書き込み |
| `mkc serve` | シミュレーター（http://127.0.0.1:7001）。ジェスチャー・タッチは試せない |

## MakeCode（Static TypeScript）の注意
- 普通の TypeScript ではない。npm パッケージ、async/await、ジェネリクスの一部、クラスの一部機能などは使えない
- 整数の割り算は `Math.idiv(a, b)`
- 配列の要素削除は `array.removeAt(i)`
- 並行処理は `control.inBackground(...)`。イベント（`onGesture`、`control.onEvent`、`onButtonPressed`）はそれぞれ別の流れで動く
- イベントの中で `basic.showIcon` などを使うときは第2引数に `0` を渡す（デフォルトだと 600ms 止まり、次の入力が遅れる）
- 色は 24bit の数値（`neopixel.rgb(r,g,b)`、`neopixel.colors(NeoPixelColors.X)`）。暗くするときは r,g,b を取り出して割合をかける（`dim` 関数）
- ブロック表示でも崩れないように書く：1つの `let` / `const` で複数の変数を宣言しない、`type` や `input`（名前空間と同じ名前）を変数名に使わない、`? :`（三項演算子）は `if` で書く

## ファイル構成
| ファイル | 内容 |
| --- | --- |
| `main.ts` | プログラム全部 |
| `pxt.json` | MakeCode の設定（拡張機能・ファイル一覧） |
| `CLAUDE.md` | Claude Code 向けのルール |
| `docs/` | 設計資料（このフォルダ） |

## main.ts の構成（上から順に）
1. **設定**：`STRIP_LEN`, `LANE`, `TRAVEL`, `GES_TRAVEL`, `stepMs`, `TAP_FLASH`, `TAP_EARLY`, `TAP_LATE`, `GES_EARLY`, `GES_LATE`, `GOOD_POINT`, `RANK_A_MISS`, `RANK_B_MISS`, `VOLUME_PERCENT`, `MUTE`、ノーツ番号 `UP=0, DOWN=1, LEFT=2, RIGHT=3, TAP=4`
2. **部品の準備**：fullStrip（P0, 30個, 明るさ40）から最後の18個を `range(STRIP_LEN - LANE, LANE)` で切り出して strip にする（右端詰め。以降はすべて strip を使う）、display（P1/P15）、`grove.initGesture()`、P2 を静電容量モードに。音量を `music.setVolume` で決める（`MUTE` なら 0、ほかはもとの音量の `VOLUME_PERCENT` ％）。`HALF = LANE/2`（片側のLEDの数 = 9）
3. **色**：GOLD（タップ）、WHITE（ジェスチャー）、`GAUGE_PCT`（ゲージの明るさ）、`JUDGE_SHOW`（✓／✗ を出しておくコマ数）、GREEN / RED / BLUE（結果のランクの色）
4. **メロディ**：`melody`（周波数）と `lengths`（ステップ数）→ ステップごとの表 `toneAt[s]`, `durAt[s]` に展開。`songLen` = 128
5. **譜面**：`makeChart()` が 03_game_spec.md のルールで `chart[s]`（-1 / 0〜4）を作る（`BEAT` = 4 ステップおきに置き、小節（`BAR` = 16）の4拍目がジェスチャー）
6. **状態**：`notePos[]`, `noteType[]`, `noteDone[]`（並列配列。`noteDone` は判定ずみ）、`score`, `combo`, `maxCombo`, `missCount`, `judgeTimer`（✓／✗ を消すまでの残りコマ数）, `playing`, `quitRequested`（ボタンBで中断をたのまれたら true）
7. **補助関数**：`leftAt(q,c)`, `rightAt(q,c)`, `dim(c,pct)`, `isTap(kind)`, `travelOf(kind)`（出てから判定の瞬間までのコマ数）, `inWindow(i)`, `lateLimit(kind)`
8. **描画**：`drawGesture(kind,pos)`（`pos` を LED の位置 `q` に変えて、0〜q を `drawGestureAt(kind,i,col)` で光らせるゲージ。明るさはずっと `GAUGE_PCT`）, `drawTaps()`（光っているタップノーツ（`tapLit(pos)`：`TRAVEL ≤ pos < TRAVEL + TAP_FLASH`）があれば全体を金色に）
9. **判定**：`miss()`, `judge(move)`。`grove.onGesture` 4方向と、P2 をさわった瞬間（`control.onEvent` で `MICROBIT_BUTTON_EVT_DOWN`）から呼ぶ。`input.onPinPressed` は指を離したときに反応して遅れるので使わない。かわりに `input.pinIsPressed(TouchPin.P2)` を1回呼んで P2 をタッチ検出モードにしておく（`onPinPressed` も中でこれをしている）
10. **ゲーム本体**：`startGame()`
11. **待ち受け画面**：`showIdle()`（虹色・スコア0・ツリーのアイコン）。起動時と中断したときに呼ぶ
12. **ボタンA** → `startGame()`。**ボタンB** → プレイ中なら `quitRequested = true`

## startGame() のメインループ（1周＝1コマ＝`stepMs/2` ms）
全コマ数：`songLen × 2 + TRAVEL + GES_TRAVEL + GES_LATE + 2`

各コマで、この順番で処理する：
0. **中断の確認**：`quitRequested` なら `break`。`judgeTimer` を1減らし、0 になったら `basic.clearScreen()`（✓／✗ を消す）
1. **ノーツを進める**：全ノーツの `pos++`。判定ずみなら `pos > drawEnd(kind)`（光を出し終わるコマ。タップは `TRAVEL + TAP_FLASH - 1`、ジェスチャーは `GES_TRAVEL`）で消すだけ。まだなら `pos > lateLimit(kind)` で消して `miss()`（配列は後ろから回す）
2. **タップノーツを出す**：コマが偶数なら `s = k/2`。`chart[s] == TAP` なら `addNote(TAP)`（`pos=0`）
3. **曲の時間**：`kk = k - TRAVEL` が 0以上の偶数なら `s = kk/2`。`chart[s]` がジェスチャーなら `addNote(chart[s])`（拍ちょうどにゲージが伸び始める）。`s` の音を `control.inBackground` で鳴らす
4. **描画**：`strip.clear()` → タップ → ジェスチャー → `strip.show()`（判定の光は出さない）
5. `basic.pause(stepMs/2)`

ループのあと、中断したときはノーツを消して `music.stopAllSounds()` → `showIdle()` で終わり。そうでなければ結果発表（03_game_spec.md「画面の流れ」）。

## 調整値
| 値 | 今の値 | こう感じたら |
| --- | --- | --- |
| `stepMs` | 200 | 曲が速すぎる → 250 |
| `TRAVEL` | 14 | ノーツが速すぎて見えない → 増やす（判定とメロディは TRAVEL で計算するので、ずれない） |
| `STRIP_LEN` | 30 | LEDテープ全体の数が変わったら、その数にする |
| `LANE` | 18 | サンタに使うLEDの数が変わったら、その数にする（偶数。片側 = 半分）。テープの最後の LANE 個を使う |
| `TAP_FLASH` | 2 | タップの光が短くて見落とす → 3 に（`TAP_LATE` + 1 まで） |
| `TAP_EARLY` / `TAP_LATE` | 3 / 4 | 早め・遅めにずれてMISS → 片方を増やし、もう片方を減らす（合計＋1 は 8 まで） |
| `GES_EARLY` / `GES_LATE` | 6 / 20 | ジェスチャーがMISSになりやすい → `GES_LATE` を増やす（`GES_TRAVEL` + `GES_LATE` が 32 未満まで。次のジェスチャーと重ならないように） |
| `GAUGE_PCT` | 40 | ジェスチャーの白いゲージが暗い → 増やす（100 まで） |
| `JUDGE_SHOW` | 3 | ✓／✗ が消えるのが早い → 増やす |
| `VOLUME_PERCENT` | 60 | 音が大きい・小さい → 減らす・増やす |
| `MUTE` | false | 一時的に音を消したい → true |
| `RANK_A_MISS` / `RANK_B_MISS` | 5 / 10 | ランクがきびしい → 増やす |
| `fullStrip.setBrightness` | 40 | 電力が足りず色が変・再起動する → 下げる |

## 既知の注意点
- ジェスチャーセンサーは手が通り過ぎ終わってから判定するので 0.2〜0.5 秒遅れる。タイミングが厳しい判定には使わない
- タッチは、銅箔が大きい・線が長いと、さわっていないのに反応することがある
- 何もつないでいないのに P2 がずっと「さわっている」状態になり、タップが効かなくなったことがある。プログラムではなく micro:bit 本体の故障だったようで、交換したら直った
- シミュレーターではジェスチャーとタッチを試せない。実機（`mkc -d`）で確認する
