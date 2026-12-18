package com.maeumon.care

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.webkit.PermissionRequest
import androidx.core.content.ContextCompat
import com.getcapacitor.BridgeActivity
import com.getcapacitor.BridgeWebChromeClient

class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        // 로컬 네이티브 플러그인(USB-C IR 동글) 등록 — super.onCreate 이전에 호출해야 한다
        registerPlugin(UsbIrPlugin::class.java)
        super.onCreate(savedInstanceState)

        // 웹뷰 onPermissionRequest: 마이크(AIRPASS 음성 말벗) 권한이 이미 허용돼 있으면
        // 즉시 승인하고, 아니면 Capacitor 기본 흐름이 RECORD_AUDIO·MODIFY_AUDIO_SETTINGS 를 요청한다.
        val b = bridge
        if (b != null && b.webView != null) {
            b.webView.webChromeClient = object : BridgeWebChromeClient(b) {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    if (request == null) return
                    val resources = request.resources
                    val wantsAudio = resources != null && resources.any { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE }
                    val audioGranted = ContextCompat.checkSelfPermission(
                        this@MainActivity, Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                    if (wantsAudio && audioGranted) {
                        request.grant(resources)
                    } else {
                        super.onPermissionRequest(request)
                    }
                }
            }
        }
    }
}
