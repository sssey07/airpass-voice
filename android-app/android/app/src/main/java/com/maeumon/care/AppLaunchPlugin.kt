package com.maeumon.care

import android.content.Intent
import android.net.Uri
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * AppLaunchPlugin.kt — 통합 UI '에어패스 두뇌 튼튼 놀이' 카드에서 설정한
 * 웹 URL · 안드로이드 앱 패키지명 · 딥링크를 실행하는 플러그인 (JS 이름: AppLaunch)
 */
@CapacitorPlugin(name = "AppLaunch")
class AppLaunchPlugin : Plugin() {

    @PluginMethod
    fun open(call: PluginCall) {
        val target = (call.getString("target") ?: "").trim()
        if (target.isEmpty()) {
            call.reject("연동 주소가 비어 있습니다")
            return
        }
        val ctx = context
        try {
            val intent: Intent
            if (target.startsWith("http://", ignoreCase = true) || target.startsWith("https://", ignoreCase = true)) {
                intent = Intent(Intent.ACTION_VIEW, Uri.parse(target))
            } else if (target.contains("://")) {
                intent = Intent(Intent.ACTION_VIEW, Uri.parse(target))
            } else if (Regex("^[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z0-9_]+)+$").matches(target)) {
                val launch = ctx.packageManager.getLaunchIntentForPackage(target)
                if (launch == null) {
                    call.reject("앱이 설치되어 있지 않습니다: " + target)
                    return
                }
                intent = launch
            } else {
                intent = Intent(Intent.ACTION_VIEW, Uri.parse(target))
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(intent)
            val ret = JSObject()
            ret.put("ok", true)
            ret.put("target", target)
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("실행할 수 없습니다: " + (e.message ?: e.javaClass.simpleName))
        }
    }
}
