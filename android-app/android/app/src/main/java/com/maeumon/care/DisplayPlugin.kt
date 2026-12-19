package com.maeumon.care

import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * DisplayPlugin.kt — 마음On v4.0 프로 📡 무선 미러링 설정 진입 플러그인 (JS 이름: Display)
 * wirelessMirroring() 호출 시 Android 캐스트/무선 디스플레이 설정을 순서대로 시도해 바로 연다.
 *   1순위 Settings.ACTION_CAST_SETTINGS
 *   2순위 android.settings.WIFI_DISPLAY_SETTINGS
 *   3순위 Settings.ACTION_DISPLAY_SETTINGS
 */
@CapacitorPlugin(name = "Display")
class DisplayPlugin : Plugin() {

    @PluginMethod
    fun wirelessMirroring(call: PluginCall) {
        val ctx = context
        val candidates = listOf(
            "android.settings.CAST_SETTINGS" to Settings.ACTION_CAST_SETTINGS,
            "android.settings.WIFI_DISPLAY_SETTINGS" to "android.settings.WIFI_DISPLAY_SETTINGS",
            "android.settings.DISPLAY_SETTINGS" to Settings.ACTION_DISPLAY_SETTINGS
        )
        var lastErr = ""
        for ((name, action) in candidates) {
            try {
                val intent = Intent(action)
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                ctx.startActivity(intent)
                val ret = JSObject()
                ret.put("ok", true)
                ret.put("launched", true)
                ret.put("action", name)
                call.resolve(ret)
                return
            } catch (e: Exception) {
                lastErr = e.message ?: e.javaClass.simpleName
            }
        }
        call.reject("무선 화면 설정을 열 수 없습니다: $lastErr")
    }
}
