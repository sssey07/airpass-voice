package com.maeumon.care

import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * DisplayPlugin.kt — 마음On v4.1 프로 📡 무선 미러링 설정 진입 플러그인 (JS 이름: Display)
 * wirelessMirroring() / mirroringOff() 호출 시 Android 캐스트/무선 디스플레이 설정을 순서대로 시도해 바로 연다.
 *   1순위 Settings.ACTION_CAST_SETTINGS
 *   2순위 android.settings.WIFI_DISPLAY_SETTINGS
 *   3순위 Settings.ACTION_DISPLAY_SETTINGS
 *
 * v4.1 [📴 미러링 끄기] 안내:
 *   Android OS 보안 정책상 앱이 진행 중인 무선 디스플레이(캐스트/미러링) 세션을 강제로 끊을 수 없다.
 *   → 그래서 [📴 미러링 끄기] 버튼은 이 플러그인으로 캐스트/무선 디스플레이 설정 화면을 바로 열어
 *     사용자가 한 번에 연결을 끊을 수 있게 한다. (JS: DisplayGuide.stopMirroring() → Display.mirroringOff())
 */
@CapacitorPlugin(name = "Display")
class DisplayPlugin : Plugin() {

    @PluginMethod
    fun wirelessMirroring(call: PluginCall) {
        openWirelessDisplaySettings(call, "wirelessMirroring")
    }

    /** v4.1: [📴 미러링 끄기] 버튼 — 무선 디스플레이 설정을 열어 연결 해제를 안내한다 */
    @PluginMethod
    fun mirroringOff(call: PluginCall) {
        openWirelessDisplaySettings(call, "mirroringOff")
    }

    private fun openWirelessDisplaySettings(call: PluginCall, reason: String) {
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
                ret.put("reason", reason)
                call.resolve(ret)
                return
            } catch (e: Exception) {
                lastErr = e.message ?: e.javaClass.simpleName
            }
        }
        call.reject("무선 화면 설정을 열 수 없습니다: $lastErr")
    }
}
