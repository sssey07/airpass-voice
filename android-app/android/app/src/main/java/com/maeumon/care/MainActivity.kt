package com.maeumon.care

import android.Manifest
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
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
        registerPlugin(TtsPlugin::class.java)
        // v3.1: 동글 없는 Wi-Fi TV 제어(삼성 로컬 WebSocket · LG SSAP · Broadlink IR 허브) + USB 오디오 장치 조회
        registerPlugin(TvNetPlugin::class.java)
        // v4.0: 무선 미러링 설정 진입 (Settings.ACTION_CAST_SETTINGS → WIFI_DISPLAY → DISPLAY)
        registerPlugin(DisplayPlugin::class.java)
        super.onCreate(savedInstanceState)

        // 가로 고정 (센서 가로: 정/역 가로 회전만 허용)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE

        // 32인치 터치 모니터·시니어 테이블용 몰입형 전체화면 + 화면 꺼짐 방지
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveFullscreen()

        // 🔊 v2.5 오디오 수정: 미디어 볼륨 스트림 사용 + 스피커 출력 보장
        ensureAudioOutput()

        // 웹뷰 권한 요청: 마이크(AIRPASS 말벗) + 카메라(스마트 활력테이블 rPPG) 모두 허용
        val b = bridge
        if (b != null && b.webView != null) {
            // 🔊 v2.5 오디오 수정: 사용자 제스처 없이도 TTS·효과음·AI 음성 스트림 재생 허용
            try {
                b.webView.settings.mediaPlaybackRequiresUserGesture = false
                b.webView.settings.javaScriptEnabled = true
                b.webView.settings.domStorageEnabled = true
            } catch (e: Exception) {
            }
            b.webView.webChromeClient = object : BridgeWebChromeClient(b) {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    if (request == null) return
                    handleWebPermissionRequest(request)
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        // 다른 앱(통화 등) 사용 후 돌아왔을 때도 스피커로 나오도록 다시 점검
        ensureAudioOutput()
        ensureAudioInput()
    }

    /**
     * 🔊 v2.5 오디오 수정 — 볼륨 키가 미디어 볼륨을 조절하게 하고,
     * 통화(이어피스) 모드로 남아 소리가 수화기로 빠지지 않도록 MODE_NORMAL + 스피커 출력을 보장한다.
     */
    private fun ensureAudioOutput() {
        try {
            volumeControlStream = AudioManager.STREAM_MUSIC
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            if (am.mode != AudioManager.MODE_NORMAL) {
                am.mode = AudioManager.MODE_NORMAL
            }
            // v3.1: 안드로이드 박스(TV Box) — 내장 스피커가 없고 USB 오디오(웹캠·USB 스피커)만 붙은 경우 그쪽으로 출력
            val usbOut = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).firstOrNull {
                    it.type == AudioDeviceInfo.TYPE_USB_HEADSET || it.type == AudioDeviceInfo.TYPE_USB_DEVICE
                }
            } else null
            val hasSpeaker = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
            } else true
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && usbOut != null && !hasSpeaker) {
                try { am.setCommunicationDevice(usbOut) } catch (e: Exception) {}
            }
            @Suppress("DEPRECATION")
            if (!am.isSpeakerphoneOn) {
                am.isSpeakerphoneOn = true
            }
        } catch (e: Exception) {
        }
    }

    /**
     * v3.1: USB 마이크(웹캠) 우선 사용 — 내장 마이크가 없는 안드로이드 박스에서
     * USB 오디오 입력이 있으면 WebView 의 마이크 입력도 그 장치를 쓰도록 유도한다.
     */
    private fun ensureAudioInput() {
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val inputs = am.getDevices(AudioManager.GET_DEVICES_INPUTS)
                val usbIn = inputs.firstOrNull {
                    it.type == AudioDeviceInfo.TYPE_USB_HEADSET || it.type == AudioDeviceInfo.TYPE_USB_DEVICE
                }
                val hasBuiltIn = inputs.any { it.type == AudioDeviceInfo.TYPE_BUILTIN_MIC }
                if (usbIn != null && !hasBuiltIn && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    try { am.setCommunicationDevice(usbIn) } catch (e: Exception) {}
                }
            }
        } catch (e: Exception) {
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
            ensureAudioOutput()
            ensureAudioInput()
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
        if (audioOk && videoOk) {
            req.grant(resources)
            ensureAudioOutput()
            ensureAudioInput()
        } else {
            req.deny()
        }
    }
}
