# 07 設計時点のプログラム全文（スナップショット）

2026-12-09 時点で設計どおりに書いたコード。実際に使うのはリポジトリ直下の `main.ts`。`main.ts` が壊れたときや、設計と見比べたいときに使う。

```typescript
// ===== 設定（ここを調整する） =====
const LANE = 30          // LEDテープの数（左のふちを登って、てっぺんで折り返し、右のふちを下りる）
let stepMs = 200         // 1拍（8分音符）の時間。大きいほどゆっくり
const RAMP = 6           // タップノーツが明るくなり始めてから最大になるまでのコマ数
const TAP_EARLY = 1      // タップの判定の幅（前）
const TAP_LATE = 2       // タップの判定の幅（後）
const GES_EARLY = 2      // ジェスチャーの判定の幅（前）
const GES_LATE = 6       // ジェスチャーの判定の幅（後・センサーの遅れ分）
const FC_BONUS = 500     // フルコンボボーナス

// ノーツの種類
const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, TAP = 4

// ===== 部品の準備 =====
let strip = neopixel.create(DigitalPin.P0, LANE, NeoPixelMode.RGB)
strip.setBrightness(40)
let display = grove.createDisplay(DigitalPin.P1, DigitalPin.P15)
grove.initGesture()
pins.touchSetMode(TouchTarget.P2, TouchTargetMode.Capacitive)   // アルミホイル1枚でタッチできるように

const HALF = Math.idiv(LANE, 2)   // 片側のLEDの数
const HIT = HALF - 1              // 光が端に着くまでのコマ数

// ジェスチャーノーツの色（補助。動きで見分けるのがメイン）
const colors = [
    neopixel.colors(NeoPixelColors.Blue),     // 上
    neopixel.colors(NeoPixelColors.Purple),   // 下
    neopixel.rgb(0, 255, 255),                // 左
    neopixel.colors(NeoPixelColors.White)     // 右
]
const GOLD = neopixel.rgb(255, 160, 0)
const GREEN = neopixel.colors(NeoPixelColors.Green)
const RED = neopixel.colors(NeoPixelColors.Red)
const BLUE = neopixel.colors(NeoPixelColors.Blue)

// ===== ジングルベル（サビ） =====
const C = 523, D = 587, E = 659, F = 698, G = 784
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
// 32拍ごとに、最初の16拍は4拍ごとにタップ、24拍目でジェスチャー。
// ジェスチャーが流れている間はタップを休む。
function makeChart(): number[] {
    let c: number[] = []
    for (let s = 0; s < songLen; s++) c.push(-1)
    for (let s = 0; s < songLen; s++) {
        let r = s % 32
        if (r == 24) c[s] = randint(0, 3)
        else if (s % 4 == 0 && (r < 16)) c[s] = TAP
    }
    return c
}

// ===== ゲームの状態 =====
let notePos: number[] = []
let noteType: number[] = []
let chart: number[] = []
let score = 0
let combo = 0
let maxCombo = 0
let missCount = 0
let maxScore = 0
let flashColor = 0
let flashTimer = 0
let playing = false

// ===== 便利な関数 =====
function mult(c: number): number {
    if (c >= 10) return 2
    if (c >= 5) return 1.5
    return 1
}
// 片側の「下からq番目」のLEDを光らせる
function leftAt(q: number, c: number) {
    if (q >= 0 && q < HALF) strip.setPixelColor(q, c)
}
function rightAt(q: number, c: number) {
    if (q >= 0 && q < HALF) strip.setPixelColor(LANE - 1 - q, c)
}
// 色を暗くする（しっぽ用）
function dim(c: number, pct: number): number {
    let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255
    return neopixel.rgb(Math.idiv(r * pct, 100), Math.idiv(g * pct, 100), Math.idiv(b * pct, 100))
}
function flash(c: number) {
    flashColor = c
    flashTimer = 2
}
function isTap(type: number): boolean {
    return type == TAP
}
function inWindow(i: number): boolean {
    let pos = notePos[i]
    if (isTap(noteType[i])) return pos >= HIT - TAP_EARLY && pos <= HIT + TAP_LATE
    return pos >= HIT - GES_EARLY && pos <= HIT + GES_LATE
}
function lateLimit(type: number): number {
    return isTap(type) ? HIT + TAP_LATE : HIT + GES_LATE
}

// ===== ノーツを描く =====
function drawGesture(type: number, pos: number) {
    let c = colors[type]
    for (let k = 0; k < 3; k++) {             // 頭＋しっぽ2つ
        let q = pos - k                       // 頭から後ろへ
        let col = k == 0 ? c : dim(c, k == 1 ? 40 : 15)
        if (type == UP) { leftAt(q, col); rightAt(q, col) }
        if (type == DOWN) { leftAt(HIT - q, col); rightAt(HIT - q, col) }
        if (type == LEFT) leftAt(q, col)
        if (type == RIGHT) rightAt(q, col)
    }
}
function drawTap(pos: number) {
    let start = HIT - RAMP
    if (pos <= start || pos > HIT) return
    let pct = Math.idiv((pos - start) * 100, RAMP)   // だんだん明るく
    let c = dim(GOLD, pct)
    for (let i = 0; i < LANE; i++) strip.setPixelColor(i, c)
}

// ===== MISS =====
function miss() {
    combo = 0
    missCount++
    flash(RED)
    basic.showIcon(IconNames.No, 0)
}

// ===== 判定 =====
// input：0〜3＝ジェスチャーの向き、4＝タップ
function judge(input: number) {
    if (!playing) return
    let best = -1
    for (let i = 0; i < notePos.length; i++) {
        if (isTap(noteType[i]) != isTap(input)) continue   // 種類ちがいは無視
        if (!inWindow(i)) continue
        if (best < 0 || notePos[i] > notePos[best]) best = i
    }
    if (best < 0) return
    if (noteType[best] == input) {
        combo++                                           // GOOD
        if (combo > maxCombo) maxCombo = combo
        score += Math.round(100 * mult(combo))
        flash(GREEN)
        basic.showIcon(IconNames.Yes, 0)
    } else {
        miss()                                            // ジェスチャーの向きちがい
    }
    notePos.removeAt(best)
    noteType.removeAt(best)
    display.show(score)
}

grove.onGesture(GroveGesture.Up, function () { judge(UP) })
grove.onGesture(GroveGesture.Down, function () { judge(DOWN) })
grove.onGesture(GroveGesture.Left, function () { judge(LEFT) })
grove.onGesture(GroveGesture.Right, function () { judge(RIGHT) })
input.onPinPressed(TouchPin.P2, function () { judge(TAP) })

// ===== ゲーム本体 =====
function startGame() {
    if (playing) return
    playing = true
    score = 0
    combo = 0
    maxCombo = 0
    missCount = 0
    flashTimer = 0
    notePos = []
    noteType = []

    chart = makeChart()
    let noteCount = 0
    for (let s = 0; s < songLen; s++) if (chart[s] >= 0) noteCount++
    maxScore = FC_BONUS
    for (let c = 1; c <= noteCount; c++) maxScore += Math.round(100 * mult(c))

    display.show(0)
    strip.clear()
    strip.show()
    basic.showString("GO", 80)

    const tickMs = Math.idiv(stepMs, 2)          // 光は半拍（1コマ）ごとに動く
    const total = songLen * 2 + HIT + GES_LATE + 2
    for (let k = 0; k < total; k++) {
        // 1. ノーツを1コマ進める（判定の幅を過ぎたらMISS）
        for (let i = notePos.length - 1; i >= 0; i--) {
            notePos[i]++
            if (notePos[i] > lateLimit(noteType[i])) {
                notePos.removeAt(i)
                noteType.removeAt(i)
                miss()
            }
        }
        // 2. 譜面どおりにノーツを出す（端に着くのは HIT コマ後）
        if (k % 2 == 0) {
            let s = Math.idiv(k, 2)
            if (s < songLen && chart[s] >= 0) {
                notePos.push(0)
                noteType.push(chart[s])
            }
        }
        // 3. ノーツが端に着くタイミングでメロディ
        let kk = k - HIT
        if (kk >= 0 && kk % 2 == 0) {
            let s = Math.idiv(kk, 2)
            if (s < songLen && toneAt[s] > 0) {
                let f = toneAt[s]
                let ms = durAt[s] * stepMs - 30
                control.inBackground(function () { music.playTone(f, ms) })
            }
        }
        // 4. LEDテープに描く
        strip.clear()
        for (let i = 0; i < notePos.length; i++) {
            if (isTap(noteType[i])) drawTap(notePos[i])
        }
        for (let i = 0; i < notePos.length; i++) {
            if (!isTap(noteType[i]) && notePos[i] <= HIT) drawGesture(noteType[i], notePos[i])
        }
        if (flashTimer > 0) {                    // GOOD＝緑、MISS＝赤（星のまわり）
            leftAt(HIT, flashColor)
            rightAt(HIT, flashColor)
            leftAt(HIT - 1, flashColor)
            rightAt(HIT - 1, flashColor)
            flashTimer--
        }
        strip.show()
        basic.pause(tickMs)
    }

    // ===== 結果発表 =====
    playing = false
    if (missCount == 0) {
        score += FC_BONUS
        basic.showString("FULL COMBO", 70)
    }
    display.show(score)
    let rate = score * 100 / maxScore
    let rank = "C"
    let rankColor = RED
    if (rate >= 90) { rank = "S"; rankColor = GOLD }
    else if (rate >= 70) { rank = "A"; rankColor = GREEN }
    else if (rate >= 50) { rank = "B"; rankColor = BLUE }
    strip.showColor(rankColor)
    music.startMelody(music.builtInMelody(Melodies.PowerUp), MelodyOptions.Once)
    basic.showString(rank)
    basic.pause(1500)
    basic.showString("COMBO")
    basic.showNumber(maxCombo)
}

input.onButtonPressed(Button.A, function () { startGame() })

// 待ち受け画面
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
```
