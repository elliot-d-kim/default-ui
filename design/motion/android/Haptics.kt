// Shared vibration for Android apps. Copy it in and change only the package.
// The page side is `tick` and `setTick` in feel.ts. Needs the VIBRATE permission.
package app.haptics

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.VibrationEffect.Composition
import android.os.Vibrator
import android.provider.Settings.System as SystemSettings

/**
 * What happened, never how it should feel. Each one is what Android 12 itself
 * plays for the same thing (PhoneWindowManager.getVibrationEffect), so it feels
 * like the rest of the phone. `ms` is Android's own pulse for a phone whose
 * maker didn't tune that effect. `scale` is the strength at `MEDIUM`.
 */
enum class Touch(internal val effect: Int, val ms: Long, val scale: Float, internal val quiet: Long) {
    /** A row, letter or number goes by. Android's CLOCK_TICK. */
    PASS(VibrationEffect.EFFECT_TICK, 10, 0.5f, 0),
    /** It lands on a stop, or letting go would now act. Android's CONTEXT_CLICK. */
    STOP(VibrationEffect.EFFECT_TICK, 10, 0.7f, 0),
    /** Something was pressed or chosen. Android's VIRTUAL_KEY. */
    PRESS(VibrationEffect.EFFECT_CLICK, 20, 0.7f, 300),
    /** A press became a hold, or something was picked up. Android's LONG_PRESS. */
    HOLD(VibrationEffect.EFFECT_HEAVY_CLICK, 30, 1f, 300),
    /** What was asked for has happened, e.g. a reminder is set. Android's CONFIRM. */
    DONE(VibrationEffect.EFFECT_CLICK, 20, 0.7f, 300),
    /** It can't be done. Android's REJECT. */
    NO(VibrationEffect.EFFECT_DOUBLE_CLICK, 30, 0.7f, 300),
}

/** Steps of 1.4, the least that is felt as different. More than three can't be told apart. */
enum class Level(val by: Float) { LIGHT(0.7f), MEDIUM(1f), STRONG(1.4f) }

/** How it is made. `AUTO` is what the maker built in, softer for what repeats. */
enum class Way { AUTO, COMPOSED, BUILT_IN, PULSE }

/**
 * A vibration that calls, for a reminder or alarm: ms and strength (0 to 255) in
 * turn. It starts and ends softly, so it reads as a signal and not a rattle.
 */
enum class Pattern(internal val times: LongArray, internal val strengths: IntArray) {
    /** Two even buzzes: what Android plays for a notification. The default. */
    TWO(longArrayOf(350, 250, 350), intArrayOf(180, 0, 180)),
    /** A strong beat and a weaker one. */
    HEARTBEAT(longArrayOf(70, 130, 110), intArrayOf(220, 0, 120)),
    /** Three short knocks. */
    KNOCK(longArrayOf(40, 140, 40, 140, 40), intArrayOf(230, 0, 230, 0, 230)),
    /** Three that get stronger. */
    RISE(longArrayOf(90, 150, 90, 150, 140), intArrayOf(80, 0, 140, 0, 220)),
    /** One that comes and goes. */
    SWELL(
        longArrayOf(80, 80, 80, 80, 160, 80, 80, 80, 80),
        intArrayOf(40, 80, 120, 160, 190, 160, 120, 80, 40),
    ),
    /** The same, twice as long and weaker. */
    BREATH(
        longArrayOf(160, 160, 160, 160, 320, 160, 160, 160, 160),
        intArrayOf(30, 55, 80, 105, 125, 105, 80, 55, 30),
    ),
}

/**
 * With `own`, taps are felt even when Android's switch for touch vibration is
 * off. Only for an app that has its own switch for them.
 */
class Haptics(private val context: Context, private val own: Boolean = false) {
    @Suppress("DEPRECATION")
    private val vibrator: Vibrator? = context.getSystemService(Vibrator::class.java)?.takeIf { it.hasVibrator() }
    private val touch = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).build()
    private val alarm = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
    private var last: Touch? = null
    private var at = 0L

    /** Set it when another app covers this one, e.g. in onPause. Taps are then silent, and calls are not. */
    @Volatile
    var covered = false

    /** Android's own switch for touch vibration. */
    @Suppress("DEPRECATION")
    val allowed get() = SystemSettings.getInt(context.contentResolver, SystemSettings.HAPTIC_FEEDBACK_ENABLED, 1) != 0
    private val taps get() = if (own && !allowed) alarm else touch

    val works get() = vibrator != null
    /** Without this every pulse is at full strength, and only its length can differ. */
    val hasStrength get() = vibrator?.hasAmplitudeControl() == true
    val hasComposed get() = Build.VERSION.SDK_INT >= 31 &&
        vibrator?.areAllPrimitivesSupported(Composition.PRIMITIVE_TICK, Composition.PRIMITIVE_CLICK) == true

    /**
     * One thing the hand does is felt once. After a press, a hold or an answer,
     * nothing else plays for a moment, so opening an app doesn't buzz again.
     */
    fun play(what: Touch, level: Level = Level.MEDIUM, way: Way = Way.AUTO) {
        if (covered) return
        val now = SystemClock.uptimeMillis()
        val gap = now - at
        // Only a stronger one may follow at once: a press that becomes a hold.
        if (last != null && gap < last!!.quiet && what.scale <= last!!.scale) return
        if (what == Touch.PASS && gap < BETWEEN) return
        if (feel(effect(what, level, way), taps)) {
            last = what
            at = now
        }
    }

    /** A pulse of your own, to find what this phone can do. */
    fun pulse(ms: Long, strength: Int) = feel(shot(ms, strength), taps)

    /** Plays it once, or again every `every` ms until `stop`. */
    fun call(pattern: Pattern, level: Level = Level.MEDIUM, every: Long = 0) {
        val pause = if (every > 0) maxOf(300, every - pattern.times.sum()) else 0
        val times = if (every > 0) pattern.times + pause else pattern.times
        val at = if (every > 0) 0 else -1
        feel(
            if (hasStrength) {
                val strengths = pattern.strengths.map { if (it == 0) 0 else (it * level.by).toInt().coerceIn(1, 255) }
                VibrationEffect.createWaveform(times, (if (every > 0) strengths + 0 else strengths).toIntArray(), at)
            } else {
                // Off and on in turn. What only differs in strength runs together.
                val turns = mutableListOf(0L)
                times.forEachIndexed { i, ms ->
                    val on = pattern.strengths.getOrElse(i) { 0 } > 0
                    if (on == (turns.size % 2 == 0)) turns[turns.lastIndex] += ms else turns += ms
                }
                VibrationEffect.createWaveform(turns.toLongArray(), at)
            },
            alarm,
        )
    }

    fun stop() {
        vibrator?.cancel()
        last = null
    }

    /** Android's texture tick, for what goes by quickly. It has no public name. */
    @Suppress("DEPRECATION")
    private val hasTexture by lazy {
        Build.VERSION.SDK_INT >= 30 &&
            vibrator?.areEffectsSupported(TEXTURE)?.first() == Vibrator.VIBRATION_EFFECT_SUPPORT_YES
    }

    private fun effect(what: Touch, level: Level, way: Way): VibrationEffect {
        val scale = (what.scale * level.by).coerceIn(0f, 1f)
        val how = when {
            way == Way.COMPOSED && !hasComposed -> Way.BUILT_IN
            way != Way.AUTO -> way
            // Without a soft one of its own, a list going by would be too strong
            what == Touch.PASS && !hasTexture && hasStrength -> Way.PULSE
            else -> Way.BUILT_IN
        }
        return when (how) {
            Way.COMPOSED -> VibrationEffect.startComposition().run {
                if (what == Touch.PASS || what == Touch.STOP) {
                    addPrimitive(Composition.PRIMITIVE_TICK, scale)
                } else {
                    addPrimitive(Composition.PRIMITIVE_CLICK, scale)
                    if (what == Touch.NO) addPrimitive(Composition.PRIMITIVE_CLICK, scale, APART.toInt())
                }
                compose()
            }
            Way.PULSE -> when {
                what != Touch.NO -> shot(what.ms, strength(scale))
                hasStrength -> VibrationEffect.createWaveform(longArrayOf(what.ms, APART, what.ms), intArrayOf(strength(scale), 0, strength(scale)), -1)
                else -> VibrationEffect.createWaveform(longArrayOf(0, what.ms, APART, what.ms), -1)
            }
            else -> {
                val steps = listOf(VibrationEffect.EFFECT_TICK, VibrationEffect.EFFECT_CLICK, VibrationEffect.EFFECT_HEAVY_CLICK)
                val at = steps.indexOf(what.effect)
                VibrationEffect.createPredefined(
                    when {
                        at < 0 -> what.effect
                        what == Touch.PASS && hasTexture && level == Level.MEDIUM -> TEXTURE
                        else -> steps[(at + level.ordinal - 1).coerceIn(0, 2)]
                    },
                )
            }
        }
    }

    private fun strength(scale: Float) = (255 * scale).toInt().coerceIn(1, 255)

    private fun shot(ms: Long, strength: Int) =
        VibrationEffect.createOneShot(ms.coerceAtLeast(1), if (hasStrength) strength.coerceIn(1, 255) else VibrationEffect.DEFAULT_AMPLITUDE)

    @Suppress("DEPRECATION")
    private fun feel(effect: VibrationEffect, use: AudioAttributes): Boolean = try {
        vibrator?.vibrate(effect, use)
        vibrator != null
    } catch (_: RuntimeException) {
        // A phone that says it can and then can't: nothing to feel.
        false
    }

    private companion object {
        /** Closer than about 50 ms, two are felt as one. */
        const val BETWEEN = 60L
        const val APART = 100L
        const val TEXTURE = 21
    }
}
