// ===== 設定（ここを調整する） =====
const LANE = 18          // LEDテープの数（左のふちを登って、てっぺんで折り返し、右のふちを下りる）
const TRAVEL = 14        // ノーツが出てから端に着くまでのコマ数（LEDの数とは別。14コマ＝1.4秒）
let stepMs = 200         // 1拍（8分音符）の時間。大きいほどゆっくり
const RAMP = 6           // タップノーツが明るくなり始めてから最大になるまでのコマ数（いちばん長いとき）
                         // 前のタップとの間がせまいときは、間に1コマ暗いところができるよう自動で短くなる
// 判定の幅（1コマ＝0.1秒）。ゆるめにしてある
// 音と音の間がせまいところでは幅がとなりのノーツと重なるが、そのときは「いちばん近いノーツ」を判定する
const TAP_EARLY = 3      // タップの判定の幅（前）0.3秒。半分くらい明るくなったらOK
const TAP_LATE = 4       // タップの判定の幅（後）0.4秒。いちばん明るくなるのを見てから叩きがちなので後ろを広め
const GES_EARLY = 6      // ジェスチャーの判定の幅（前）0.6秒。光が半分くらい来たらOK
const GES_LATE = 10      // ジェスチャーの判定の幅（後）1.0秒。センサーの遅れ 0.2〜0.5秒を見込む
const GOOD_POINT = 100    // GOOD 1回の点数（×コンボ倍率）。満点が4桁ディスプレイ（9999まで）におさまるようにする（今は 8,850）
const FC_BONUS = 500     // フルコンボボーナス
const VOLUME_PERCENT = 5    // 音の大きさ（もとの音量に対する割合％。5＝5％）
const MUTE = false       // true にすると音を消す（一時的なミュート。音を出すときは false に戻す）

// ノーツの種類
const UP = 0
const DOWN = 1
const LEFT = 2
const RIGHT = 3
const TAP = 4

// ===== 部品の準備 =====
let strip = neopixel.create(DigitalPin.P0, LANE, NeoPixelMode.RGB)
strip.setBrightness(40)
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
const GAUGE_PCT = 40     // ジェスチャーのゲージの明るさ（％）。端に着いた瞬間だけ 100％で光る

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
// 1拍1ノーツ：曲は4分の4拍子。4分音符1つ（s が偶数＝8分音符2つ分）を1拍として、
// 拍の頭で音が鳴るところにノーツを1つ置く（拍の裏で鳴る音にはノーツを置かない）。
// ※ プログラムの s（stepMs）は8分音符1つ分。4分音符の1拍は s 2つ分
// 4小節（32 s）ごとの最後の音（のばす音）はジェスチャー（向きはランダム）、ほかはタップ。
let rampAt: number[] = []   // タップノーツが明るくなるのにかけるコマ数（s ごと）
function makeChart(): number[] {
    let c: number[] = []
    for (let s = 0; s < songLen; s++) c.push(-1)
    for (let s = 0; s < songLen; s += 2) {      // 拍の頭だけ
        if (toneAt[s] > 0) c[s] = TAP
    }
    // 4小節ごとの最後のノーツをジェスチャーにする
    for (let b = 0; b < songLen; b += 32) {
        let last = -1
        for (let s = b; s < b + 32 && s < songLen; s++) if (c[s] == TAP) last = s
        if (last >= 0) c[last] = randint(0, 3)
    }
    // タップの明るくなり方：前のタップとの間（コマ）− 1 と RAMP の小さいほう
    // （間が2コマなら1コマ：「暗い → 明るい」の点滅になり、続けて来ても1つずつ見分けられる）
    rampAt = []
    let prev = -1
    for (let s = 0; s < songLen; s++) {
        let r = RAMP
        if (c[s] == TAP) {
            if (prev >= 0) r = Math.min(RAMP, (s - prev) * 2 - 1)
            prev = s
        }
        rampAt.push(r)
    }
    return c
}

// ===== ゲームの状態 =====
let notePos: number[] = []
let noteType: number[] = []
let noteDone: boolean[] = []   // 判定ずみ（もう判定しない・MISSにしない。光は端に着くまで出す）
let noteRamp: number[] = []    // タップノーツが明るくなるのにかけるコマ数
let chart: number[] = []
let score = 0
let combo = 0
let maxCombo = 0
let missCount = 0
let maxScore = 0
let playing = false
let quitRequested = false   // ボタンBで中断をたのまれたら true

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
// 色を暗くする（タップの明るさ・ジェスチャーのゲージ用）
function dim(c: number, pct: number): number {
    let r = (c >> 16) & 255
    let g = (c >> 8) & 255
    let b = c & 255
    return neopixel.rgb(Math.idiv(r * pct, 100), Math.idiv(g * pct, 100), Math.idiv(b * pct, 100))
}
function isTap(kind: number): boolean {
    return kind == TAP
}
function inWindow(i: number): boolean {
    let pos = notePos[i]
    if (isTap(noteType[i])) return pos >= TRAVEL - TAP_EARLY && pos <= TRAVEL + TAP_LATE
    return pos >= TRAVEL - GES_EARLY && pos <= TRAVEL + GES_LATE
}
function lateLimit(kind: number): number {
    if (isTap(kind)) return TRAVEL + TAP_LATE
    return TRAVEL + GES_LATE
}

// ===== ノーツを描く =====
// 片側の1つのLED（下からq番目）に、ノーツの向きどおりに光を置く
function drawGestureAt(kind: number, q: number, col: number) {
    if (kind == UP) { leftAt(q, col); rightAt(q, col) }
    if (kind == DOWN) { leftAt(HALF - 1 - q, col); rightAt(HALF - 1 - q, col) }
    if (kind == LEFT) leftAt(q, col)
    if (kind == RIGHT) rightAt(q, col)
}
// ゲージ式：通ったところは光ったまま残り、だんだん伸びる。端に着いた瞬間（pos == TRAVEL）は全部 100％で光る
function drawGesture(kind: number, pos: number) {
    let q = Math.idiv(pos * (HALF - 1), TRAVEL)   // コマの位置（0〜TRAVEL）→ LEDの位置（0〜HALF-1）
    let c = dim(WHITE, GAUGE_PCT)
    if (pos == TRAVEL) c = WHITE                  // 着いた！の合図
    for (let i = 0; i <= q; i++) drawGestureAt(kind, i, c)
}
// タップノーツ1つの明るさ（％）。ramp コマかけてだんだん明るくなり、端に着いた瞬間に 100％
function tapPct(pos: number, ramp: number): number {
    let start = TRAVEL - ramp
    if (pos <= start || pos > TRAVEL) return 0
    return Math.idiv((pos - start) * 100, ramp)
}
// 全部のタップノーツのうち、いちばん明るいものでツリー全体を光らせる
function drawTaps() {
    let pct = 0
    for (let i = 0; i < notePos.length; i++) {
        if (isTap(noteType[i])) pct = Math.max(pct, tapPct(notePos[i], noteRamp[i]))
    }
    if (pct == 0) return
    let c = dim(GOLD, pct)
    for (let i = 0; i < LANE; i++) strip.setPixelColor(i, c)
}

// ===== MISS =====
function miss() {
    combo = 0
    missCount++
    basic.showIcon(IconNames.No, 0)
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
        // 端に着く瞬間（TRAVEL）にいちばん近いノーツを選ぶ。同じ近さなら先に来たほう（pos が大きいほう）
        if (best < 0) { best = i; continue }
        let d = Math.abs(notePos[i] - TRAVEL)
        let bd = Math.abs(notePos[best] - TRAVEL)
        if (d < bd || (d == bd && notePos[i] > notePos[best])) best = i
    }
    if (best < 0) return
    if (noteType[best] == move) {
        combo++                                           // GOOD
        if (combo > maxCombo) maxCombo = combo
        score += Math.round(GOOD_POINT * mult(combo))
        basic.showIcon(IconNames.Yes, 0)
    } else {
        miss()                                            // ジェスチャーの向きちがい
    }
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

// ===== ゲーム本体 =====
function startGame() {
    if (playing) return
    playing = true
    quitRequested = false
    score = 0
    combo = 0
    maxCombo = 0
    missCount = 0
    notePos = []
    noteType = []
    noteDone = []
    noteRamp = []

    chart = makeChart()
    let noteCount = 0
    for (let s = 0; s < songLen; s++) if (chart[s] >= 0) noteCount++
    maxScore = FC_BONUS
    for (let c = 1; c <= noteCount; c++) maxScore += Math.round(GOOD_POINT * mult(c))

    display.show(0)
    strip.clear()
    strip.show()
    basic.showString("GO", 80)

    const tickMs = Math.idiv(stepMs, 2)          // 光は半拍（1コマ）ごとに動く
    const total = songLen * 2 + TRAVEL + GES_LATE + 2
    for (let k = 0; k < total; k++) {
        if (quitRequested) break                 // ボタンBで中断
        // 1. ノーツを1コマ進める
        //    判定ずみ：端を過ぎたら（もう描かないので）消すだけ
        //    まだ：判定の幅を過ぎたら消して MISS
        for (let i = notePos.length - 1; i >= 0; i--) {
            notePos[i]++
            let gone = false
            if (noteDone[i]) gone = notePos[i] > TRAVEL
            else if (notePos[i] > lateLimit(noteType[i])) { gone = true; miss() }
            if (gone) {
                notePos.removeAt(i)
                noteType.removeAt(i)
                noteDone.removeAt(i)
                noteRamp.removeAt(i)
            }
        }
        // 2. 譜面どおりにノーツを出す（端に着くのは TRAVEL コマ後）
        if (k % 2 == 0) {
            let s = Math.idiv(k, 2)
            if (s < songLen && chart[s] >= 0) {
                notePos.push(0)
                noteType.push(chart[s])
                noteDone.push(false)
                noteRamp.push(rampAt[s])
            }
        }
        // 3. ノーツが端に着くタイミングでメロディ
        let kk = k - TRAVEL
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
        drawTaps()
        for (let i = 0; i < notePos.length; i++) {
            if (!isTap(noteType[i]) && notePos[i] <= TRAVEL) drawGesture(noteType[i], notePos[i])
        }
        strip.show()
        basic.pause(tickMs)
    }

    // ===== 中断したとき：結果は出さずに待ち受け画面へ =====
    if (quitRequested) {
        notePos = []
        noteType = []
        noteDone = []
        noteRamp = []
        music.stopAllSounds()
        playing = false
        showIdle()
        return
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
