package com.maeumon.care

import android.media.AudioAttributes
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale

/**
 * TtsPlugin.kt — 안드로이드 네이티브 한국어 TTS 플러그인 (JS 이름: Tts)
 *
 * 안드로이드 WebView 의 window.speechSynthesis 는 기기에 따라 무음이거나 아예 동작하지 않는다.
 * audio-bridge.js 가 speechSynthesis.speak 호출을 이 네이티브 플러그인(Tts.speak)으로 라우팅해
 * 리모컨 음성 안내 · 건강체크 · 두뇌 콘텐츠 음성 · 할머니비서 폴백 음성이 항상 스피커로 나오게 한다.
 *
 * 사용: Capacitor.Plugins.Tts.speak({ text: "...", rate: 0.95, pitch: 1.0, queue: "flush" })
 *       Capacitor.Plugins.Tts.stop()
 */
@CapacitorPlugin(name = "Tts")
class TtsPlugin : Plugin() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var ready = false
    private var initializing = false
    private val pending = ArrayList<() -> Unit>()

    override fun load() {
        mainHandler.post { initTts() }
    }

    private fun initTts() {
        if (tts != null || initializing) return
        initializing = true
        try {
            tts = TextToSpeech(context) { status ->
                initializing = false
                if (status == TextToSpeech.SUCCESS) {
                    val engine = tts
                    try {
                        val langResult = engine?.setLanguage(Locale.KOREAN) ?: TextToSpeech.LANG_NOT_SUPPORTED
                        if (langResult == TextToSpeech.LANG_MISSING_DATA || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                            engine?.setLanguage(Locale.getDefault())
                        }
                    } catch (e: Exception) {
                    }
                    try {
                        val attrs = AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
                        engine?.setAudioAttributes(attrs)
                    } catch (e: Exception) {
                    }
                    try {
                        engine?.setSpeechRate(0.95f)
                    } catch (e: Exception) {
                    }
                    ready = true
                    val queued = ArrayList(pending)
                    pending.clear()
                    queued.forEach { it() }
                } else {
                    ready = false
                    pending.clear()
                }
            }
        } catch (e: Exception) {
            initializing = false
            ready = false
        }
    }

    private fun whenReady(action: () -> Unit) {
        mainHandler.post {
            if (ready) {
                action()
                return@post
            }
            initTts()
            pending.add(action)
        }
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: ""
        if (text.isBlank()) {
            call.resolve()
            return
        }
        val rate = (call.getDouble("rate") ?: 1.0).toFloat().coerceIn(0.5f, 2.0f)
        val pitch = (call.getDouble("pitch") ?: 1.0).toFloat().coerceIn(0.5f, 2.0f)
        val queue = call.getString("queue") ?: "flush"
        val queueMode = if (queue == "add") TextToSpeech.QUEUE_ADD else TextToSpeech.QUEUE_FLUSH
        whenReady {
            try {
                val engine = tts
                if (engine == null) {
                    call.reject("TTS engine not available")
                    return@whenReady
                }
                engine.setSpeechRate(rate)
                engine.setPitch(pitch)
                val params = Bundle()
                val utteranceId = "maeumon-" + System.currentTimeMillis()
                val result = engine.speak(text, queueMode, params, utteranceId)
                val ret = JSObject()
                ret.put("ok", result == TextToSpeech.SUCCESS)
                call.resolve(ret)
            } catch (e: Exception) {
                call.reject("TTS speak failed: " + (e.message ?: e.javaClass.simpleName))
            }
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        mainHandler.post {
            try {
                tts?.stop()
            } catch (e: Exception) {
            }
            call.resolve()
        }
    }

    @PluginMethod
    fun isReady(call: PluginCall) {
        val ret = JSObject()
        ret.put("ready", ready)
        call.resolve(ret)
    }

    override fun handleOnDestroy() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (e: Exception) {
        }
        tts = null
        ready = false
        pending.clear()
        super.handleOnDestroy()
    }
}
