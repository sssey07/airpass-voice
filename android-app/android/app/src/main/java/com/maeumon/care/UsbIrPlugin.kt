package com.maeumon.care

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbDeviceConnection
import android.hardware.usb.UsbEndpoint
import android.hardware.usb.UsbInterface
import android.hardware.usb.UsbManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/**
 * UsbIrPlugin.kt — 안드로이드 USB-C IR 동글 직접 제어 네이티브 플러그인 (JS 이름: UsbIr)
 *
 *  · Ocrustar / ElkSmart (VID 0x045C, PID 0x02AA 외) : 송신(sendIr/sendKey) + 학습(learnIr) 완전 지원
 *  · Tiqiaa / ZaZa (VID 0x10C4·0x045E, PID 0x8468) : 장치 인식 + 안내 메시지
 *
 * 연결 흐름: UsbManager 탐색 → (권한 없으면) PendingIntent 로 USB 권한 요청 → Bulk Endpoint(IN/OUT) 오픈
 *           → Ocrustar FC FC FC FC / FA FA FA FA 핸드셰이크 → D226/D552 IR 송신·학습
 */
@CapacitorPlugin(name = "UsbIr")
class UsbIrPlugin : Plugin() {

    companion object {
        const val ACTION_USB_PERMISSION = "com.maeumon.care.USB_IR_PERMISSION"
        const val OCRUSTAR_VID = 0x045C
        val OCRUSTAR_PIDS = intArrayOf(
            0x02AA, 0x014A, 0x0134, 0x0195, 0x0184, 0x0130,
            0x0189, 0x018F, 0x0131, 0x0132, 0x0133
        )
        val TIQIAA_VIDS = intArrayOf(0x10C4, 0x045E)
        const val TIQIAA_PID = 0x8468

        const val TIQIAA_MESSAGE =
            "Tiqiaa/ZaZa 칩셋 동글(VID 0x10C4·0x045E, PID 0x8468)이 감지되었습니다. " +
                "이 칩셋은 Ocrustar(045C)와 통신 방식이 달라 이번 버전에서는 송신을 지원하지 않습니다. " +
                "Ocrustar/ElkSmart(VID 0x045C) 동글을 꽂아 주세요."
        const val NOT_FOUND_MESSAGE =
            "USB-C IR 동글을 찾지 못했습니다. 폰의 C타입 단자에 동글이 끝까지 꽂혀 있는지 확인해 주세요."
        const val PERMISSION_DENIED_MESSAGE =
            "USB 권한이 허용되지 않았습니다. 폰 화면에 뜨는 '허용'을 누른 뒤 다시 시도해 주세요."
    }

    private val ioLock = Any()
    private var usbManager: UsbManager? = null

    private var openedDevice: UsbDevice? = null
    private var connection: UsbDeviceConnection? = null
    private var epIn: UsbEndpoint? = null
    private var epOut: UsbEndpoint? = null
    private var claimedInterface: UsbInterface? = null
    private var deviceType: String = ""
    private var connectedChip: String = ""

    override fun load() {
        usbManager = context.getSystemService(Context.USB_SERVICE) as? UsbManager
    }

    override fun handleOnDestroy() {
        synchronized(ioLock) { closeConnection() }
        super.handleOnDestroy()
    }

    // ------------------------------------------------------------------
    //  JS 메서드
    // ------------------------------------------------------------------

    /** 연결 없이 상태만 조회: 연결된 동글 목록 · 칩셋 · 권한 여부. */
    @PluginMethod
    fun status(call: PluginCall) {
        val result = JSObject()
        try {
            val devices = allDevices()
            val ocr = devices.firstOrNull { it.chip == "ocrustar" }
            val tq = devices.firstOrNull { it.chip == "tiqiaa" }
            val arr = JSArray()
            for (d in devices) arr.put(d.toJson())
            result.put("ok", true)
            result.put("found", devices.isNotEmpty())
            result.put("devices", arr)
            result.put("connected", connection != null && deviceType.isNotEmpty())
            if (connection != null && openedDevice != null) {
                result.put("chip", connectedChip)
                result.put("vid", hex4(openedDevice!!.vendorId))
                result.put("pid", hex4(openedDevice!!.productId))
                result.put("deviceType", deviceType)
                result.put("model", UsbIrProtocol.deviceLabel(deviceType))
            }
            when {
                ocr != null -> {
                    val granted = usbManager?.hasPermission(ocr.device) == true
                    result.put("chip", "ocrustar")
                    result.put("vid", hex4(ocr.device.vendorId))
                    result.put("pid", hex4(ocr.device.productId))
                    result.put("hasPermission", granted)
                    if (!granted) {
                        result.put("needPermission", true)
                        result.put("message", "Ocrustar 동글(VID:${hex4(ocr.device.vendorId)} PID:${hex4(ocr.device.productId)})이 꽂혀 있습니다. [동글 연결 확인]을 누르면 USB 권한을 물어봅니다.")
                    } else if (connection != null && deviceType.isNotEmpty()) {
                        result.put("message", "동글 준비됨: ${UsbIrProtocol.deviceLabel(deviceType)}")
                    } else {
                        result.put("message", "Ocrustar 동글이 꽂혀 있습니다. [동글 연결 확인]을 눌러 연결해 주세요.")
                    }
                }
                tq != null -> {
                    result.put("chip", "tiqiaa")
                    result.put("vid", hex4(tq.device.vendorId))
                    result.put("pid", hex4(tq.device.productId))
                    result.put("supported", false)
                    result.put("message", TIQIAA_MESSAGE)
                }
                else -> result.put("message", NOT_FOUND_MESSAGE)
            }
            call.resolve(result)
        } catch (e: Exception) {
            result.put("ok", false)
            result.put("connected", false)
            result.put("message", e.message ?: "동글 상태를 확인하지 못했습니다")
            call.resolve(result)
        }
    }

    /** 동글 탐색 → 필요 시 USB 권한 요청(PendingIntent) → 오픈 → 핸드셰이크. */
    @PluginMethod
    fun connect(call: PluginCall) {
        runIo(call) {
            val result = JSObject()
            val devices = allDevices()
            val ocr = devices.firstOrNull { it.chip == "ocrustar" }
            val tq = devices.firstOrNull { it.chip == "tiqiaa" }
            if (ocr == null) {
                result.put("ok", tq == null)
                result.put("found", tq != null)
                result.put("connected", false)
                result.put("chip", if (tq != null) "tiqiaa" else "")
                result.put("message", if (tq != null) TIQIAA_MESSAGE else NOT_FOUND_MESSAGE)
                call.resolve(result)
                return@runIo
            }
            val mgr = usbManager ?: throw IllegalStateException("USB 서비스를 사용할 수 없습니다")
            if (!mgr.hasPermission(ocr.device)) {
                val granted = requestUsbPermissionBlocking(ocr.device, 60000L)
                if (!granted) {
                    result.put("ok", false)
                    result.put("found", true)
                    result.put("connected", false)
                    result.put("chip", "ocrustar")
                    result.put("needPermission", true)
                    result.put("message", PERMISSION_DENIED_MESSAGE)
                    call.resolve(result)
                    return@runIo
                }
            }
            if (connection != null && openedDevice?.deviceId == ocr.device.deviceId && deviceType.isNotEmpty()) {
                fillConnected(result, ocr.device)
                result.put("ok", true)
                result.put("message", "동글 준비됨: ${UsbIrProtocol.deviceLabel(deviceType)}")
                call.resolve(result)
                return@runIo
            }
            val type = openAndHandshake(ocr.device)
            fillConnected(result, ocr.device)
            result.put("ok", true)
            result.put("message", "동글 준비됨: ${UsbIrProtocol.deviceLabel(type)}")
            call.resolve(result)
        }
    }

    /** 타이밍 배열(µs)을 그대로 IR 로 송신. { timings:[…], freq?:38000, deviceType?:"d226"|"d552" } */
    @PluginMethod
    fun sendIr(call: PluginCall) {
        val arr = call.getArray("timings")
        if (arr == null || arr.length() == 0) {
            call.reject("보낼 IR 타이밍이 비어 있습니다")
            return
        }
        val timings = IntArray(arr.length()) { idx -> arr.optInt(idx, 0) }
        val freq = call.getInt("freq") ?: UsbIrProtocol.FREQ_DEFAULT
        val dtype = call.getString("deviceType")
        runIo(call) {
            ensureConnected()
            val r = transmit(timings, freq, dtype)
            r.put("ok", true)
            call.resolve(r)
        }
    }

    /** 기본 프로토콜 코드로 송신. { protocol:"samsung_707_ok"|"lg_tv"|…, key:"power"|"vol_up"|"1"|"ok"… } */
    @PluginMethod
    fun sendKey(call: PluginCall) {
        val protocol = call.getString("protocol") ?: "samsung_707_ok"
        val key = call.getString("key") ?: ""
        val pair = UsbIrProtocol.timingsForKey(protocol, key)
        if (pair == null) {
            call.reject("이 프로토콜에서 지원하지 않는 버튼입니다: $key")
            return
        }
        val freq = call.getInt("freq") ?: pair.second
        val dtype = call.getString("deviceType")
        runIo(call) {
            ensureConnected()
            val r = transmit(pair.first, freq, dtype)
            r.put("ok", true)
            r.put("key", key)
            call.resolve(r)
        }
    }

    /** 학습 모드: 물리 리모컨 신호를 받아 타이밍(µs) 배열로 돌려준다. */
    @PluginMethod
    fun learnIr(call: PluginCall) {
        val timeoutMs = (call.getInt("timeoutMs") ?: 6000).toLong()
        runIo(call) {
            val timings = doLearn(timeoutMs)
            val arr = JSArray()
            for (v in timings) arr.put(v)
            val r = JSObject()
            r.put("ok", true)
            r.put("timings", arr)
            r.put("count", timings.size)
            r.put("deviceType", deviceType)
            call.resolve(r)
        }
    }

    /** 연결 해제. */
    @PluginMethod
    fun disconnect(call: PluginCall) {
        synchronized(ioLock) { closeConnection() }
        call.resolve(JSObject().put("ok", true))
    }

    // ------------------------------------------------------------------
    //  내부 구현
    // ------------------------------------------------------------------

    private fun runIo(call: PluginCall, block: () -> Unit) {
        synchronized(ioLock) {
            try {
                block()
            } catch (e: Exception) {
                call.reject(e.message ?: "USB 동글 처리 중 오류가 발생했습니다", "USB_IR_ERROR")
            }
        }
    }

    private data class DeviceEntry(val device: UsbDevice, val chip: String) {
        fun toJson(): JSObject {
            val o = JSObject()
            o.put("vid", hex4(device.vendorId))
            o.put("pid", hex4(device.productId))
            o.put("chip", chip)
            o.put("label", when (chip) {
                "ocrustar" -> "Ocrustar/ElkSmart USB-C IR 동글"
                "tiqiaa" -> "Tiqiaa/ZaZa USB-C IR 동글"
                else -> "알 수 없는 USB 장치"
            })
            val name = try { device.productName } catch (e: Exception) { null }
            if (!name.isNullOrBlank()) o.put("productName", name)
            return o
        }
    }

    private fun chipFor(device: UsbDevice): String {
        val vid = device.vendorId
        val pid = device.productId
        if (vid == OCRUSTAR_VID) return "ocrustar"
        if ((vid == TIQIAA_VIDS[0] || vid == TIQIAA_VIDS[1]) && pid == TIQIAA_PID) return "tiqiaa"
        return ""
    }

    private fun allDevices(): List<DeviceEntry> {
        val mgr = usbManager ?: return emptyList()
        val list = ArrayList<DeviceEntry>()
        try {
            for (d in mgr.deviceList.values) {
                val chip = chipFor(d)
                if (chip.isNotEmpty()) list.add(DeviceEntry(d, chip))
            }
        } catch (e: Exception) {
            // ignore
        }
        return list
    }

    private fun fillConnected(out: JSObject, device: UsbDevice) {
        out.put("found", true)
        out.put("connected", true)
        out.put("chip", connectedChip.ifEmpty { "ocrustar" })
        out.put("vid", hex4(device.vendorId))
        out.put("pid", hex4(device.productId))
        out.put("deviceType", deviceType)
        out.put("model", UsbIrProtocol.deviceLabel(deviceType))
        out.put("endpointIn", String.format(Locale.ROOT, "0x%02X", (epIn?.address ?: 0) and 0xFF))
        out.put("endpointOut", String.format(Locale.ROOT, "0x%02X", (epOut?.address ?: 0) and 0xFF))
    }

    private fun hex4(v: Int): String = String.format(Locale.ROOT, "%04X", v and 0xFFFF)

    /** USB 권한을 PendingIntent 브로드캐스트로 요청하고, 사용자가 응답할 때까지 기다린다. */
    @Suppress("DEPRECATION")
    private fun requestUsbPermissionBlocking(device: UsbDevice, timeoutMs: Long): Boolean {
        val mgr = usbManager ?: return false
        val ctx = context
        val latch = CountDownLatch(1)
        val granted = AtomicBoolean(false)
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, intent: Intent?) {
                if (intent == null || intent.action != ACTION_USB_PERMISSION) return
                val d = try {
                    intent.getParcelableExtra(UsbManager.EXTRA_DEVICE) as? UsbDevice
                } catch (e: Exception) {
                    null
                }
                if (d == null || d.deviceId == device.deviceId) {
                    granted.set(intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false))
                    latch.countDown()
                }
            }
        }
        val filter = IntentFilter(ACTION_USB_PERMISSION)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ctx.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                ContextCompat.registerReceiver(ctx, receiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
            }
        } catch (e: Exception) {
            // 등록에 실패해도 권한 요청 자체는 시도한다
        }
        try {
            var flags = PendingIntent.FLAG_UPDATE_CURRENT
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags = flags or PendingIntent.FLAG_MUTABLE
            val intent = Intent(ACTION_USB_PERMISSION).setPackage(ctx.packageName)
            val pi = PendingIntent.getBroadcast(ctx, 0, intent, flags)
            mgr.requestPermission(device, pi)
            val answered = latch.await(timeoutMs, TimeUnit.MILLISECONDS)
            if (!answered) return false
            return granted.get() || mgr.hasPermission(device)
        } finally {
            try { ctx.unregisterReceiver(receiver) } catch (e: Exception) { }
        }
    }

    private fun findEndpoints(device: UsbDevice): Triple<UsbInterface, UsbEndpoint, UsbEndpoint> {
        for (i in 0 until device.interfaceCount) {
            val intf = device.getInterface(i)
            var inEp: UsbEndpoint? = null
            var outEp: UsbEndpoint? = null
            for (j in 0 until intf.endpointCount) {
                val ep = intf.getEndpoint(j)
                if (ep.type == UsbConstants.USB_ENDPOINT_XFER_BULK) {
                    if (ep.direction == UsbConstants.USB_DIR_IN && inEp == null) inEp = ep
                    else if (ep.direction == UsbConstants.USB_DIR_OUT && outEp == null) outEp = ep
                }
            }
            if (inEp != null && outEp != null) return Triple(intf, inEp, outEp)
        }
        throw IllegalStateException("동글의 벌크 IN/OUT 엔드포인트를 찾지 못했습니다.")
    }

    private fun openAndHandshake(device: UsbDevice): String {
        closeConnection()
        val mgr = usbManager ?: throw IllegalStateException("USB 서비스를 사용할 수 없습니다")
        val conn = mgr.openDevice(device) ?: throw IllegalStateException("USB 동글을 열지 못했습니다 (권한을 확인해 주세요)")
        val (intf, inEp, outEp) = findEndpoints(device)
        if (!conn.claimInterface(intf, true)) {
            try { conn.close() } catch (e: Exception) { }
            throw IllegalStateException("USB 인터페이스를 점유하지 못했습니다")
        }
        connection = conn
        epIn = inEp
        epOut = outEp
        claimedInterface = intf
        openedDevice = device
        connectedChip = chipFor(device)
        deviceType = ""
        return handshake()
    }

    private fun closeConnection() {
        val conn = connection
        if (conn != null) {
            try { claimedInterface?.let { conn.releaseInterface(it) } } catch (e: Exception) { }
            try { conn.close() } catch (e: Exception) { }
        }
        connection = null
        epIn = null
        epOut = null
        claimedInterface = null
        openedDevice = null
        deviceType = ""
        connectedChip = ""
    }

    private fun ensureConnected() {
        if (connection != null && deviceType.isNotEmpty()) return
        val ocr = allDevices().firstOrNull { it.chip == "ocrustar" }?.device
            ?: throw IllegalStateException("USB-C IR 동글이 꽂혀 있지 않습니다. 폰에 동글을 꽂고 [동글 연결 확인]을 눌러 주세요.")
        val mgr = usbManager ?: throw IllegalStateException("USB 서비스를 사용할 수 없습니다")
        if (!mgr.hasPermission(ocr)) {
            throw IllegalStateException("USB 동글 권한이 없습니다. [동글 연결 확인]을 눌러 뜨는 창에서 '허용'을 눌러 주세요.")
        }
        openAndHandshake(ocr)
    }

    private fun handshake(): String {
        flush()
        for (attempt in 0 until 3) {
            write(byteArrayOf(0xFC.toByte(), 0xFC.toByte(), 0xFC.toByte(), 0xFC.toByte()))
            for (i in 0 until 5) {
                val resp = read(200)
                if (resp == null || resp.size < 6) continue
                if (resp[0] == 0xFC.toByte() && resp[1] == 0xFC.toByte() && resp[2] == 0xFC.toByte() && resp[3] == 0xFC.toByte()) {
                    write(byteArrayOf(0xFA.toByte(), 0xFA.toByte(), 0xFA.toByte(), 0xFA.toByte()))
                    val a = resp[4].toInt() and 0xFF
                    val b = resp[5].toInt() and 0xFF
                    val type = UsbIrProtocol.deviceTypeFromId(a, b)
                    if (type.isEmpty()) {
                        throw IllegalStateException(String.format(Locale.ROOT, "알 수 없는 동글 변종입니다 (ID %02X%02X).", a, b))
                    }
                    Thread.sleep(50)
                    return type
                }
            }
        }
        throw IllegalStateException("동글이 핸드셰이크에 응답하지 않았습니다. USB를 다시 꽂고 시도해 주세요.")
    }

    private fun write(data: ByteArray, timeoutMs: Int = 500) {
        val conn = connection ?: throw IllegalStateException("동글이 연결되어 있지 않습니다")
        val ep = epOut ?: throw IllegalStateException("동글의 OUT 엔드포인트가 없습니다")
        val sent = conn.bulkTransfer(ep, data, data.size, timeoutMs)
        if (sent < 0) throw IllegalStateException("동글로 데이터를 보내지 못했습니다")
    }

    private fun read(timeoutMs: Int): ByteArray? {
        val conn = connection ?: return null
        val ep = epIn ?: return null
        val buf = ByteArray(16384)
        val n = try {
            conn.bulkTransfer(ep, buf, buf.size, timeoutMs)
        } catch (e: Exception) {
            -1
        }
        if (n <= 0) return null
        return buf.copyOfRange(0, n)
    }

    private fun flush() {
        while (read(10) != null) { /* 비우기 */ }
    }

    private fun transmit(timings: IntArray, freq: Int, dtype: String?): JSObject {
        ensureConnected()
        val type = when {
            !dtype.isNullOrBlank() -> dtype
            deviceType.isNotEmpty() -> deviceType
            else -> UsbIrProtocol.D226
        }
        val frames = UsbIrProtocol.encodeIr(freq, timings, type)
        var bytes = 0
        for (frame in frames) {
            write(frame)
            bytes += frame.size
            Thread.sleep(2)
        }
        Thread.sleep(50)
        val resp = read(200)
        val ack = resp != null && resp.size >= 4 &&
            resp[0] == 0xFF.toByte() && resp[1] == 0xFF.toByte() && resp[2] == 0xFF.toByte() && resp[3] == 0xFF.toByte()
        val out = JSObject()
        out.put("frames", frames.size)
        out.put("bytes", bytes)
        out.put("ack", ack)
        out.put("deviceType", type)
        return out
    }

    private fun doLearn(timeoutMsIn: Long): IntArray {
        ensureConnected()
        val timeoutMs = maxOf(1000L, timeoutMsIn)
        flush()
        write(byteArrayOf(0xFE.toByte(), 0xFE.toByte(), 0xFE.toByte(), 0xFE.toByte()))
        var expected = -1
        var buf = ByteArrayOutputStream()
        val started = System.currentTimeMillis()
        try {
            while (System.currentTimeMillis() - started < timeoutMs) {
                val resp = read(300)
                if (resp == null) continue
                if (expected < 0) {
                    if (resp.size > 7 &&
                        resp[0] == 0xFE.toByte() && resp[1] == 0xFE.toByte() &&
                        resp[2] == 0xFE.toByte() && resp[3] == 0xFE.toByte()
                    ) {
                        expected = ((resp[4].toInt() and 0xFF) shl 8) or (resp[5].toInt() and 0xFF)
                        buf = ByteArrayOutputStream()
                        buf.write(resp, 6, resp.size - 6)
                    } else {
                        continue
                    }
                } else {
                    buf.write(resp)
                }
                if (expected > 0 && buf.size() >= expected) break
            }
        } finally {
            try { write(byteArrayOf(0xFD.toByte(), 0xFD.toByte(), 0xFD.toByte(), 0xFD.toByte())) } catch (e: Exception) { }
        }
        if (expected <= 0 || buf.size() < expected) {
            throw IllegalStateException("리모컨 신호를 받지 못했습니다. 리모컨을 동글 정면 10cm 안쪽으로 향하고 버튼을 한 번 눌러 주세요.")
        }
        val raw = buf.toByteArray().copyOfRange(0, expected)
        val timings = UsbIrProtocol.decodeLearnedSignal(raw)
        if (timings.size < 4) {
            throw IllegalStateException("받은 신호가 너무 짧습니다. 다시 한 번 학습해 주세요.")
        }
        return timings
    }
}
