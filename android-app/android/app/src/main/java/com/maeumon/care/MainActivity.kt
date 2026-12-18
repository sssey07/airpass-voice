package com.maeumon.care

import android.Manifest
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.WindowManager
import android.webkit.PermissionRequest
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.BridgeActivity
import com.getcapacitor.BridgeWebChromeClient

class MainActivity : BridgeActivity() {

    private var pendingPermissionRequest: PermissionRequest? = null

    companion object {
        private const val REQ_WEBVIEW_MEDIA = 4701
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // 로컬 네이티브 플러그인 등록 — super.onCreate 이전에 호출해야 한다
        registerPlugin(UsbIrPlugin::class.java)
        registerPlugin(AppLaunchPlugin::class.java)
        super.onCreate(savedInstanceState)

        // 가로 고정 (센서 가로: 정/역 가로 회전만 허용)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE

        // 32인치 터치 모니터·시니어 테이블용 몰입형 전체화면 + 화면 꺼짐 방지
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveFullscreen()

        // 웹뷰 권한 요청: 마이크(AIRPASS 말벗) + 카메라(스마트 활력테이블 rPPG) 모두 허용
        val b = bridge
        if (b != null && b.webView != null) {
            b.webView.webChromeClient = object : BridgeWebChromeClient(b) {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    if (request == null) return
                    handleWebPermissionRequest(request)
                }
            }
        }
    }

    private fun applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersiveFullscreen()
    }

    private fun handleWebPermissionRequest(request: PermissionRequest) {
        val resources = request.resources ?: return
        val wantsAudio = resources.any { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE }
        val wantsVideo = resources.any { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
        if (!wantsAudio && !wantsVideo) {
            // 그 외 리소스(보호 미디어 등)는 기본 흐름과 같이 그대로 허용
            request.grant(resources)
            return
        }
        val missing = ArrayList<String>()
        if (wantsAudio && ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.RECORD_AUDIO)
        }
        if (wantsVideo && ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.CAMERA)
        }
        if (missing.isEmpty()) {
            request.grant(resources)
            return
        }
        // 안드로이드 런타임 권한 요청 (허용되면 onRequestPermissionsResult 에서 request.grant)
        pendingPermissionRequest?.deny()
        pendingPermissionRequest = request
        ActivityCompat.requestPermissions(this, missing.toTypedArray(), REQ_WEBVIEW_MEDIA)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQ_WEBVIEW_MEDIA) return
        val req = pendingPermissionRequest ?: return
        pendingPermissionRequest = null
        val resources = req.resources ?: return
        val wantsAudio = resources.any { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE }
        val wantsVideo = resources.any { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
        val audioOk = !wantsAudio || ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        val videoOk = !wantsVideo || ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (audioOk && videoOk) req.grant(resources) else req.deny()
    }
}
