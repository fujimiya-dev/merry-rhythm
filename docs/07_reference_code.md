# 07 完成版のプログラム全文（`main.ts` の写し）

2026-12-16 時点の完成版。実際に使うのはリポジトリ直下の `main.ts`。`main.ts` が壊れたときや、見比べたいときに使う。`main.ts` を変えたら、ここも新しくする。

```typescript
// ===== 設定（ここを調整する） =====
const STRIP_LEN = 30     // LEDテープ全体のLEDの数（ケーブル側が0番）
const LANE = 18          // ツリーに使うLEDの数。テープのいちばん最後（ケーブルと反対の端）の LANE 個を使う（左のふちを登って、てっぺんで折り返し、右のふちを下りる）
const TRAVEL = 14        // タップノーツを出してから拍に着く（光る）までのコマ数。曲はこのぶん遅れて始まる（14コマ＝1.4秒）
const GES_TRAVEL = 6     // ジェスチャーノーツのゲージが満ちるまでのコマ数（6コマ＝0.6秒）。ゲージは拍ちょうどに伸び始める
let stepMs = 200         // 1ステップの時間（1拍＝4ステップ）。大きいほどゆっくり
const TAP_FLASH = 2      // タップノーツが拍の頭でパッと光っている長さ（コマ）。2コマ＝0.2秒
// 判定の幅（1コマ＝0.1秒）。ゆるめにしてある
// タップは1拍（8コマ）おきなので、前＋後＋1 が 8 以下ならとなりのノーツと幅が重ならない
// （重なったときは「いちばん近いノーツ」を判定する）
const TAP_EARLY = 3      // タップの判定の幅（前）0.3秒。曲に合わせて少し早めに叩いてもOK
const TAP_LATE = 4       // タップの判定の幅（後）0.4秒。光ったのを見てから叩くと遅れるので後ろを広め
const GES_EARLY = 6      // ジェスチャーの判定の幅（満ちる前）0.6秒。GES_TRAVEL と同じ＝ゲージが伸び始めた瞬間（拍）からOK
const GES_LATE = 20      // ジェスチャーの判定の幅（満ちた後）2.0秒。センサーの遅れや振りおくれを見込む（次のジェスチャーまで3.2秒あるので重ならない）
const GOOD_POINT = 100   // GOOD 1回の点数（コンボ倍率・ボーナスなし）。32ノーツで満点 3,200
// ランクはミスの数で決める：0ミス＝S、RANK_A_MISS まで＝A、RANK_B_MISS まで＝B、それより多い＝C
const RANK_A_MISS = 5
const RANK_B_MISS = 10
const VOLUME_PERCENT = 60   // 音の大きさ（もとの音量に対する割合％。60＝60％）
const MUTE = false       // true にすると音を消す（一時的なミュート。音を出すときは false に戻す）

// ノーツの種類
const UP = 0
const DOWN = 1
const LEFT = 2
const RIGHT = 3
const TAP = 4

// ===== 部品の準備 =====
let fullStrip = neopixel.create(DigitalPin.P0, STRIP_LEN, NeoPixelMode.RGB)
fullStrip.setBrightness(40)              // range より前に決める（range は明るさを写して作られる）
fullStrip.clear()
fullStrip.show()
// ツリーに使うのはテープの最後の LANE 個（右端詰め）。strip の 0番＝テープの STRIP_LEN - LANE 番
// （strip.show() はテープ全体を送るので、使わないLEDは消えたまま）
let strip = fullStrip.range(STRIP_LEN - LANE, LANE)
let display = grove.createDisplay(DigitalPin.P1, DigitalPin.P15)
grove.initGesture()
pins.touchSetMode(TouchTarget.P2, TouchTargetMode.Capacitive)   // アルミホイル1枚でタッチできるように
// 音量（MUTE のときは 0、それ以外はもとの音量の VOLUME_PERCENT ％）
if (MUTE) music.setVolume(0)
else music.setVolume(Math.idiv(music.volume() * VOLUME_PERCENT, 100))

const HALF = Math.idiv(LANE, 2)   // 片側のLEDの数（下から 0〜HALF-1、HALF-1 がてっぺん）

// プレイ中のLEDテープは譜面だけを出す（判定は micro:bit、スコアは4桁ディスプレイで出す）
const GOLD = neopixel.rgb(255, 160, 0)                  // タップノーツ
const WHITE = neopixel.colors(NeoPixelColors.White)     // ジェスチャーノーツ（4方向とも白。向きは動きで見分ける）
// 結果発表のツリーの色（S＝金、A＝緑、B＝青、C＝赤）
const GREEN = neopixel.colors(NeoPixelColors.Green)
const RED = neopixel.colors(NeoPixelColors.Red)
const BLUE = neopixel.colors(NeoPixelColors.Blue)
const GAUGE_PCT = 40     // ジェスチャーのゲージの明るさ（％）。伸び始めから満ちるまで同じ明るさ（強く光るのはタップだけ）
const JUDGE_SHOW = 3     // micro:bit の ✓／✗ を出しておくコマ数（約0.2〜0.3秒でパッと消す。続けて GOOD でも毎回点滅して見える）

// ===== ジングルベル（サビ） =====
const C = 523
const D = 587
const E = 659
const F = 698
const G = 784
const melody = [E, E, E, E, E, E, E, G, C, D, E,
    F, F, F, F, F, E, E, E, E, E, D, D, E, D, G,
    E, E, E, E, E, E, E, G, C, D, E,
    F, F, F, F, F, E, E, E, E, G, G, F, D, C]
const lengths = [2, 2, 4, 2, 2, 4, 2, 2, 3, 1, 8,
    2, 2, 3, 1, 2, 2, 2, 1, 1, 2, 2, 2, 2, 4, 4,
    2, 2, 4, 2, 2, 4, 2, 2, 3, 1, 8,
    2, 2, 3, 1, 2, 2, 2, 1, 1, 2, 2, 2, 2, 8]

let songLen = 0
for (let i = 0; i < lengths.length; i++) songLen += lengths[i]
let toneAt: number[] = []
let durAt: number[] = []
for (let i = 0; i < songLen; i++) { toneAt.push(0); durAt.push(0) }
let p = 0
for (let i = 0; i < melody.length; i++) {
    toneAt[p] = melody[i]
    durAt[p] = lengths[i]
    p += lengths[i]
}

// ===== 譜面 =====
// 4分の4拍子。「みみみーみみみー」で1小節（16ステップ）、1拍＝4ステップ（0.8秒）。
// 1拍1ノーツ：どの小節も「1拍目タップ、2拍目タップ、3拍目タップ、4拍目ジェスチャー（向きはランダム）」。
// のばす音の途中の拍にもノーツを置く（音はのびている）。
const BEAT = 4      // 1拍のステップ数
const BAR = 16      // 1小節のステップ数
function makeChart(): number[] {
    let c: number[] = []
    for (let s = 0; s < songLen; s++) c.push(-1)
    for (let s = 0; s < songLen; s += BEAT) {
        if (s % BAR == BAR - BEAT) c[s] = randint(0, 3)   // 4拍目
        else c[s] = TAP                                     // 1〜3拍目
    }
    return c
}

// ===== ゲームの状態 =====
let notePos: number[] = []
let noteType: number[] = []
let noteDone: boolean[] = []   // 判定ずみ（もう判定しない・MISSにしない。光は端に着くまで出す）
let chart: number[] = []
let score = 0
let combo = 0
let maxCombo = 0
let missCount = 0
let playing = false
let quitRequested = false   // ボタンBで中断をたのまれたら true
let judgeTimer = 0          // ✓／✗ を消すまでの残りコマ数（0 のときは何も出していない）

// ===== 便利な関数 =====
// 片側の「下からq番目」のLEDを光らせる
function leftAt(q: number, c: number) {
    if (q >= 0 && q < HALF) strip.setPixelColor(q, c)
}
function rightAt(q: number, c: number) {
    if (q >= 0 && q < HALF) strip.setPixelColor(LANE - 1 - q, c)
}
// 色を暗くする（ジェスチャーのゲージ用）
function dim(c: number, pct: number): number {
    let r = (c >> 16) & 255
    let g = (c >> 8) & 255
    let b = c & 255
    return neopixel.rgb(Math.idiv(r * pct, 100), Math.idiv(g * pct, 100), Math.idiv(b * pct, 100))
}
function isTap(kind: number): boolean {
    return kind == TAP
}
// ノーツが出てから端に着く（判定の瞬間）までのコマ数
function travelOf(kind: number): number {
    if (isTap(kind)) return TRAVEL
    return GES_TRAVEL
}
function inWindow(i: number): boolean {
    let pos = notePos[i]
    if (isTap(noteType[i])) return pos >= TRAVEL - TAP_EARLY && pos <= TRAVEL + TAP_LATE
    return pos >= GES_TRAVEL - GES_EARLY && pos <= GES_TRAVEL + GES_LATE
}
function lateLimit(kind: number): number {
    if (isTap(kind)) return TRAVEL + TAP_LATE
    return GES_TRAVEL + GES_LATE
}

// ===== ノーツを描く =====
// 片側の1つのLED（下からq番目）に、ノーツの向きどおりに光を置く
function drawGestureAt(kind: number, q: number, col: number) {
    if (kind == UP) { leftAt(q, col); rightAt(q, col) }
    if (kind == DOWN) { leftAt(HALF - 1 - q, col); rightAt(HALF - 1 - q, col) }
    if (kind == LEFT) leftAt(q, col)
    if (kind == RIGHT) rightAt(q, col)
}
// ゲージ式：通ったところは光ったまま残り、だんだん伸びる。明るさは満ちるまで同じ（ピカッと光らせると、すぐ後のタップの金色とまぎらわしい）
function drawGesture(kind: number, pos: number) {
    let q = Math.idiv(pos * (HALF - 1), GES_TRAVEL)   // コマの位置（0〜GES_TRAVEL）→ LEDの位置（0〜HALF-1）
    let c = dim(WHITE, GAUGE_PCT)
    for (let i = 0; i <= q; i++) drawGestureAt(kind, i, c)
}
// タップノーツが光っているか：拍の頭（pos == TRAVEL）でパッと光り、TAP_FLASH コマでパッと消える
function tapLit(pos: number): boolean {
    return pos >= TRAVEL && pos < TRAVEL + TAP_FLASH
}
// タップノーツが1つでも光っていたら、ツリー全体を金色（100％）にする
function drawTaps() {
    for (let i = 0; i < notePos.length; i++) {
        if (isTap(noteType[i]) && tapLit(notePos[i])) {
            for (let j = 0; j < LANE; j++) strip.setPixelColor(j, GOLD)
            return
        }
    }
}
// 光を出し終わるコマ（判定ずみのノーツはここを過ぎたら消す）
function drawEnd(kind: number): number {
    if (isTap(kind)) return TRAVEL + TAP_FLASH - 1
    return GES_TRAVEL
}

// ===== MISS =====
function miss() {
    combo = 0
    missCount++
    basic.showIcon(IconNames.No, 0)
    judgeTimer = JUDGE_SHOW
}

// ===== 判定 =====
// move：0〜3＝ジェスチャーの向き、4＝タップ
function judge(move: number) {
    if (!playing) return
    let best = -1
    for (let i = 0; i < notePos.length; i++) {
        if (noteDone[i]) continue                         // 判定ずみは無視
        if (isTap(noteType[i]) != isTap(move)) continue   // 種類ちがいは無視
        if (!inWindow(i)) continue
        // 端に着く瞬間にいちばん近いノーツを選ぶ。同じ近さなら先に来たほう（pos が大きいほう）
        if (best < 0) { best = i; continue }
        let d = Math.abs(notePos[i] - travelOf(noteType[i]))
        let bd = Math.abs(notePos[best] - travelOf(noteType[best]))
        if (d < bd || (d == bd && notePos[i] > notePos[best])) best = i
    }
    if (best < 0) return
    // ジェスチャーの向きちがいは MISS にせず無視する（判定の幅の間なら、もう一度振ればよい）
    if (noteType[best] != move) return
    combo++                                               // GOOD
    if (combo > maxCombo) maxCombo = combo
    score += GOOD_POINT
    basic.showIcon(IconNames.Yes, 0)
    judgeTimer = JUDGE_SHOW
    noteDone[best] = true      // 消さずに判定ずみにする（光は譜面どおり最後まで出す）
    display.show(score)
}

grove.onGesture(GroveGesture.Up, function () { judge(UP) })
grove.onGesture(GroveGesture.Down, function () { judge(DOWN) })
grove.onGesture(GroveGesture.Left, function () { judge(LEFT) })
grove.onGesture(GroveGesture.Right, function () { judge(RIGHT) })
// さわった瞬間に判定する（onPinPressed は指を離したときに反応するので遅れる）
// ピンには「さわった瞬間」のブロックがないので、onPinPressed の中身と同じことを DOWN で行う
input.pinIsPressed(TouchPin.P2)   // P2 をタッチ検出モードにする（onPinPressed も中でこれをしている）
control.onEvent(EventBusSource.MICROBIT_ID_IO_P2, EventBusValue.MICROBIT_BUTTON_EVT_DOWN, function () { judge(TAP) })

// ===== ノーツを出す =====
function addNote(kind: number) {
    notePos.push(0)
    noteType.push(kind)
    noteDone.push(false)
}

// ===== ゲーム本体 =====
function startGame() {
    if (playing) return
    playing = true
    quitRequested = false
    score = 0
    combo = 0
    maxCombo = 0
    missCount = 0
    judgeTimer = 0
    notePos = []
    noteType = []
    noteDone = []

    chart = makeChart()

    display.show(0)
    strip.clear()
    strip.show()
    basic.showString("GO", 80)

    const tickMs = Math.idiv(stepMs, 2)          // 光は半ステップ（1コマ）ごとに動く
    const total = songLen * 2 + TRAVEL + GES_TRAVEL + GES_LATE + 2
    for (let k = 0; k < total; k++) {
        if (quitRequested) break                 // ボタンBで中断
        // 0. ✓／✗ を出してから JUDGE_SHOW コマたったら消す
        if (judgeTimer > 0) {
            judgeTimer--
            if (judgeTimer == 0) basic.clearScreen()
        }
        // 1. ノーツを1コマ進める
        //    判定ずみ：端を過ぎたら（もう描かないので）消すだけ
        //    まだ：判定の幅を過ぎたら消して MISS
        for (let i = notePos.length - 1; i >= 0; i--) {
            notePos[i]++
            let gone = false
            if (noteDone[i]) gone = notePos[i] > drawEnd(noteType[i])
            else if (notePos[i] > lateLimit(noteType[i])) { gone = true; miss() }
            if (gone) {
                notePos.removeAt(i)
                noteType.removeAt(i)
                noteDone.removeAt(i)
            }
        }
        // 2. タップノーツを出す（TRAVEL コマ後、曲の s ステップ目ちょうどにいちばん明るくなる）
        if (k % 2 == 0) {
            let s = Math.idiv(k, 2)
            if (s < songLen && chart[s] == TAP) addNote(TAP)
        }
        // 3. 曲の時間（kk）：s ステップ目のメロディを鳴らし、ジェスチャーノーツを出す
        //    ジェスチャーは拍ちょうどにゲージが伸び始め、GES_TRAVEL コマ後に満ちる
        let kk = k - TRAVEL
        if (kk >= 0 && kk % 2 == 0) {
            let s = Math.idiv(kk, 2)
            if (s < songLen && chart[s] >= 0 && chart[s] != TAP) addNote(chart[s])
            if (s < songLen && toneAt[s] > 0) {
                let f = toneAt[s]
                let ms = durAt[s] * stepMs - 30
                control.inBackground(function () { music.playTone(f, ms) })
            }
        }
        // 4. LEDテープに描く
        strip.clear()
        drawTaps()
        for (let i = 0; i < notePos.length; i++) {
            if (!isTap(noteType[i]) && notePos[i] <= GES_TRAVEL) drawGesture(noteType[i], notePos[i])
        }
        strip.show()
        basic.pause(tickMs)
    }

    // ===== 中断したとき：結果は出さずに待ち受け画面へ =====
    if (quitRequested) {
        notePos = []
        noteType = []
        noteDone = []
            music.stopAllSounds()
        playing = false
        showIdle()
        return
    }

    // ===== 結果発表 =====
    playing = false
    if (missCount == 0) basic.showString("FULL COMBO", 70)
    display.show(score)
    // ランクはミスの数で決める
    let rank = "C"
    let rankColor = RED
    if (missCount == 0) { rank = "S"; rankColor = GOLD }
    else if (missCount <= RANK_A_MISS) { rank = "A"; rankColor = GREEN }
    else if (missCount <= RANK_B_MISS) { rank = "B"; rankColor = BLUE }
    strip.showColor(rankColor)                   // ツリー全体をランクの色に
    music.startMelody(music.builtInMelody(Melodies.PowerUp), MelodyOptions.Once)
    basic.showString(rank)
    basic.pause(1500)
    basic.showString("COMBO")
    basic.showNumber(maxCombo)
}

// ===== 待ち受け画面 =====
function showIdle() {
    strip.showRainbow(1, 360)
    display.show(0)
    // クリスマスツリー（IconNames にツリーはないので自分で描く）
    basic.showLeds(`
        . . # . .
        . # # # .
        # # # # #
        . # # # .
        # # # # #
        `)
}

input.onButtonPressed(Button.A, function () { startGame() })
// プレイ中にボタンBでゲームを中断する（待ち受け中は何もしない）
input.onButtonPressed(Button.B, function () {
    if (playing) quitRequested = true
})

showIdle()
```
